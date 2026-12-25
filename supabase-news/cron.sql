-- Hẹn giờ: phút 0 của mỗi giờ, Supabase gọi Edge Function sync-news.
-- Mã bí mật lấy từ Vault ngay lúc gọi, không nằm trong file này.
-- Dừng lịch: select cron.unschedule('sync-news-hourly');

select cron.schedule(
  'sync-news-hourly',
  '0 * * * *',
  $job$
  select net.http_post(
    url := 'https://xhirsfejbfnailgaugxi.supabase.co/functions/v1/sync-news',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-sync-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'sync_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000
  );
  $job$
);

-- Gọi thử ngay một lần, không chờ tới giờ:
-- select net.http_post(url := 'https://xhirsfejbfnailgaugxi.supabase.co/functions/v1/sync-news',
--   headers := jsonb_build_object('Content-Type','application/json','x-sync-secret',(select decrypted_secret from vault.decrypted_secrets where name='sync_secret')),
--   body := '{}'::jsonb, timeout_milliseconds := 120000);
-- Xem kết quả: select id, status_code, left(content::text, 300) from net._http_response order by id desc limit 5;
