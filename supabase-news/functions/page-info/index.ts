// page-info: lấy logo, số người theo dõi, thành phố, giới thiệu của từng page đang theo dõi.
// Nguồn miễn phí, không cần key: thẻ og của trang page công khai, và link ảnh đại diện công khai graph.facebook.com/<page>/picture.
// Logo lưu một bản vào Storage (news-img/logo/) vì link ảnh Facebook hết hạn sau vài ngày.
// pg_cron gọi phút 30 mỗi giờ (page_info.sql); mỗi lần đọc tối đa 5 page quá 24 giờ chưa cập nhật, lần lượt từng page.
// Bị Facebook chặn (trả trang không có thẻ og) thì các page còn lại chỉ lấy logo, thông tin thử lại sau khoảng 1 giờ.
// Body {"force":true}: bỏ qua mốc 24 giờ.
import { createClient } from "npm:@supabase/supabase-js@2";

const BUCKET = "news-img";
const STALE_HOURS = 24;
const MAX_PER_CALL = 5; // Facebook chặn khi đọc nhiều page liền nhau từ máy chủ, nên mỗi giờ chỉ đọc vài page
const GAP_MS = 4000; // nghỉ giữa 2 page
const UA = "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const decode = (s: string) =>
  s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"').replace(/&#039;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

function meta(html: string, prop: string): string | null {
  const esc = prop.replace(/[.:]/g, "\\$&");
  const m = html.match(new RegExp(`<meta[^>]+(?:property|name)="${esc}"[^>]+content="([^"]*)"`, "i")) ||
    html.match(new RegExp(`<meta[^>]+content="([^"]*)"[^>]+(?:property|name)="${esc}"`, "i"));
  return m ? decode(m[1]).trim() : null;
}

// "183.921" (vi), "183,921" (en), "1,2 triệu", "45K" → số.
function num(raw: string, unit?: string): number | null {
  const u = (unit || "").toLowerCase();
  const mult = u === "k" || u === "n" || u === "nghìn" ? 1e3 : u === "m" || u === "tr" || u === "triệu" ? 1e6 : 1;
  if (mult > 1) {
    const v = Number(raw.replace(",", "."));
    return Number.isFinite(v) ? Math.round(v * mult) : null;
  }
  const v = Number(raw.replace(/[^\d]/g, ""));
  return Number.isFinite(v) && raw.replace(/[^\d]/g, "") ? v : null;
}

// og:description: "<tên>[, <thành phố>]. 183.921 người theo dõi · 10.524 người đang nói về điều này[ · 79 lượt đăng ký ở đây]. <giới thiệu>"
// Bản tiếng Anh: "... 183,921 likes · 10,524 talking about this · 79 were here. <intro>"
function parseDescription(d: string) {
  const unit = "(K|M|N|nghìn|triệu|tr)?";
  const f = d.match(new RegExp(`([\\d.,]+)\\s*${unit}\\s*(?:người theo dõi|followers)`, "i")) ||
    d.match(new RegExp(`([\\d.,]+)\\s*${unit}\\s*(?:lượt thích|likes)`, "i"));
  const t = d.match(new RegExp(`([\\d.,]+)\\s*${unit}\\s*(?:người đang nói về điều này|talking about this)`, "i"));
  const stats = d.match(/^[\s\S]*?(?:người đang nói về điều này|talking about this|người theo dõi|followers|lượt thích|likes)(?:\s*·\s*[\d.,]+\s*(?:K|M|N)?\s*(?:người đang nói về điều này|talking about this|lượt đăng ký ở đây|were here))*\.\s*/i);
  let intro = stats ? d.slice(stats[0].length) : null;
  if (intro) intro = intro.replace(/\s*(\.\.\.|…)\s*$/, "…").replace(/\s+\n/g, "\n").trim();
  return {
    followers: f ? num(f[1], f[2]) : null,
    talking: t ? num(t[1], t[2]) : null,
    intro: intro ? (intro.length > 400 ? intro.slice(0, 399) + "…" : intro) : null,
  };
}

function slugOf(url: string): string {
  const id = url.match(/[?&]id=(\d{5,})/) || url.match(/\/(\d{5,})\/?$/);
  if (id) return id[1];
  return url.replace(/^(https?:\/\/)?([a-z]+\.)?facebook\.com\//i, "").split(/[?#/]/)[0];
}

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

Deno.serve(async (req) => {
  const db = createClient(Deno.env.get("SUPABASE_URL")!, serverKey(), { auth: { persistSession: false } });
  const { data: allowed, error: secretError } = await db.rpc("check_sync_secret", { s: req.headers.get("x-sync-secret") ?? "" });
  if (secretError || allowed !== true) return json({ error: "forbidden" }, 403);
  const body = await req.json().catch(() => ({}));
  const force = body?.force === true;

  let q = db.from("watch_pages").select("page_url, page_name, fb_id, info_at").eq("active", true).order("info_at", { ascending: true, nullsFirst: true }).limit(MAX_PER_CALL);
  if (!force) q = q.or(`info_at.is.null,info_at.lt.${new Date(Date.now() - STALE_HOURS * 3600e3).toISOString()}`);
  const { data: pages, error } = await q;
  if (error) return json({ error: error.message }, 500);

  const done: unknown[] = [];
  let blocked = false;
  const work = async (p: { page_url: string; page_name: string | null; fb_id: string | null }) => {
    const now = new Date().toISOString();
    const slug = slugOf(p.page_url);
    const out: Record<string, unknown> = { page_url: p.page_url };
    const update: Record<string, unknown> = { info_at: now, info_error: null };
    try {
      if (blocked) {
        // Facebook đã chặn ở page trước: lần này chỉ lấy logo, thông tin page để giờ sau.
        update.info_error = "Chưa đọc: Facebook đang chặn máy chủ";
        update.info_at = new Date(Date.now() - (STALE_HOURS - 1) * 3600e3).toISOString();
      } else {
      const res = await fetch(`https://www.facebook.com/${/^\d+$/.test(slug) ? `profile.php?id=${slug}` : slug}`, {
        headers: { "User-Agent": UA, "Accept-Language": "vi-VN,vi;q=0.9,en;q=0.5" },
        redirect: "follow",
        signal: AbortSignal.timeout(20_000),
      });
      const html = await res.text();
      const title = meta(html, "og:title");
      const desc = meta(html, "og:description");
      if (!res.ok || !title) {
        update.info_error = `Facebook không trả thông tin page (http ${res.status})`;
        update.info_at = new Date(Date.now() - (STALE_HOURS - 1) * 3600e3).toISOString(); // thử lại sau khoảng 1 giờ
        blocked = true;
      } else {
        const [name, city] = title.split(/\s+\|\s+/);
        const d = desc ? parseDescription(desc) : { followers: null, talking: null, intro: null };
        const id = (meta(html, "al:android:url") || "").match(/fb:\/\/(?:profile|page)\/(\d+)/)?.[1] ||
          (meta(html, "og:image") || "").match(/media_id=(\d+)/)?.[1] || p.fb_id || null;
        Object.assign(update, { city: city || null, intro: d.intro, fb_id: id });
        if (d.followers != null) update.followers = d.followers;
        if (d.talking != null) update.talking_about = d.talking;
        if (!p.page_name && name) update.page_name = name;
        Object.assign(out, { name, city, followers: d.followers, id, intro: d.intro ? d.intro.slice(0, 60) : null });
      }
      }
      // Logo: ảnh đại diện công khai, lưu một bản. Gọi theo tên trong link: gọi theo id page thì Facebook trả hình người mặc định.
      const pic = await fetch(`https://graph.facebook.com/${encodeURIComponent(slug)}/picture?width=320&height=320`, { redirect: "follow", signal: AbortSignal.timeout(15_000) });
      const type = (pic.headers.get("content-type") || "").split(";")[0];
      if (pic.ok && /^image\/(jpeg|png|webp|gif)$/.test(type)) {
        const bytes = new Uint8Array(await pic.arrayBuffer());
        const path = `logo/${slug.toLowerCase()}.${type === "image/png" ? "png" : "jpg"}`;
        const up = await db.storage.from(BUCKET).upload(path, bytes, { contentType: type, upsert: true, cacheControl: "86400" });
        if (!up.error) update.logo_url = `${db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl}?v=${Date.parse(now)}`;
        out.logo = up.error ? `upload lỗi: ${up.error.message}` : "ok";
      } else {
        out.logo = `không lấy được ảnh (http ${pic.status})`;
      }
    } catch (e) {
      update.info_error = e instanceof Error ? e.message : "lỗi";
    }
    const { error: upErr } = await db.from("watch_pages").update(update).eq("page_url", p.page_url);
    out.saved = upErr ? upErr.message : "ok";
    if (update.info_error) out.error = update.info_error;
    done.push(out);
  };
  const list = pages ?? [];
  for (let i = 0; i < list.length; i++) {
    if (i) await new Promise((r) => setTimeout(r, GAP_MS));
    await work(list[i]);
  }
  return json({ pages: list.length, read: done.length, blocked, done });
});
