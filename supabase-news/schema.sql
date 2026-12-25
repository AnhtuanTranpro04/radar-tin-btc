-- topic-watch: bảng tin crypto cập nhật mỗi giờ.
-- Chạy file này một lần trong SQL Editor của project Supabase topic-watch (không phải project nào khác).
-- Web chỉ được đọc: tin đã giữ, giá, danh sách page, số liệu. Mọi thứ còn lại chỉ Edge Function đọc và ghi được.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Page đang theo dõi. Bỏ một page: đổi active thành false trong Table Editor.
create table if not exists public.watch_pages (
  page_url    text primary key,
  page_name   text,
  category    text,
  followers   integer,
  why_it_fits text,
  active      boolean not null default true,
  added_at    timestamptz not null default now()
);

-- Mọi bài đã đọc (chỉ id và giờ đăng), để đếm "đọc N bài" cho đúng và không đọc lại.
create table if not exists public.seen_posts (
  post_id     text primary key,
  page_url    text,
  posted_at   timestamptz,
  has_keyword boolean not null default false,
  seen_at     timestamptz not null default now()
);

-- Bài có từ khóa mà AI đã đọc. keep = true là tin hiện trên web.
create table if not exists public.news_items (
  post_id       text primary key,
  coin          text not null default 'BTC',
  keep          boolean not null default false,
  headline      text,
  kind          text,
  price_mention text,
  reason        text,
  text          text,
  page_name     text,
  page_url      text,
  post_url      text,
  posted_at     timestamptz,
  image         text,
  images        jsonb not null default '[]'::jsonb,
  checked_at    timestamptz not null default now()
);
create index if not exists news_items_keep_posted on public.news_items (keep, posted_at desc);

-- Giá mới nhất từ API công khai của MEXC.
create table if not exists public.prices (
  symbol       text primary key,
  last_price   numeric,
  change_pct   numeric,
  quote_volume numeric,
  at           timestamptz not null default now()
);

-- Mỗi lần chạy Apify: started -> saved (hoặc failed).
create table if not exists public.sync_runs (
  id           bigint generated always as identity primary key,
  apify_run_id text,
  status       text not null default 'started',
  started_at   timestamptz not null default now(),
  saved_at     timestamptz,
  posts_read   integer,
  posts_ai     integer,
  kept         integer,
  ai_usd       numeric,
  apify_usd    numeric,
  error        text
);

alter table public.watch_pages enable row level security;
alter table public.seen_posts  enable row level security;
alter table public.news_items  enable row level security;
alter table public.prices      enable row level security;
alter table public.sync_runs   enable row level security;

-- Web (anon) chỉ đọc 3 bảng, và chỉ dòng được phép.
grant select on public.news_items, public.prices, public.watch_pages to anon, authenticated;
grant all on public.watch_pages, public.seen_posts, public.news_items, public.prices, public.sync_runs to service_role;

drop policy if exists "web reads kept news" on public.news_items;
create policy "web reads kept news" on public.news_items for select to anon, authenticated using (keep);
drop policy if exists "web reads prices" on public.prices;
create policy "web reads prices" on public.prices for select to anon, authenticated using (true);
drop policy if exists "web reads active pages" on public.watch_pages;
create policy "web reads active pages" on public.watch_pages for select to anon, authenticated using (active);
-- seen_posts và sync_runs: không có policy, nên web không đọc được.

-- Số liệu cho web, không lộ cột riêng.
create or replace function public.news_stats()
returns json language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'pages',         (select count(*) from public.watch_pages where active),
    'posts_read_7d', (select count(*) from public.seen_posts where posted_at > now() - interval '7 days'),
    'kept_7d',       (select count(*) from public.news_items where keep and posted_at > now() - interval '7 days'),
    'last_sync',     (select max(saved_at) from public.sync_runs where status = 'saved')
  )
$$;
revoke execute on function public.news_stats() from public;
grant execute on function public.news_stats() to anon, authenticated, service_role;

-- Mã bí mật cho lệnh gọi mỗi giờ. Supabase tự sinh, cất trong Vault, không ai phải gõ.
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'sync_secret') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(24), 'hex'), 'sync_secret', 'Header x-sync-secret của sync-news');
  end if;
end $$;

create or replace function public.check_sync_secret(s text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'sync_secret' and decrypted_secret = s)
$$;
revoke execute on function public.check_sync_secret(text) from public, anon, authenticated;
grant execute on function public.check_sync_secret(text) to service_role;

-- Ảnh của tin đã giữ (link ảnh Facebook hết hạn sau vài ngày, nên lưu một bản).
insert into storage.buckets (id, name, public)
values ('news-img', 'news-img', true)
on conflict (id) do nothing;
