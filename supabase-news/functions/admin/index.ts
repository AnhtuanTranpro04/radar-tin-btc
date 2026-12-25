// admin: phần "Cài đặt" của Radar gọi hàm này. Bản demo: không cần mã quản trị (anh chọn ngày 24/12/2026).
// Radar chỉ quét đúng danh sách page này (anh chốt 25/12/2026, xem SPEC_RADAR_LIST.md). Tìm page mới do actor riêng
// Facebook Page Search Scraper làm; Radar tự gửi pagesToSkip nên actor không phải nhớ gì cho Radar.
// Chặn chi phí bằng giới hạn trong code: tối đa 40 page theo dõi, 5 lần tìm page trong 24 giờ.
// Lệnh (POST JSON {action, ...}):
//   list                      danh sách page (đang theo dõi + đã ngừng), lần tìm gần đây, page AI đề xuất. Cũng cất kết quả lần tìm đã xong.
//   remove  {page_url}        ngừng theo dõi (không xóa hẳn, tin cũ bị ẩn)
//   restore {page_url}        theo dõi lại
//   add     {url}             thêm page bằng link
//   search  {prompt, max}     tìm page: chạy Facebook Page Search Scraper, pagesToSkip = mọi page trong danh sách + page đã bấm "Bỏ qua"
//   accept  {job_id, page_url}   thêm page AI đề xuất
//   dismiss {job_id, page_url}   bỏ qua page AI đề xuất
// Secrets: APIFY_TOKEN (cho search), OPENAI_API_KEY (dịch lý do sang tiếng Việt, không có thì để tiếng Anh).
import { createClient } from "npm:@supabase/supabase-js@2";

const APIFY = "https://api.apify.com/v2";
// Facebook Page Search Scraper, actor riêng của anh (anh duyệt 25/12/2026, AGENTS.md mục 3). Chạy build mặc định (latest).
const FINDER_ACTOR = "RUq1SkLzhPnB39Pfr";
const MAX_SKIP = 200;
const MAX_ACTIVE = 40; // trần số page theo dõi, giữ chi phí mỗi giờ thấp
const SEARCHES_PER_DAY = 5; // dưới 0,1 USD mỗi lần tìm, tối đa khoảng 0,5 USD mỗi ngày
const MAX_CHOICES = [5, 10, 20];
const SEARCH_TIMEOUT_MIN = 15;
const ORIGINS = [/^https:\/\/([a-z0-9-]+\.)?topic-watch-crypto\.pages\.dev$/, /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/];
const PRICE: [number, number] = [0.1, 0.5]; // gpt-6-luna, USD mỗi 1M token [vào, ra]

// Link nào không bao giờ là page.
const NOT_A_PAGE = new Set([
  "groups", "watch", "reel", "reels", "photo", "photo.php", "photos", "events", "marketplace", "share", "sharer", "sharer.php",
  "story.php", "permalink.php", "hashtag", "login", "login.php", "help", "gaming", "search", "stories", "videos", "media", "settings", "home.php",
]);

// facebook.com/<tên>, /profile.php?id=<số>, /people/<tên>/<số>, /pages/<tên>/<số>, có hoặc không www., m., web.
function normalizePageUrl(input: string): string | null {
  const raw = String(input || "").trim();
  const m = raw.match(/^(?:https?:\/\/)?(?:(?:www|m|web|mobile|business)\.)?facebook\.com\/([^?#]*)(\?[^#]*)?/i);
  if (!m) return null;
  const parts = m[1].split("/").filter(Boolean);
  if (!parts.length) return null;
  const first = parts[0].toLowerCase();
  if (first === "profile.php") {
    const id = (m[2] || "").match(/[?&]id=(\d{5,})/);
    return id ? `https://www.facebook.com/profile.php?id=${id[1]}` : null;
  }
  if ((first === "people" || first === "pages") && parts.length >= 3 && /^\d{5,}$/.test(parts[2])) {
    return `https://www.facebook.com/${first}/${parts[1]}/${parts[2]}`;
  }
  if (NOT_A_PAGE.has(first) || first === "people" || first === "pages") return null;
  if (!/^[A-Za-z0-9.\-_]{2,80}$/.test(parts[0]) || !/[A-Za-z0-9]/.test(parts[0])) return null;
  return `https://www.facebook.com/${parts[0]}`;
}

// Cùng luật với hàm SQL public.fb_key.
function pageKey(url: string): string {
  const n = normalizePageUrl(url);
  if (!n) return String(url || "").toLowerCase();
  const id = n.match(/(?:id=|\/)(\d{5,})$/);
  return id ? id[1] : n.replace("https://www.facebook.com/", "").toLowerCase();
}

const CATEGORY_VI: Record<string, string> = {
  "news & media website": "Trang tin tức", "media/news company": "Công ty truyền thông",
  "broadcasting & media production company": "Công ty truyền thông", newspaper: "Báo", magazine: "Tạp chí",
  publisher: "Nhà xuất bản", finance: "Tài chính", "financial service": "Dịch vụ tài chính", "investing service": "Dịch vụ đầu tư",
  bank: "Ngân hàng", "cryptocurrency exchange": "Sàn tiền mã hóa", "community organisation": "Tổ chức cộng đồng",
  "community organization": "Tổ chức cộng đồng", community: "Cộng đồng", "information technology company": "Công ty công nghệ thông tin",
  "software company": "Công ty phần mềm", "science, technology & engineering": "Khoa học, công nghệ", "education website": "Trang giáo dục",
  education: "Giáo dục", "news personality": "Người đưa tin", "just for fun": "Giải trí", "product/service": "Sản phẩm, dịch vụ",
  website: "Trang web", "personal blog": "Blog cá nhân", "digital creator": "Người sáng tạo nội dung",
  "business service": "Dịch vụ doanh nghiệp", "local business": "Cửa hàng, doanh nghiệp địa phương",
};
function categoryVi(category: string | null): string | null {
  if (!category) return null;
  const parts = category.split(/\s*·\s*/).map((c) => CATEGORY_VI[c.trim().toLowerCase()] || c.trim());
  return [...new Set(parts.filter(Boolean))].join(", ") || null;
}

const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
const text = (v: unknown, n: number) => (typeof v === "string" && v.trim() ? cut(v.trim(), n) : null);

function serverKey(): string {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  const raw = Deno.env.get("SUPABASE_SECRET_KEYS") || "";
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed === "string") return parsed;
    if (parsed && typeof parsed === "object") return parsed.default || (Object.values(parsed)[0] as string);
  } catch {
    if (raw.startsWith("sb_secret_")) return raw;
  }
  throw new Error("Không thấy key máy chủ của Supabase");
}

class Fail extends Error {
  constructor(public code: string, message: string, public status = 400) {
    super(message);
  }
}

type Candidate = { page_url: string; page_name: string | null; category: string | null; followers: number | null; latest_post_at: string | null; why_it_fits: string | null; rank: number };

// Một dòng dataset của Facebook Page Search Scraper {rank, pageName, pageUrl, category, followers, latestPostAt, whyItFits, ...}.
function toCandidate(x: Record<string, unknown>, i: number): Candidate | null {
  const rawUrl = x.pageUrl ?? x.page_url;
  const url = typeof rawUrl === "string" ? normalizePageUrl(rawUrl) : null;
  if (!url) return null;
  const fv = x.followers;
  const f = fv === null || fv === undefined || fv === "" ? NaN : Number(fv);
  const lv = x.latestPostAt ?? x.latest_post_at;
  const latest = typeof lv === "string" && Number.isFinite(Date.parse(lv)) ? new Date(lv).toISOString() : null;
  return {
    page_url: url, page_name: text(x.pageName ?? x.page_name, 120), category: text(x.category, 80),
    followers: Number.isFinite(f) && f >= 0 ? Math.round(f) : null, latest_post_at: latest,
    why_it_fits: text(x.whyItFits ?? x.why_it_fits, 300), rank: Number.isFinite(Number(x.rank)) ? Number(x.rank) : i + 1,
  };
}

// Dịch lý do AI chọn page sang tiếng Việt, 1 lần gọi cho cả lô. Lỗi thì để trống, web hiện bản tiếng Anh.
async function translateWhy(list: Candidate[]): Promise<{ vi: (string | null)[]; usd: number }> {
  const key = Deno.env.get("OPENAI_API_KEY");
  const todo = list.map((c, i) => ({ i, why: c.why_it_fits })).filter((x) => x.why);
  if (!key || !todo.length) return { vi: list.map(() => null), usd: 0 };
  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: Deno.env.get("OPENAI_MODEL") || "gpt-6-luna",
        messages: [
          { role: "system", content: 'Translate each "why" into one short, plain Vietnamese sentence (max 140 characters). Keep page names as written. Reply with JSON only: {"items":[{"i":0,"vi":"..."}]}' },
          { role: "user", content: JSON.stringify({ items: todo }) },
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: 1500,
      }),
      signal: AbortSignal.timeout(30_000),
    });
    const body = await res.json().catch(() => null);
    const usd = ((body?.usage?.prompt_tokens || 0) * PRICE[0] + (body?.usage?.completion_tokens || 0) * PRICE[1]) / 1e6;
    const out = JSON.parse(body?.choices?.[0]?.message?.content || "{}");
    const vi: (string | null)[] = list.map(() => null);
    for (const it of Array.isArray(out.items) ? out.items : []) if (Number.isInteger(it?.i) && it.i < vi.length) vi[it.i] = text(it.vi, 160);
    return { vi, usd };
  } catch {
    return { vi: list.map(() => null), usd: 0 };
  }
}

function cors(req: Request): Record<string, string> {
  const origin = req.headers.get("Origin") || "";
  const h: Record<string, string> = { Vary: "Origin" };
  if (ORIGINS.some((r) => r.test(origin))) {
    h["Access-Control-Allow-Origin"] = origin;
    h["Access-Control-Allow-Methods"] = "POST, OPTIONS";
    h["Access-Control-Allow-Headers"] = "content-type";
    h["Access-Control-Max-Age"] = "86400";
  }
  return h;
}

Deno.serve(async (req) => {
  const ch = cors(req);
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...ch, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: ch });
  if (req.method !== "POST") return reply({ error: "method", message: "Chỉ nhận POST" }, 405);

  const db = createClient(Deno.env.get("SUPABASE_URL")!, serverKey(), { auth: { persistSession: false } });

  const body = await req.json().catch(() => ({}));
  const action = String(body?.action || "list");
  const apifyToken = Deno.env.get("APIFY_TOKEN");
  const A = { Authorization: `Bearer ${apifyToken}` };

  async function allPages() {
    const { data, error } = await db.from("watch_pages").select("page_url, page_name, category, category_vi, followers, why_it_fits, why_vi, active, source, added_at, removed_at").order("added_at");
    if (error) throw new Fail("db", `Lỗi đọc danh sách page: ${error.message}`, 500);
    return data ?? [];
  }

  // Cất kết quả các lần tìm đã xong.
  async function collectSearches() {
    const { data: jobs } = await db.from("page_search_jobs").select("id, apify_run_id, started_at").eq("status", "started");
    for (const job of jobs ?? []) {
      if (!apifyToken) break;
      const info = await fetch(`${APIFY}/actor-runs/${job.apify_run_id}`, { headers: A }).then((r) => r.json()).catch(() => null);
      const status = info?.data?.status;
      if (status === "READY" || status === "RUNNING") {
        if (Date.now() - Date.parse(job.started_at) > SEARCH_TIMEOUT_MIN * 60_000) {
          await db.from("page_search_jobs").update({ status: "failed", done_at: new Date().toISOString(), error: `Chạy quá ${SEARCH_TIMEOUT_MIN} phút` }).eq("id", job.id);
        }
        continue;
      }
      if (!status) continue; // không đọc được Apify lúc này, lần sau xem lại
      const items = await fetch(`${APIFY}/datasets/${info.data.defaultDatasetId}/items?clean=1&limit=100`, { headers: A }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      if (status === "SUCCEEDED" && !Array.isArray(items)) { // chưa đọc được dataset: lần sau đọc lại, quá giờ thì báo lỗi
        if (Date.now() - Date.parse(job.started_at) > SEARCH_TIMEOUT_MIN * 60_000) {
          await db.from("page_search_jobs").update({ status: "failed", done_at: new Date().toISOString(), error: "Không đọc được kết quả tìm page" }).eq("id", job.id);
        }
        continue;
      }
      const rows: Record<string, unknown>[] = Array.isArray(items) ? items : [];
      if (status !== "SUCCEEDED" && !rows.length) {
        await db.from("page_search_jobs").update({ status: "failed", done_at: new Date().toISOString(), apify_usd: info.data.usageTotalUsd ?? null, error: `Apify run ${status}` }).eq("id", job.id);
        continue;
      }
      const cands = rows.map(toCandidate).filter((c): c is Candidate => Boolean(c));
      // Bỏ page đã có trong danh sách (kể cả đã ngừng) và page đã bấm "Bỏ qua" trước đây.
      const pages = await allPages();
      const { data: dismissed } = await db.from("page_candidates").select("page_url").eq("status", "dismissed");
      const known = new Set([...pages.map((p) => pageKey(p.page_url)), ...(dismissed ?? []).map((d) => pageKey(d.page_url))]);
      const seen = new Set<string>();
      const fresh = cands.filter((c) => {
        const k = pageKey(c.page_url);
        if (known.has(k) || seen.has(k)) return false;
        seen.add(k);
        return true;
      });
      const { vi, usd } = await translateWhy(fresh);
      if (fresh.length) {
        await db.from("page_candidates").upsert(fresh.map((c, i) => ({ job_id: job.id, ...c, category_vi: categoryVi(c.category), why_vi: vi[i], status: "new" })));
      }
      await db.from("page_search_jobs").update({
        status: "done", done_at: new Date().toISOString(), found: cands.length, new_found: fresh.length,
        apify_usd: info.data.usageTotalUsd ?? null, ai_usd: Number(usd.toFixed(6)),
      }).eq("id", job.id);
    }
  }

  async function state(message?: string) {
    await collectSearches();
    const pages = await allPages();
    const { data: jobs } = await db.from("page_search_jobs").select("id, prompt, max_pages, status, started_at, done_at, found, new_found, apify_usd, error").order("started_at", { ascending: false }).limit(5);
    const ids = (jobs ?? []).map((j) => j.id);
    const { data: candidates } = ids.length
      ? await db.from("page_candidates").select("job_id, page_url, page_name, category, category_vi, followers, latest_post_at, why_it_fits, why_vi, rank").in("job_id", ids).eq("status", "new").order("rank")
      : { data: [] };
    const { count } = await db.from("page_search_jobs").select("id", { count: "exact", head: true }).gte("started_at", new Date(Date.now() - 864e5).toISOString());
    return {
      ok: true, message: message ?? null, pages, jobs: jobs ?? [], candidates: candidates ?? [],
      limits: { maxActive: MAX_ACTIVE, searchesLeft: Math.max(0, SEARCHES_PER_DAY - (count ?? 0)), maxChoices: MAX_CHOICES },
      ready: { apify: Boolean(apifyToken), openai: Boolean(Deno.env.get("OPENAI_API_KEY")) },
    };
  }

  async function follow(row: Record<string, unknown>, what: string) {
    const pages = await allPages();
    const key = pageKey(String(row.page_url));
    const same = pages.find((p) => pageKey(p.page_url) === key);
    if (same?.active) throw new Fail("exists", `${same.page_name || "Page này"} đã có trong danh sách.`, 409);
    if (pages.filter((p) => p.active).length >= MAX_ACTIVE) throw new Fail("full", `Đã đủ ${MAX_ACTIVE} page. Ngừng theo dõi bớt page trước khi thêm.`, 409);
    if (same) {
      const { error } = await db.from("watch_pages").update({ active: true, removed_at: null }).eq("page_url", same.page_url);
      if (error) throw new Fail("db", error.message, 500);
      return `Đã theo dõi lại ${same.page_name || "page này"}.`;
    }
    const { error } = await db.from("watch_pages").insert({ ...row, active: true, added_at: new Date().toISOString() });
    if (error) throw new Fail("db", error.message, 500);
    return `Đã thêm ${row.page_name || what}.`;
  }

  try {
    if (action === "list") return reply(await state());

    if (action === "remove" || action === "restore") {
      const url = String(body.page_url || "");
      if (action === "restore") {
        const old = (await allPages()).find((p) => p.page_url === url);
        if (!old) throw new Fail("not_found", "Không thấy page này trong danh sách.", 404);
        const msg = await follow({ page_url: url }, "page");
        return reply(await state(msg));
      }
      const { data, error } = await db.from("watch_pages").update({ active: false, removed_at: new Date().toISOString() }).eq("page_url", url).select("page_name");
      if (error) throw new Fail("db", error.message, 500);
      if (!data?.length) throw new Fail("not_found", "Không thấy page này trong danh sách.", 404);
      return reply(await state(`Đã ngừng theo dõi ${data[0].page_name || "page"}.`));
    }

    if (action === "add") {
      const url = normalizePageUrl(String(body.url || ""));
      if (!url) throw new Fail("bad_url", "Link này không phải link page Facebook. Ví dụ đúng: https://www.facebook.com/tenpage");
      const slug = decodeURIComponent(url.replace("https://www.facebook.com/", "").split(/[/?]/)[0] || "");
      const msg = await follow({ page_url: url, page_name: null, source: "manual" }, slug === "profile.php" ? "page" : slug);
      await db.from("page_candidates").update({ status: "added" }).eq("page_url", url);
      return reply(await state(`${msg} Tin của page này hiện sau 1 đến 2 lần quét.`));
    }

    if (action === "accept" || action === "dismiss") {
      const { data: c } = await db.from("page_candidates").select("*").eq("job_id", Number(body.job_id)).eq("page_url", String(body.page_url || "")).maybeSingle();
      if (!c) throw new Fail("not_found", "Không thấy page đề xuất này.", 404);
      if (action === "dismiss") {
        await db.from("page_candidates").update({ status: "dismissed" }).eq("job_id", c.job_id).eq("page_url", c.page_url);
        return reply(await state(`Đã bỏ qua ${c.page_name || "page"}.`));
      }
      const msg = await follow({ page_url: c.page_url, page_name: c.page_name, category: c.category, category_vi: c.category_vi, followers: c.followers, why_it_fits: c.why_it_fits, why_vi: c.why_vi, source: "ai" }, c.page_name || "page");
      await db.from("page_candidates").update({ status: "added" }).eq("job_id", c.job_id).eq("page_url", c.page_url);
      return reply(await state(`${msg} Tin của page này hiện sau 1 đến 2 lần quét.`));
    }

    if (action === "search") {
      if (!apifyToken) throw new Fail("no_apify", "Chưa có APIFY_TOKEN trong Supabase (Edge Functions > Secrets).", 409);
      const prompt = String(body.prompt || "").trim();
      const max = Number(body.max);
      if (prompt.length < 5 || prompt.length > 300) throw new Fail("bad_prompt", "Mô tả page cần tìm dài từ 5 đến 300 ký tự.");
      if (!MAX_CHOICES.includes(max)) throw new Fail("bad_max", `Số page chỉ được chọn ${MAX_CHOICES.join(", ")}.`);
      await collectSearches();
      const { data: running } = await db.from("page_search_jobs").select("id").eq("status", "started").limit(1);
      if (running?.length) throw new Fail("busy", "Đang có một lần tìm chưa xong. Đợi xong rồi tìm tiếp.", 409);
      const { count } = await db.from("page_search_jobs").select("id", { count: "exact", head: true }).gte("started_at", new Date(Date.now() - 864e5).toISOString());
      if ((count ?? 0) >= SEARCHES_PER_DAY) throw new Fail("limit", `Đã tìm ${SEARCHES_PER_DAY} lần trong 24 giờ. Mai tìm tiếp.`, 429);
      // Gửi mọi page Radar đã biết (đang theo dõi, đã ngừng, đã bấm "Bỏ qua") để actor trả toàn page mới.
      const { data: skipped } = await db.from("page_candidates").select("page_url").eq("status", "dismissed").limit(MAX_SKIP);
      const known = [...(await allPages()).map((p) => p.page_url), ...(skipped ?? []).map((d: { page_url: string }) => d.page_url)];
      const pagesToSkip = [...new Set(known)].slice(0, MAX_SKIP);
      const input = { searchPrompt: prompt, searchMaxPages: max, ...(pagesToSkip.length ? { pagesToSkip } : {}) };
      const res = await fetch(`${APIFY}/acts/${FINDER_ACTOR}/runs?timeout=600`, { method: "POST", headers: { ...A, "Content-Type": "application/json" }, body: JSON.stringify(input) });
      const run = await res.json().catch(() => null);
      if (!res.ok || !run?.data?.id) throw new Fail("apify", `Apify không bật được lần tìm (http ${res.status}).`, 502);
      await db.from("page_search_jobs").insert({ prompt, max_pages: max, apify_run_id: run.data.id, status: "started" });
      return reply(await state("Đang tìm page. Thường mất 2 đến 3 phút."));
    }

    throw new Fail("bad_action", `Không có lệnh ${action}.`);
  } catch (e) {
    if (e instanceof Fail) return reply({ error: e.code, message: e.message }, e.status);
    return reply({ error: "server", message: e instanceof Error ? e.message : "Lỗi máy chủ" }, 500);
  }
});
