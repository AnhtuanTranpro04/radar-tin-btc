# Radar tin BTC

Web đang chạy: https://topic-watch-crypto.pages.dev

| Thư mục | Là gì | Sửa UI có cần đụng không |
|---|---|---|
| `radar/index.html` | Toàn bộ giao diện: 1 file HTML, không cần build | Có, chỉ file này |
| `supabase-news/` | Máy chủ: Supabase Edge Functions và SQL | Không |

## Dữ liệu đi thế nào

```
mỗi giờ: Supabase gọi Page actor trên Apify, AI giữ bài có tin về Bitcoin
   ▼
tin lưu vào bảng news_items, giá BTC và MX từ MEXC lưu vào prices
   ▼
radar/index.html đọc 2 bảng này bằng key công khai (chỉ đọc), 5 phút tải lại 1 lần
```

## Chạy trên máy

```
cd radar
python3 -m http.server 8000
```

Mở http://localhost:8000. Trang hiện tin thật.

## Cẩn thận khi sửa phần "Cài đặt"

- Nút "Thêm" và "Ngừng theo dõi" gọi máy chủ thật. Bấm là đổi danh sách page của web thật.
- Khi sửa giao diện phần này, đừng bấm 2 nút đó. Muốn thử thì báo chủ dự án trước.
- Nút "Tìm page" chạy actor Facebook Page Search Scraper trên Apify (tốn tiền thật, tối đa 5 lần mỗi 24 giờ). Khi sửa giao diện phần này, đừng bấm nút đó.

## Gửi bản sửa

Tạo branch, sửa `radar/index.html`, mở pull request. Chủ dự án duyệt rồi đẩy lên Cloudflare Pages.
