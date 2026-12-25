// sync-news: pg_cron gọi hàm này đầu mỗi giờ (xem cron.sql).
// Supabase chỉ chuyển lời: AI lọc bài nằm trong Page actor (bản build "aifilter"), hàm này không gọi AI nào.
// 1. Cất kết quả các lần chạy Apify đã xong: bài actor giữ vào news_items, mọi bài actor đã đọc vào seen_posts.
// 2. Lấy giá BTC và MX từ API công khai của MEXC, ghi vào prices.
// 3. Bật lần chạy mới của Page actor, bản build "aifilter", kèm luật giữ tin BTC.
// Secrets cần có (Edge Functions > Secrets): APIFY_TOKEN.
import { createClient } from "npm:@supabase/supabase-js@2";

const APIFY = "https://api.apify.com/v2";
// Page actor production, chỉ gọi với build "aifilter" (anh duyệt ngày 25/12/2026, xem AGENTS.md). Không đổi build khác.
const PAGE_ACTOR = "QAhtRJ73BUzzsWfJ5";
const ACTOR_BUILD = "aifilter";
const POSTS_PER_PAGE = 5; // số bài AI giữ tối đa mỗi page mỗi lần; actor đọc tối đa 5 lần số này
const MAX_KEPT = 40; // số bài AI giữ tối đa mỗi lần chạy
const NEWER_THAN = "2 days";
const BUCKET = "news-img";
const KEYWORDS = ["BTC", "Bitcoin"];

// Luật giữ bài, gửi cho actor. Actor đọc chữ của bài; bài chỉ có ảnh không được giữ.
const KEEP_PROMPT = "Keep posts that carry news about Bitcoin (BTC): Bitcoin is a main subject of the post (the headline or a large part of the text) and the post gives information about it, such as news, an event, a listing, an exchange program built around Bitcoin, price or market moves of Bitcoin, ETF or fund flows. Do not keep: Bitcoin is not mentioned or appears only in passing (one item in a list, a hashtag, a ticker strip); trading calls or signals (entry, TP, SL, long/short, kèo, gọi lệnh); invitations to trade, join a group or open an account with no news; generic exchange ads or contests not about Bitcoin; greetings, memes, job posts.";

type Post = {
  post_id: string; text: string; page_id: string | null; page_name: string | null; page_url: string | null; post_url: string | null;
  posted_at: string | null; images: string[]; kept: boolean; reason: string | null;
};

// Một khóa cho mỗi page (cùng luật với hàm SQL public.fb_key): số id, hoặc tên trong link viết thường.
function pageKey(url: string): string {
  const u = String(url || "");
  const id = u.match(/profile\.php\?(?:.*&)?id=(\d{5,})/i) || u.match(/facebook\.com\/(?:people|pages)\/[^/?#]+\/(\d{5,})/i);
  if (id) return id[1];
  return u.replace(/^(https?:\/\/)?([a-z]+\.)?facebook\.com\//i, "").split("#")[0].split("?")[0].split("/")[0].toLowerCase();
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);
const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();

// Whole word: "BTC" không khớp "BTCX". Từ 3 chữ trở xuống phải đúng hoa thường. Chỉ để ghi cột has_keyword cho thống kê.
function hasKeyword(text: string): boolean {
  return KEYWORDS.some((k) => {
    const short = k.length <= 3;
    const esc = (short ? k : fold(k)).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?<![\\p{L}\\p{N}])${esc}(?![\\p{L}\\p{N}])`, short ? "u" : "iu").test(short ? text : fold(text));
  });
}

// Tiêu đề: câu đầu có nghĩa của bài, bỏ link, hashtag và ký hiệu ở đầu dòng, tối đa 90 ký tự. Không dùng AI.
export function headlineOf(text: string): string | null {
  for (const raw of String(text || "").split(/\n+/)) {
    const line = raw.replace(/https?:\/\/\S+/g, "").replace(/(^|\s)#[\p{L}\p{N}_]+/gu, " ").replace(/^[^\p{L}\p{N}"“(]+/u, "").replace(/\s+/g, " ").trim();
    if ((line.match(/\p{L}/gu) || []).length < 12) continue;
    const sentence = line.match(/^(.{20,90}?[.!?…])(\s|$)/u)?.[1] || line;
    return cut(sentence, 90);
  }
  return null;
}

// Loại tin cho các nút lọc của Radar, theo chữ trong bài (so chữ có dấu, nguyên từ). Không dùng AI.
const words = (list: string[]) => new RegExp(`(?<![\\p{L}\\p{N}])(${list.join("|")})(?![\\p{L}\\p{N}])`, "iu");
const EVENT = words(["sự kiện", "hội thảo", "cuộc thi", "giải thưởng", "chiến dịch", "ama", "livestream", "workshop", "meetup", "webinar", "event", "contest", "giveaway"]);
const PROJECT = words(["dự án", "airdrop", "staking", "stake", "burn", "buyback", "mua lại", "niêm yết", "listing", "mainnet", "testnet", "ra mắt"]);
const PRICE = words(["giá", "tăng giá", "giảm giá", "đỉnh", "đáy", "vượt mốc", "phá vỡ", "ath", "price", "pump", "dump"]);
export function kindOf(text: string): string {
  const t = String(text || "");
  if (EVENT.test(t)) return "sự kiện";
  if (PROJECT.test(t)) return "dự án";
  if (PRICE.test(t) || /\$\s?\d/.test(t)) return "giá";
  return "tin";
}

// Page actor item: { post: { id, url, text, thumbnail }, page: { id, name, url }, created: { timestamp }, media: [...], shared_content, ai_filter }.
function toPost(item: any): Post | null {
  const id = item?.post?.id;
  if (!id) return null;
  const images: string[] = [];
  for (const m of Array.isArray(item.media) ? item.media : []) {
    const type = m?.__typename || m?.type;
    if (type === "Photo" && m.uri) images.push(m.uri);
    else if (type !== "Photo" && m?.thumbnail) images.push(m.thumbnail);
  }
  if (!images.length) {
    const link = item?.shared_content?.links?.[0];
    const thumb = link?.thumbnail || item?.post?.thumbnail;
    if (typeof thumb === "string" && thumb) images.push(thumb);
  }
  const title = item?.shared_content?.links?.[0]?.title;
  const ts = item?.created?.timestamp;
  const ai = item?.ai_filter || {};
  return {
    post_id: String(id),
    text: [item.post.text || "", typeof title === "string" ? title : ""].filter(Boolean).join("\n"),
    page_id: item?.page?.id ? String(item.page.id) : null,
    page_name: item?.page?.name ?? null,
    page_url: item?.page?.url ?? null,
    post_url: item?.post?.url ?? null,
    posted_at: ts ? new Date(ts * 1000).toISOString() : null,
    images: images.slice(0, 4),
    kept: ai.kept === true && ai.unfiltered !== true,
    reason: typeof ai.reason === "string" ? cut(ai.reason, 200) : null,
  };
}

async function fetchImage(src: string): Promise<{ bytes: Uint8Array; type: string } | null> {
  try {
    const res = await fetch(src, { signal: AbortSignal.timeout(8000), headers: { "User-Agent": "Mozilla/5.0" } });
    const type = (res.headers.get("content-type") || "").split(";")[0];
    if (!res.ok || !/^image\/(jpeg|png|webp|gif)$/.test(type)) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    return bytes.length > 4_000_000 ? null : { bytes, type };
  } catch {
    return null;
  }
}

// Key máy chủ do Supabase tự cấp cho hàm: project cũ có SUPABASE_SERVICE_ROLE_KEY, project mới có SUPABASE_SECRET_KEYS.
function serverKey(): string {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  const raw = Deno.env.get("SUPABASE_SECRET_KEYS") || "";
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed === "string") return parsed;
    if (parsed && typeof parsed === "object") return parsed.default || Object.values(parsed)[0] as string;
  } catch {
    if (raw.startsWith("sb_secret_")) return raw;
  }
  throw new Error("Không thấy key máy chủ của Supabase");
}

Deno.serve(async (req) => {
  const db = createClient(Deno.env.get("SUPABASE_URL")!, serverKey(), { auth: { persistSession: false } });

  const { data: allowed, error: secretError } = await db.rpc("check_sync_secret", { s: req.headers.get("x-sync-secret") ?? "" });
  if (secretError || allowed !== true) return json({ error: "forbidden" }, 403);

  const apifyToken = Deno.env.get("APIFY_TOKEN");
  if (!apifyToken) return json({ error: "Thiếu APIFY_TOKEN trong Edge Functions > Secrets" }, 500);
  const A = { Authorization: `Bearer ${apifyToken}` };
  const getJson = (url: string) => fetch(url, { headers: A }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const report: Record<string, unknown> = { saved: [] as unknown[] };

  // 1. Cất kết quả các lần chạy đã xong.
  let running = false;
  const { data: open } = await db.from("sync_runs").select("id, apify_run_id").eq("status", "started").order("started_at");
  for (const run of open ?? []) {
    const info = await getJson(`${APIFY}/actor-runs/${run.apify_run_id}`);
    const status = info?.data?.status;
    if (status === "READY" || status === "RUNNING") { running = true; continue; }
    if (status !== "SUCCEEDED") {
      await db.from("sync_runs").update({ status: "failed", saved_at: new Date().toISOString(), error: `Apify run ${status ?? "không đọc được"}` }).eq("id", run.id);
      continue;
    }
    // Dataset mặc định: bài AI giữ. Dataset allPosts: mọi bài AI đã đọc, giữ hoặc bỏ, kèm lý do.
    const keptItems = await getJson(`${APIFY}/datasets/${info.data.defaultDatasetId}/items?clean=true&limit=2000`);
    const allId = info.data.storageIds?.datasets?.allPosts;
    const allItems = allId ? await getJson(`${APIFY}/datasets/${allId}/items?clean=true&limit=5000`) : null;
    const keptPosts = (Array.isArray(keptItems) ? keptItems : []).map(toPost).filter((p): p is Post => Boolean(p) && p!.kept);
    const byId = new Map<string, Post>();
    for (const p of (Array.isArray(allItems) ? allItems : []).map(toPost)) if (p) byId.set(p.post_id, p);
    for (const p of keptPosts) byId.set(p.post_id, p); // bài giữ có đủ ảnh hơn bản trong allPosts
    const posts = [...byId.values()];

    const ids = posts.map((p) => p.post_id);
    const { data: known } = ids.length ? await db.from("seen_posts").select("post_id").in("post_id", ids) : { data: [] };
    const seen = new Set((known ?? []).map((k: { post_id: string }) => k.post_id));
    const fresh = posts.filter((p) => !seen.has(p.post_id));

    let kept = 0;
    const rows = [];
    for (const p of fresh) {
      let image = p.images[0] ?? null;
      if (p.kept) {
        kept++;
        // Link ảnh Facebook hết hạn sau vài ngày: lưu một bản vào Storage.
        const first = image ? await fetchImage(image) : null;
        if (first) {
          const ext = first.type.split("/")[1] || "jpg";
          const path = `${p.post_id}.${ext}`;
          const up = await db.storage.from(BUCKET).upload(path, first.bytes, { contentType: first.type, upsert: true });
          if (!up.error) image = db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
        }
      }
      rows.push({
        post_id: p.post_id, coin: "BTC", keep: p.kept, headline: p.kept ? headlineOf(p.text) : null, kind: p.kept ? kindOf(p.text) : null, price_mention: null,
        reason: p.reason, text: cut(p.text, 4000), page_name: p.page_name, page_url: p.page_url, post_url: p.post_url,
        posted_at: p.posted_at, image, images: p.images, checked_at: new Date().toISOString(),
      });
    }
    if (rows.length) await db.from("news_items").upsert(rows);
    const seenRows = fresh.map((p) => ({ post_id: p.post_id, page_url: p.page_url, posted_at: p.posted_at, has_keyword: hasKeyword(p.text) }));
    if (seenRows.length) await db.from("seen_posts").upsert(seenRows);
    await db.from("sync_runs").update({
      status: "saved", saved_at: new Date().toISOString(), posts_read: fresh.length, posts_ai: fresh.length, kept,
      ai_usd: null, apify_usd: info.data.usageTotalUsd ?? null,
      error: allId ? null : "bản actor này không trả dataset allPosts",
    }).eq("id", run.id);
    // Page thêm bằng link chưa có tên: lấy tên từ bài vừa đọc.
    const { data: unnamed } = await db.from("watch_pages").select("page_url").is("page_name", null);
    for (const w of unnamed ?? []) {
      const k = pageKey(w.page_url);
      const hit = posts.find((p) => p.page_name && ((p.page_url && pageKey(p.page_url) === k) || p.page_id === k));
      if (hit) await db.from("watch_pages").update({ page_name: hit.page_name }).eq("page_url", w.page_url);
    }
    (report.saved as unknown[]).push({ run: run.apify_run_id, posts: posts.length, fresh: fresh.length, kept });
  }

  // 2. Giá MEXC (API công khai, không cần key). priceChangePercent là tỉ lệ: 0.0242 = 2,42%.
  const prices = [];
  for (const symbol of ["BTCUSDT", "MXUSDT"]) {
    const t = await fetch(`https://api.mexc.com/api/v3/ticker/24hr?symbol=${symbol}`).then((r) => r.json()).catch(() => null);
    if (t?.lastPrice) prices.push({ symbol, last_price: Number(t.lastPrice), change_pct: Number(t.priceChangePercent) * 100, quote_volume: Number(t.quoteVolume), at: new Date().toISOString() });
  }
  if (prices.length) await db.from("prices").upsert(prices);
  report.prices = prices.length;

  // 3. Bật lần chạy mới, nếu lần trước đã xong.
  if (!running) {
    const { data: pages } = await db.from("watch_pages").select("page_url").eq("active", true);
    const pageUrls = (pages ?? []).map((p: { page_url: string }) => p.page_url);
    if (pageUrls.length) {
      const input = {
        pageUrls, postsToScrape: POSTS_PER_PAGE, postsNewerThan: NEWER_THAN, onlyNewPosts: true,
        prompt: KEEP_PROMPT, maxFilteredPostsPerRun: MAX_KEPT, includeTopComment: false,
      };
      const res = await fetch(`${APIFY}/acts/${PAGE_ACTOR}/runs?build=${ACTOR_BUILD}`, { method: "POST", headers: { ...A, "Content-Type": "application/json" }, body: JSON.stringify(input) });
      const body = await res.json().catch(() => null);
      if (res.ok && body?.data?.id) {
        await db.from("sync_runs").insert({ apify_run_id: body.data.id, status: "started" });
        report.started = body.data.id;
      } else {
        await db.from("sync_runs").insert({ status: "failed", saved_at: new Date().toISOString(), error: `Không bật được run: http ${res.status}` });
        report.started = `error ${res.status}`;
      }
    }
  } else {
    report.started = "lần trước còn đang chạy";
  }
  return json(report);
});
