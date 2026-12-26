# Bảng tin crypto tự cập nhật mỗi giờ (Supabase + Apify + Cloudflare)

Đọc [../AGENTS.md](../AGENTS.md) trước. Chỉ dùng project Supabase `topic-watch` (ref `xhirsfejbfnailgaugxi`).

## Chạy thế nào

```
Đầu mỗi giờ: pg_cron gọi Edge Function sync-news (kèm mã bí mật lấy từ Vault)
        |
1. Cất kết quả lần chạy Apify trước
   bài actor giữ (dataset mặc định) + mọi bài actor đã đọc (dataset allPosts, kèm lý do giữ hoặc bỏ)
   → bỏ bài đã có trong seen_posts → ghi news_items, lưu ảnh bài giữ vào Storage
        |
2. Lấy giá BTC, MX từ API công khai MEXC → ghi prices
        |
3. Bật lần chạy mới của Page actor production, bản build "aifilter"
   (page trong watch_pages, chỉ bài mới 2 ngày, luật giữ tin BTC trong ô prompt; AI lọc bài nằm trong actor)
        ↓
Web Cloudflare (radar/ và promo-crypto/live.js) đọc news_items, prices, watch_pages, news_stats bằng key công khai
```

## Phần Cài đặt trên web (nút bánh răng, hoặc link `#cai-dat`)

```
Ai mở web cũng vào được (bản demo, không cần mã quản trị, chọn ngày 24/12/2026)
        |
Web gọi Edge Function admin
        |
admin kiểm giới hạn: tối đa 40 page, 5 lần AI tìm page trong 24 giờ
        |
Lệnh: thêm page bằng link | ngừng theo dõi | theo dõi lại | AI tìm page | Thêm hoặc Bỏ qua page AI đề xuất
        ↓
watch_pages đổi ngay. Lần quét đầu giờ kế tiếp dùng danh sách mới.
```

- Ngừng theo dõi không xóa page: radar thôi đọc page đó, tin cũ của page bị ẩn (RLS gọi `page_removed`). Theo dõi lại thì tin hiện lại.
- Page thêm bằng link: tên tạm là chữ trong link, sync-news điền tên thật sau lần quét đầu. Tin hiện sau 1 đến 2 lần quét.
- AI tìm page: chạy actor Facebook Page Search Scraper (hằng `FINDER_ACTOR` trong hàm admin) với `searchPrompt`, `searchMaxPages` và `pagesToSkip`, thường 1,5 đến 3 phút. Kết quả đọc từ dataset mặc định của run. Tiền: $0.02 mỗi lần ra ít nhất 1 page, cộng $0.005 mỗi page. `pagesToSkip` gồm mọi page Radar đã biết (đang theo dõi, đã ngừng, đã đề xuất, đã bấm "Bỏ qua"), nên tìm lại cùng mô tả thì actor trả page khác. Lý do chọn page dịch sang tiếng Việt bằng 1 lần gọi gpt-6-luna nếu có `OPENAI_API_KEY`, không có thì hiện tiếng Anh.
- Trần: 40 page đang theo dõi, 5 lần tìm trong 24 giờ (tối đa $0.60 Apify mỗi ngày), mỗi lần 5, 10 hoặc 20 page. Page đã có hoặc đã bấm "Bỏ qua" không hiện lại.
- Không có mã quản trị nên ai có link cũng sửa được danh sách. Sửa nhầm thì bấm "Theo dõi lại", vì ngừng theo dõi không xóa page.
- Muốn khóa lại sau này: hàm `check_admin_code` và dòng `admin_code` trong Vault vẫn còn (admin.sql), chỉ cần gọi lại trong hàm admin.

## File

| File | Làm gì |
|---|---|
| `schema.sql` | bảng, RLS, mã bí mật, kho ảnh. Chạy 1 lần trong SQL Editor |
| `seed.sql` | dữ liệu ban đầu: 19 page, 148 bài đã đọc, 7 tin, giá ngày 24/12/2026 |
| `functions/sync-news/index.ts` | Edge Function chạy mỗi giờ. Deploy trong Edge Functions, tắt "Verify JWT" |
| `admin.sql` | phần Cài đặt: bảng page_search_jobs, page_candidates, mã quản trị trong Vault, ẩn tin của page đã ngừng. Chạy sau schema.sql |
| `page_info.sql` | cột logo, giới thiệu, thành phố của page; hàm `page_stats` (số bài mỗi ngày); lịch phút 30 mỗi giờ cho page-info |
| `functions/page-info/index.ts` | Edge Function: đọc thẻ og của trang page công khai và ảnh đại diện công khai, lưu logo vào Storage. Không cần key. Tắt "Verify JWT" |
| `page_info_fill_2026-12-24.sql` | thông tin 15 page đọc từ máy Mac ngày 24/12 (lúc đó Facebook chặn máy chủ Supabase) |
| `functions/admin/index.ts` | Edge Function cho phần Cài đặt. Tắt "Verify JWT". Không cần mã, giới hạn nằm trong code |
| `cron.sql` | hẹn giờ mỗi giờ và câu gọi thử |

## Việc người quản lý tự làm (key)

Edge Functions > Secrets > Add new secret:
- `APIFY_TOKEN` (bắt buộc): token Apify (Apify Console > Settings > API & Integrations). Thiếu nó thì Radar không tự quét và không tìm page được.
- `OPENAI_API_KEY` (không bắt buộc): chỉ để dịch lý do AI chọn page sang tiếng Việt. Lọc tin không dùng key này. Nên tạo key riêng cho demo, có đặt trần chi tiêu.

## Xem nó chạy

Trong SQL Editor:
```sql
select id, status, started_at, saved_at, posts_read, posts_ai, kept, ai_usd, apify_usd, error from sync_runs order by id desc limit 10;
select id, status_code, left(content::text, 300) from net._http_response order by id desc limit 5;
```

Dừng lịch: `select cron.unschedule('sync-news-hourly');`
Bỏ một page: dùng phần Cài đặt trên web, hoặc đặt `active = false` trong bảng `watch_pages`.
Xem các lần AI tìm page:
```sql
select id, status, prompt, max_pages, found, new_found, apify_usd, ai_usd, error from page_search_jobs order by id desc limit 10;
```

## Thông tin page (logo, người theo dõi, bài mỗi ngày)

```
Phút 30 mỗi giờ: pg_cron gọi page-info
        |
Chọn tối đa 5 page quá 24 giờ chưa cập nhật, đọc lần lượt, nghỉ 4 giây giữa 2 page
        |
Trang page công khai (thẻ og): tên, thành phố, số người theo dõi, giới thiệu, id page
Ảnh đại diện công khai graph.facebook.com/<tên trong link>/picture → lưu news-img/logo/
        ↓
watch_pages. Web đọc thêm page_stats(): bài 7 ngày, bài mỗi ngày, tin BTC 7 ngày.
```

- Facebook hay chặn máy chủ Supabase khi đọc nhiều page liền nhau. Bị chặn thì các page còn lại chỉ lấy logo, thông tin thử lại sau khoảng 1 giờ.
- Lấy logo theo tên trong link, không theo id page: theo id thì Facebook trả hình người mặc định.
- Bài mỗi ngày = số bài 7 ngày / số ngày từ bài cũ nhất trong mẫu tới giờ (1 đến 7 ngày), tính từ seen_posts.
