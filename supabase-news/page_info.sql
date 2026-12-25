-- page_info.sql: logo, số người theo dõi, giới thiệu và số bài mỗi ngày của từng page.
-- Chạy sau schema.sql và admin.sql, trong SQL Editor của project topic-watch. Chạy lại vẫn an toàn.

alter table public.watch_pages add column if not exists fb_id         text;
alter table public.watch_pages add column if not exists logo_url      text;
alter table public.watch_pages add column if not exists intro         text;
alter table public.watch_pages add column if not exists city          text;
alter table public.watch_pages add column if not exists talking_about integer;
alter table public.watch_pages add column if not exists info_at       timestamptz;
alter table public.watch_pages add column if not exists info_error    text;

-- Số bài 7 ngày của mỗi page đang theo dõi, tính từ bài radar đã đọc (seen_posts).
-- Bài mỗi ngày = số bài / số ngày từ bài cũ nhất trong mẫu tới giờ (từ 1 đến 7 ngày),
-- để page đăng nhiều mà mỗi lần chỉ đọc 15 bài vẫn ra đúng nhịp đăng.
create or replace function public.page_stats()
returns table (page_url text, posts_7d integer, posts_per_day numeric, last_post_at timestamptz, btc_7d integer)
language sql stable security definer set search_path = '' as $$
  with p as (
    select w.page_url as url, public.fb_key(w.page_url) as k from public.watch_pages w where w.active
  ), s as (
    select public.fb_key(sp.page_url) as k, count(*) as n, min(sp.posted_at) as first_at, max(sp.posted_at) as last_at
    from public.seen_posts sp where sp.posted_at > now() - interval '7 days' group by 1
  ), b as (
    select public.fb_key(ni.page_url) as k, count(*) as n
    from public.news_items ni where ni.keep and ni.posted_at > now() - interval '7 days' group by 1
  )
  select p.url,
         coalesce(s.n, 0)::integer,
         case when s.n is null then 0
              else round(s.n / greatest(1, least(7, extract(epoch from now() - s.first_at) / 86400))::numeric, 1) end,
         s.last_at,
         coalesce(b.n, 0)::integer
  from p left join s on s.k = p.k left join b on b.k = p.k
$$;
revoke execute on function public.page_stats() from public;
grant execute on function public.page_stats() to anon, authenticated, service_role;

-- Cập nhật thông tin page: phút 30 mỗi giờ, mỗi lần chỉ làm page nào quá 24 giờ chưa cập nhật.
select cron.unschedule('page-info-hourly') where exists (select 1 from cron.job where jobname = 'page-info-hourly');
select cron.schedule('page-info-hourly', '30 * * * *', $job$
  select net.http_post(
    url := 'https://xhirsfejbfnailgaugxi.supabase.co/functions/v1/page-info',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-sync-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'sync_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000);
$job$);

-- Chạy ngay cho mọi page (không chờ phút 30):
-- select net.http_post(url := 'https://xhirsfejbfnailgaugxi.supabase.co/functions/v1/page-info',
--   headers := jsonb_build_object('Content-Type','application/json','x-sync-secret',(select decrypted_secret from vault.decrypted_secrets where name='sync_secret')),
--   body := '{"force":true}'::jsonb, timeout_milliseconds := 120000);
-- Xem kết quả: select id, status_code, left(content::text, 2000) from net._http_response order by id desc limit 3;
