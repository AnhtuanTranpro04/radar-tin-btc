// admin: phần "Cài đặt" của Radar gọi hàm này. Bản demo: không cần mã quản trị (anh chọn ngày 24/12/2026).
// Radar chỉ theo dõi đúng danh sách page này (anh chốt 25/12/2026, xem SPEC_RADAR_LIST.md). Radar không tìm page:
// muốn thêm page thì dán link (ví dụ link lấy từ actor tìm page riêng). Hàm này không gọi Apify, không gọi AI.
// Chặn chi phí quét mỗi giờ: tối đa 40 page đang theo dõi.
// Lệnh (POST JSON {action, ...}):
//   list                      danh sách page (đang theo dõi + đã ngừng)
//   remove  {page_url}        ngừng theo dõi (không xóa hẳn, tin cũ bị ẩn)
//   restore {page_url}        theo dõi lại
//   add     {url}             thêm page bằng link
// Secrets: APIFY_TOKEN chỉ để báo web biết sync-news quét được chưa (hàm này không dùng token đó).
import { createClient } from "npm:@supabase/supabase-js@2";

const MAX_ACTIVE = 40; // trần số page theo dõi, giữ chi phí mỗi giờ thấp
const ORIGINS = [/^https:\/\/([a-z0-9-]+\.)?topic-watch-crypto\.pages\.dev$/, /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/];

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

  async function allPages() {
    const { data, error } = await db.from("watch_pages").select("page_url, page_name, category, category_vi, followers, why_it_fits, why_vi, active, source, added_at, removed_at").order("added_at");
    if (error) throw new Fail("db", `Lỗi đọc danh sách page: ${error.message}`, 500);
    return data ?? [];
  }

  async function state(message?: string) {
    const pages = await allPages();
    return {
      ok: true, message: message ?? null, pages,
      limits: { maxActive: MAX_ACTIVE },
      ready: { apify: Boolean(apifyToken) },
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
      return reply(await state(`${msg} Tin của page này hiện sau 1 đến 2 lần quét.`));
    }

    throw new Fail("bad_action", `Không có lệnh ${action}.`);
  } catch (e) {
    if (e instanceof Fail) return reply({ error: e.code, message: e.message }, e.status);
    return reply({ error: "server", message: e instanceof Error ? e.message : "Lỗi máy chủ" }, 500);
  }
});
