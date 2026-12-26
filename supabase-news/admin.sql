-- admin.sql: phần "Cài đặt" của Radar (ngừng theo dõi page, thêm page bằng link, AI tìm thêm page).
-- Chạy sau schema.sql, trong SQL Editor của project topic-watch. Chạy lại nhiều lần vẫn an toàn.
-- Chỉ Edge Function "admin" (key máy chủ) ghi được các bảng này. Web chỉ đọc như cũ.

-- Thêm cột cho danh sách page.
alter table public.watch_pages add column if not exists category_vi text;
alter table public.watch_pages add column if not exists why_vi      text;
alter table public.watch_pages add column if not exists source      text not null default 'ai';
alter table public.watch_pages add column if not exists removed_at  timestamptz;

-- Một khóa cho mỗi page, dù link viết kiểu nào: tên trong link viết thường,
-- hoặc số id với link profile.php?id=, /people/<tên>/<id>, /pages/<tên>/<id>.
create or replace function public.fb_key(u text)
returns text language sql immutable set search_path = '' as $$
  select case
    when u ~* 'facebook\.com/profile\.php' and u ~* '[?&]id=\d{5,}'
      then (regexp_match(u, '[?&]id=(\d{5,})', 'i'))[1]
    when u ~* 'facebook\.com/(people|pages)/[^/?#]+/\d{5,}'
      then (regexp_match(u, 'facebook\.com/(?:people|pages)/[^/?#]+/(\d{5,})', 'i'))[1]
    else lower(split_part(split_part(split_part(
      regexp_replace(coalesce(u, ''), '^(https?://)?([a-z]+\.)?facebook\.com/', '', 'i'), '#', 1), '?', 1), '/', 1))
  end
$$;

-- true khi link này thuộc một page đã ngừng theo dõi (và không còn bản nào đang theo dõi).
create or replace function public.page_removed(u text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.watch_pages w where not w.active and public.fb_key(w.page_url) = public.fb_key(u))
     and not exists (select 1 from public.watch_pages w where w.active and public.fb_key(w.page_url) = public.fb_key(u))
$$;
revoke execute on function public.page_removed(text) from public;
grant execute on function public.page_removed(text) to anon, authenticated, service_role;

-- Tin của page đã ngừng theo dõi thì ẩn khỏi web. Theo dõi lại thì tin hiện lại.
drop policy if exists "web reads kept news" on public.news_items;
create policy "web reads kept news" on public.news_items for select to anon, authenticated
  using (keep and not public.page_removed(page_url));

create or replace function public.news_stats()
returns json language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'pages',         (select count(*) from public.watch_pages where active),
    'posts_read_7d', (select count(*) from public.seen_posts where posted_at > now() - interval '7 days'),
    'kept_7d',       (select count(*) from public.news_items where keep and posted_at > now() - interval '7 days' and not public.page_removed(page_url)),
    'last_sync',     (select max(saved_at) from public.sync_runs where status = 'saved')
  )
$$;
revoke execute on function public.news_stats() from public;
grant execute on function public.news_stats() to anon, authenticated, service_role;

-- Mỗi lần bấm "Tìm page" là một lần chạy actor Facebook Page Search Scraper: started -> done (hoặc failed).
create table if not exists public.page_search_jobs (
  id           bigint generated always as identity primary key,
  prompt       text not null,
  max_pages    integer not null,
  apify_run_id text,
  status       text not null default 'started',
  started_at   timestamptz not null default now(),
  done_at      timestamptz,
  found        integer,
  new_found    integer,
  apify_usd    numeric,
  ai_usd       numeric,
  error        text
);

-- Page AI tìm được, chờ người quản lý bấm "Thêm" hoặc "Bỏ qua". status: new | added | dismissed | duplicate.
create table if not exists public.page_candidates (
  job_id         bigint not null references public.page_search_jobs(id) on delete cascade,
  page_url       text not null,
  page_name      text,
  category       text,
  category_vi    text,
  followers      integer,
  latest_post_at timestamptz,
  why_it_fits    text,
  why_vi         text,
  rank           integer,
  status         text not null default 'new',
  primary key (job_id, page_url)
);
-- Logo của page đề xuất (25/12/2026): hàm admin lưu ảnh vào Storage news-img/logo/ ngay khi có thẻ.
alter table public.page_candidates add column if not exists logo_url text;

alter table public.page_search_jobs enable row level security;
alter table public.page_candidates  enable row level security;
revoke all on public.page_search_jobs, public.page_candidates from anon, authenticated;
grant all on public.page_search_jobs, public.page_candidates to service_role;
grant usage, select on all sequences in schema public to service_role;
-- Không có policy: web không đọc được 2 bảng này.

-- Mã quản trị: Supabase tự sinh, cất trong Vault (tên admin_code). Xem: Integrations > Vault > admin_code.
-- Đổi mã: sửa giá trị trong Vault (nên dài từ 16 ký tự).
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'admin_code') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(12), 'hex'), 'admin_code', 'Mã quản trị cho phần Cài đặt của Radar');
  end if;
end $$;

create or replace function public.check_admin_code(s text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(length(s), 0) >= 8
     and exists (select 1 from vault.decrypted_secrets where name = 'admin_code' and decrypted_secret = s)
$$;
revoke execute on function public.check_admin_code(text) from public, anon, authenticated;
grant execute on function public.check_admin_code(text) to service_role;

-- 19 page đầu tiên: loại page và lý do bằng tiếng Việt (trước đây nằm trong radar/pages.js).
update public.watch_pages set category_vi = coalesce(category_vi, 'Trang tin tức'), why_vi = coalesce(why_vi, null) where page_url = 'https://www.facebook.com/nguoiquansat.thongtintaichinh';
update public.watch_pages set category_vi = coalesce(category_vi, 'Tài chính'), why_vi = coalesce(why_vi, 'Tin thị trường crypto, blockchain tiếng Việt, nhiều người theo dõi') where page_url = 'https://www.facebook.com/Coin28vn';
update public.watch_pages set category_vi = coalesce(category_vi, 'Tạp chí'), why_vi = coalesce(why_vi, null) where page_url = 'https://www.facebook.com/vneconomy.vn';
update public.watch_pages set category_vi = coalesce(category_vi, 'Tạp chí'), why_vi = coalesce(why_vi, null) where page_url = 'https://www.facebook.com/vietnamfinancevn';
update public.watch_pages set category_vi = coalesce(category_vi, 'Trang tin tức'), why_vi = coalesce(why_vi, 'Tin và phân tích crypto tiếng Việt, đăng mỗi ngày về thị trường thế giới') where page_url = 'https://www.facebook.com/5phutcrypto.tkv';
update public.watch_pages set category_vi = coalesce(category_vi, 'Trang tin tức'), why_vi = coalesce(why_vi, 'Tin và phân tích crypto tiếng Việt, thường xuyên viết về BTC, blockchain') where page_url = 'https://www.facebook.com/ThuanCapital';
update public.watch_pages set category_vi = coalesce(category_vi, 'Trang tin tức'), why_vi = coalesce(why_vi, 'Trang tin crypto tiếng Việt, đăng đều về tiền mã hóa và blockchain') where page_url = 'https://www.facebook.com/blogtienao';
update public.watch_pages set category_vi = coalesce(category_vi, 'Tổ chức cộng đồng'), why_vi = coalesce(why_vi, 'Tin crypto, blockchain tiếng Việt, đăng mỗi ngày về crypto và DeFi') where page_url = 'https://www.facebook.com/tintuccoin68';
update public.watch_pages set category_vi = coalesce(category_vi, null), why_vi = coalesce(why_vi, null) where page_url = 'https://www.facebook.com/remitano';
update public.watch_pages set category_vi = coalesce(category_vi, null), why_vi = coalesce(why_vi, null) where page_url = 'https://www.facebook.com/binancevietnamese';
update public.watch_pages set category_vi = coalesce(category_vi, 'Trang tin tức'), why_vi = coalesce(why_vi, 'Tin crypto, blockchain tiếng Việt, cập nhật mỗi ngày, lượng đọc ổn định') where page_url = 'https://www.facebook.com/coinminutesvn';
update public.watch_pages set category_vi = coalesce(category_vi, 'Nhà xuất bản'), why_vi = coalesce(why_vi, null) where page_url = 'https://www.facebook.com/BloombergBusinessweekVietnam';
update public.watch_pages set category_vi = coalesce(category_vi, 'Công ty công nghệ'), why_vi = coalesce(why_vi, null) where page_url = 'https://www.facebook.com/OKXVietnamOfficial';
update public.watch_pages set category_vi = coalesce(category_vi, 'Sàn giao dịch crypto'), why_vi = coalesce(why_vi, null) where page_url = 'https://www.facebook.com/MEXCVN';
update public.watch_pages set category_vi = coalesce(category_vi, null), why_vi = coalesce(why_vi, null) where page_url = 'https://www.facebook.com/www.bitcoinvn.io';
update public.watch_pages set category_vi = coalesce(category_vi, 'Trang tin tức'), why_vi = coalesce(why_vi, 'Tin blockchain tiếng Việt cập nhật liên tục, có vài bài lạc đề') where page_url = 'https://www.facebook.com/followinvn';
update public.watch_pages set category_vi = coalesce(category_vi, null), why_vi = coalesce(why_vi, null) where page_url = 'https://www.facebook.com/Bybit.Vietnamese';
update public.watch_pages set category_vi = coalesce(category_vi, null), why_vi = coalesce(why_vi, null) where page_url = 'https://www.facebook.com/kyrosventures';
update public.watch_pages set category_vi = coalesce(category_vi, 'Công ty phần mềm'), why_vi = coalesce(why_vi, null) where page_url = 'https://www.facebook.com/scexofficial';
