# Spec dựng lại Radar tin BTC

Bản 26/12/2026. Viết theo code ở commit `41788aa` của repo https://github.com/AnhtuanTranpro04/radar-tin-btc.
Web gốc đang chạy: https://topic-watch-crypto.pages.dev

File này đủ để một người, hoặc agent lập trình của họ (Claude Code, Codex, Cursor...), dựng lại Radar giống hệt bản gốc
trên tài khoản Apify, Supabase và Cloudflare của chính họ, rồi đổi sang chủ đề họ muốn. Chỉ cần đọc file này.
Code trong repo là bản mẫu chạy thật. Spec mô tả đủ để viết lại từ đầu nếu không dùng code đó.

## 0. Cách dùng file này

### 0.1 Cho người

1. Tạo 3 tài khoản miễn phí: Apify, Supabase, Cloudflare (mục 3).
2. Mở agent lập trình trong một thư mục trống, dán câu sau và sửa phần trong ngoặc nhọn:

```
Đọc https://github.com/AnhtuanTranpro04/radar-tin-btc/blob/main/SPEC_RADAR.md từ đầu đến cuối.
Dựng lại Radar y hệt trên tài khoản của tôi, theo đúng thứ tự ở mục 9.
Chủ đề của tôi: <ví dụ: tin về giá vàng SJC, từ các page tiếng Việt>.
Khi cần key hoặc token, dừng lại và chỉ tôi chỗ tự dán, không tự gõ key.
Xong thì chạy hết danh sách kiểm tra ở mục 10 và báo kết quả.
```

3. Agent sẽ dừng ở 3 chỗ để bạn tự làm: dán token Apify vào Supabase, đăng nhập Supabase CLI, đăng nhập Cloudflare.

### 0.2 Cho agent

- Làm theo thứ tự mục 9. Mỗi bước có cách kiểm tra; bước sau chỉ bắt đầu khi bước trước đã qua.
- Mục 5, 6, 7 là hợp đồng chính xác: tên bảng, tên cột, JSON gửi và nhận, chữ trên màn hình. Viết đúng như vậy.
  Chỗ spec ghi "(không rõ trong code)" thì chọn cách đơn giản nhất và ghi lại lựa chọn trong README của người dùng.
- Mọi giá trị gắn với bản gốc phải thay bằng của người dùng: địa chỉ project Supabase, key công khai, tên miền web,
  chủ đề, thương hiệu. Danh sách đầy đủ ở mục 8. Không gọi project Supabase của bản gốc.
- Không tự gõ key hay token vào bất cứ đâu. Người dùng tự dán vào Supabase Secrets.
- Không đưa thương hiệu của bản gốc (Nghiên AI, MEXC Foundation, logo) sang bản của người dùng.
- Ký hiệu thay chỗ dùng trong file: `<PROJECT_REF>` (mã project Supabase), `<SUPABASE_URL>` = `https://<PROJECT_REF>.supabase.co`,
  `<SUPABASE_PUBLISHABLE_KEY>`, `<APIFY_TOKEN>`, `<OPENAI_API_KEY>`, `<WEB_DOMAIN>` (tên miền web, ví dụ `my-radar.pages.dev`).
- Số dòng `L123` trong mục 7 trỏ vào `radar/index.html`. Số dòng `file:123` trong mục 6 trỏ vào file trong `supabase-news/`.

## 1. Radar làm gì

Người xem mở 1 link và thấy tin mới về một chủ đề (bản gốc: Bitcoin), lấy từ các page Facebook công khai.
AI đọc từng bài và chỉ giữ bài có tin thật về chủ đề. Mỗi giờ tự quét một lần. Không cần đăng nhập Facebook.

Ai mở web cũng làm được 3 việc:
- đọc tin, lọc theo loại tin, page, khoảng thời gian, tìm theo chữ;
- xem giá (bản gốc: BTC và MX trên sàn MEXC);
- trong phần Cài đặt: thêm page bằng link, ngừng hoặc theo dõi lại page, bấm "Tìm page" để AI đề xuất page mới.

Ví dụ thật, đi hết một vòng:

```
24/12/2026 20:54 VN  page "5 Phút Crypto" đăng bài về việc Trung Quốc muốn cấm máy đào BTC
        |
25/12 18:34 VN  hàm sync-news được gọi (lần này gọi tay ngay sau khi deploy;
  bình thường pg_cron trong Supabase gọi ở phút 0 mỗi giờ)
        |
sync-news bật 1 run của Page actor trên Apify, kèm 19 link page và luật giữ tin Bitcoin
        |
Page actor đọc bài mới của 19 page; AI trong actor đọc 106 bài, giữ 3 bài, kèm lý do
  bài trên được giữ: "Reports China's proposed ban on BTC mining hardware and pools."
        |
18:36 VN  lần gọi sync-news sau: đọc kết quả run, lưu ảnh bài vào Supabase Storage,
  ghi bảng news_items: headline "Trung Quốc muốn cấm cả sản xuất máy đào BTC lẫn mining pool", kind "tin"
        |
Web đọc news_items bằng key công khai (chỉ đọc), hiện 1 card tin có ảnh, tên page, giờ đăng
```

Tin hiện trên web chậm 1 đến 2 lần quét so với lúc page đăng.

## 2. Kiến trúc

Ba phần, không có máy chủ riêng nào khác:

```
Cloudflare Pages: radar/index.html (1 file HTML, không build)
   |  đọc bảng bằng key công khai           |  phần Cài đặt: POST tới hàm admin
   v                                         v
Supabase (máy chủ của bạn, gói Free)
   bảng: watch_pages, news_items, seen_posts, prices, sync_runs, page_search_jobs, page_candidates
   Edge Function sync-news   <- pg_cron phút 0 mỗi giờ
   Edge Function page-info   <- pg_cron phút 30 mỗi giờ (tên, người theo dõi, logo của page)
   Edge Function admin       <- web (thêm, ngừng, theo dõi lại, tìm page)
   Storage news-img          (ảnh bài, logo page)
   |  token Apify nằm trong Supabase Secrets, không bao giờ nằm trong web
   v
Apify Store, 2 actor công khai, chạy bằng token của bạn:
   Page actor, build "aifilter"   <- sync-news: lấy bài mới + AI giữ bài đúng chủ đề
   Page Search actor              <- admin: nút "Tìm page"
API công khai MEXC                <- sync-news: giá (không cần key)
```

Vì sao chia như vậy:
- Web chỉ cầm key công khai. RLS chỉ cho đọc bảng tin. Mọi lệnh ghi đi qua Edge Function.
- AI lọc bài nằm trong Page actor. Supabase không gọi OpenAI để lọc, chỉ chuyển lời và lưu kết quả.
- Lịch chạy nằm trong Supabase (pg_cron), không cần Schedule trên Apify.

## 3. Cần chuẩn bị

| Thứ | Gói | Dùng làm gì | Ai làm |
|---|---|---|---|
| Tài khoản Apify | Free ($5 tín dụng mỗi tháng) | chạy 2 actor | người dùng tạo, tự lấy token ở Console > Settings > API & Integrations |
| Tài khoản Supabase | Free | bảng, 3 Edge Function, lịch, ảnh | người dùng tạo project, agent làm phần còn lại |
| Tài khoản Cloudflare | Free | đưa web lên mạng | người dùng tạo và đăng nhập |
| Node.js 18+ trên máy | | chạy `npx supabase`, `npx wrangler` | agent kiểm `node -v` |
| Python 3 trên máy | | thử web trên máy (`python3 -m http.server`) | agent kiểm |
| Key OpenAI | không bắt buộc | chỉ để dịch lý do chọn page sang tiếng Việt | người dùng tự dán nếu muốn |

Chi phí (đo trên run thật ngày 25/12/2026, chi tiết ở mục 5):

| Việc | Tiền |
|---|---|
| 1 lần quét mỗi giờ | $0.01 + $0.0025 mỗi bài AI giữ. Run mẫu: 19 page, giữ 3 bài, $0.0175 |
| 30 ngày quét mỗi giờ | khoảng $7.20 (không có bài nào giữ) đến $12.60 (giữ khoảng 3 bài mỗi giờ) |
| 1 lần bấm "Tìm page" | $0.02 + $0.005 mỗi page trả về: tối đa $0.045, $0.07, $0.12 khi chọn 5, 10, 20 page. Ra 0 page thì $0 |
| Supabase, Cloudflare | $0 ở gói Free |

Gói Free của Apify ($5) hết sau khoảng 12 đến 20 ngày nếu quét mỗi giờ. Quét 2 giờ một lần tốn khoảng $3.60 đến $6.30 mỗi tháng, vẫn có thể vượt $5.
Muốn nằm trong $5 thì quét 3 giờ một lần: 240 lần, khoảng $2.40 đến $4.20 (đổi lịch ở mục 9 bước 8). AI lọc bài hiện miễn phí vì đang beta; sau beta có thể có giá.

## 4. Cấu trúc repo

```
radar/index.html              toàn bộ giao diện (mục 7)
supabase-news/
  schema.sql                  bảng, RLS, mã bí mật, kho ảnh
  seed.sql                    dữ liệu mẫu của bản gốc (không bắt buộc)
  admin.sql                   bảng cho phần Cài đặt, hàm fb_key, news_stats bản cuối
  page_info.sql               cột thông tin page, hàm page_stats, lịch page-info
  page_info_fill_2026-12-24.sql  thông tin 15 page gốc (không bắt buộc)
  cron.sql                    lịch sync-news mỗi giờ
  functions/sync-news/index.ts
  functions/admin/index.ts
  functions/page-info/index.ts
  README.md                   ghi chú vận hành của bản gốc
SPEC_RADAR.md                 file này
```

Supabase CLI tìm hàm ở `supabase/functions/<tên>/index.ts`, còn repo để ở `supabase-news/functions/`. Mục 9 bước 5 có lệnh chép sang.

## 5. Apify: 2 actor công khai


Phần này nói backend Radar dùng 2 actor công khai trên Apify Store thế nào. Người dựng lại chỉ cần tài khoản Apify của mình và 1 token. Không cần tạo actor, Task, Schedule hay Webhook nào trên Apify: lịch chạy nằm ở pg_cron trong Supabase.

Nguồn đã đọc (chỉ đọc):
- `supabase-news/functions/sync-news/index.ts` (chạy mỗi giờ, gọi Page actor)
- `supabase-news/functions/admin/index.ts` (nút "Tìm page", gọi Page Search actor)
- API công khai `GET https://api.apify.com/v2/acts/<id>`, `GET /v2/actor-builds/<buildId>` (đọc không cần token), ngày 26/12/2026 09:07 VN
- 1 run thật của sync-news: `nV9nBCB6cg1Px0IgC` (25/12/2026 18:34 VN)

Token luôn viết là `<APIFY_TOKEN>`. Trong Supabase nó nằm ở Edge Functions > Secrets, tên `APIFY_TOKEN`.

### 5.1 Hai actor

| | Page actor (lấy bài + AI lọc) | Page Search actor (tìm page) |
|---|---|---|
| Tên trên Store | Facebook Posts & Reels Scraper 🔥 No Login: Pages, Profiles | Facebook Page Search Scraper: Active Pages by Keyword & City |
| Slug | `thedoor/facebook-page-scraper` | `thedoor/facebook-page-search-scraper` |
| Trang Store | https://apify.com/thedoor/facebook-page-scraper | https://apify.com/thedoor/facebook-page-search-scraper |
| Id (code dùng id) | `QAhtRJ73BUzzsWfJ5` | `RUq1SkLzhPnB39Pfr` |
| Làm gì | Đọc bài của các page Facebook công khai theo link, không cần đăng nhập. Bản `aifilter` có AI đọc chữ của bài và chỉ trả bài khớp luật trong `prompt`. | Nhận 1 câu mô tả, tìm page Facebook công khai còn đăng bài, xếp hạng và nói vì sao hợp. |
| Ai gọi | `sync-news`, phút 0 mỗi giờ | `admin`, lệnh `search`, khi người dùng bấm "Tìm page" |
| Build Radar dùng | tag `aifilter` = build 1.0.134 (buildId `ZVvmlTkT4k8q1Gvro`, xong 24/12/2026 16:41 UTC). Có trong `taggedBuilds`. | mặc định `latest` = 0.1.4 (buildId `rPyurHRUgufycPyow`, xong 25/12/2026 16:08 UTC). Code không gửi `build`. |
| Công khai | `isPublic: true`, `isListed: true` | `isPublic: true`, `isListed: true` |
| Bộ nhớ mặc định | công thức theo input (mục 5.5). Input của Radar ra 512 MB khi dưới 40 page. | 256 MB |
| Thời gian chạy tối đa mặc định | 3600 giây (`defaultRunOptions.timeoutSecs`) | 3600 giây, nhưng Radar gửi `timeout=600` |

#### Vì sao phải dùng tag `aifilter`

So 2 build qua API công khai `GET /v2/actor-builds/<buildId>`, ngày 26/12:

| | `aifilter` 1.0.134 | `latest` 1.0.139 |
|---|---|---|
| Ô `prompt` (AI lọc bài) | có | không |
| Ô `maxFilteredPostsPerRun` | có | không |
| Ô `pagesToSkip` | có | không |
| Dataset tên `allPosts` | có (khai trong `storages.datasets`) | không |

Gọi `latest` với `prompt` thì actor không lọc (không rõ nó báo lỗi hay bỏ qua ô lạ), mọi bài đọc được thành kết quả và bị tính tiền. Tag do chủ actor giữ, có thể đổi. Chủ actor dự định đưa AI lọc bài lên `latest` sau; khi đó bỏ `?build=aifilter`. Trước khi dựng, đọc `taggedBuilds.aifilter` trong `GET https://api.apify.com/v2/acts/QAhtRJ73BUzzsWfJ5` (không cần token).

#### Giá hiện tại (từ `pricingInfos`, mục cuối)

Page actor, kiểu PAY_PER_EVENT, có hiệu lực từ 15/10/2026:

| Event | Khi nào tính | Giá |
|---|---|---|
| `apify-actor-start` | 1 lần khi run bắt đầu, 1 event mỗi GB bộ nhớ, tối thiểu 1 | $0.01 mỗi event |
| `apify-default-dataset-item` | mỗi dòng trong dataset mặc định (bài actor trả) | gói Free $0.0025, Starter (BRONZE) $0.00199, Scale (SILVER) $0.0017, Business (GOLD) $0.0015 |

- Bài AI bỏ không vào dataset mặc định, nên không tính tiền. Dòng trong `allPosts` không tính tiền.
- Mô tả ô `prompt` trong input schema: "Free during beta". AI lọc bài hiện không tính thêm. Sau beta có thể có giá (không rõ).
- Code của actor còn gọi charge cho `out-of-time-frame-post`, `comment`, `ai-page-search`, nhưng 3 event này không có trong bảng giá hiện tại (không rõ Apify có tính không; theo run mẫu thì không: `chargedEventCounts` chỉ có 2 event trên).

Page Search actor, kiểu PAY_PER_EVENT, từ 25/12/2026:

| Event | Khi nào tính | Giá |
|---|---|---|
| `page-search` | 1 lần mỗi run, chỉ khi run ra ít nhất 1 page | $0.02 |
| `page` | mỗi page trả về | $0.005 |

Cả 2 actor: `platformUsageBillingModel: "DEVELOPER"` (thấy trong run mẫu). Người chạy chỉ trả tiền event, tiền máy do chủ actor trả.

### 5.2 Luồng mỗi giờ (sync-news → Page actor)

Ví dụ thật: 25/12/2026, 19 page đang theo dõi.

```
18:34 VN  pg_cron gọi sync-news (POST, header x-sync-secret, timeout 120 s)
   ▼
B1. sync_runs có dòng status=started? Có: hỏi Apify run đó xong chưa
    (lần đầu chưa có gì, bỏ qua)
   ▼
B2. Lấy giá MEXC (không phải Apify)
   ▼
B3. Không còn run nào READY/RUNNING → POST bật run mới, build aifilter
    Apify trả data.id = nV9nBCB6cg1Px0IgC → ghi sync_runs {apify_run_id, status: started}
   ▼
18:35 VN  run xong sau 63,5 giây: "Done: 3 posts from 3 of 19 links.
          14 Pages had no new posts since your last run. AI read 106 posts and kept 3."
   ▼
18:36 VN  lần gọi sau: B1 thấy SUCCEEDED → đọc dataset mặc định (3 bài giữ)
          + dataset allPosts (106 bài AI đã đọc) → bỏ bài đã có trong seen_posts
          → 57 bài mới, 2 bài giữ → ghi news_items, seen_posts, sync_runs saved
```

Bình thường lần gọi sau là đầu giờ kế tiếp. Vậy tin hiện trên web chậm 1 đến 2 giờ.

#### 5.2a Bật run

```
POST https://api.apify.com/v2/acts/QAhtRJ73BUzzsWfJ5/runs?build=aifilter
Authorization: Bearer <APIFY_TOKEN>
Content-Type: application/json
```

Chỉ có query `build`. Code không gửi `memory`, `timeout`, `waitForFinish`, `maxItems` hay `maxTotalChargeUsd`. Run mẫu cho thấy Apify tự đặt: `memoryMbytes: 512`, `timeoutSecs: 3600`, `maxItems: 1765`, `maxTotalChargeUsd: 4.41447` (`isMaxTotalChargeUsdSetByUser: false`; không rõ Apify tính 2 số này thế nào).

Body:

```json
{
  "pageUrls": ["https://www.facebook.com/<page-1>", "https://www.facebook.com/profile.php?id=<so>", "..."],
  "postsToScrape": 5,
  "postsNewerThan": "2 days",
  "onlyNewPosts": true,
  "prompt": "Keep posts that carry news about Bitcoin (BTC): Bitcoin is a main subject of the post (the headline or a large part of the text) and the post gives information about it, such as news, an event, a listing, an exchange program built around Bitcoin, price or market moves of Bitcoin, ETF or fund flows. Do not keep: Bitcoin is not mentioned or appears only in passing (one item in a list, a hashtag, a ticker strip); trading calls or signals (entry, TP, SL, long/short, kèo, gọi lệnh); invitations to trade, join a group or open an account with no news; generic exchange ads or contests not about Bitcoin; greetings, memes, job posts.",
  "maxFilteredPostsPerRun": 40,
  "includeTopComment": false
}
```

Các ô được điền thế nào:

| Ô | Giá trị | Lấy từ đâu |
|---|---|---|
| `pageUrls` | mọi `watch_pages.page_url` có `active = true` | bảng Supabase. Hàm `admin` giới hạn 40 page đang theo dõi. Không có page nào thì không bật run. Link đã chuẩn hóa dạng `https://www.facebook.com/<tên>`, `.../profile.php?id=<số>`, `.../people/<tên>/<số>`, `.../pages/<tên>/<số>` |
| `postsToScrape` | 5 | hằng `POSTS_PER_PAGE`. Có `prompt` thì đây là số bài AI giữ tối đa mỗi page; actor đọc tối đa 5 lần số này, tức 25 bài mỗi page |
| `postsNewerThan` | `"2 days"` | hằng `NEWER_THAN`, chỉ bài đăng trong 2 ngày |
| `onlyNewPosts` | true | actor nhớ bài đã trả theo cặp (tài khoản Apify, page). Run sau chỉ đọc bài mới |
| `prompt` | `KEEP_PROMPT` ở trên, giữ nguyên chữ | hằng trong sync-news. Actor chỉ đọc chữ của bài và tiêu đề link chia sẻ; bài chỉ có ảnh hoặc video không được giữ. Giới hạn của actor: 300 từ, 2000 ký tự |
| `maxFilteredPostsPerRun` | 40 | hằng `MAX_KEPT`, AI giữ đủ 40 bài cả run thì dừng |
| `includeTopComment` | false | không lấy bình luận |

Không gửi `searchPrompt`, `pagesToSkip`, `fetchAllComments`, `onlyReels`.

Đọc từ câu trả lời: `data.id` (id run). HTTP lỗi hoặc thiếu `data.id` thì ghi `sync_runs {status: failed, error: "Không bật được run: http <mã>"}`.

#### 5.2b Hỏi trạng thái run

```
GET https://api.apify.com/v2/actor-runs/<apify_run_id>
Authorization: Bearer <APIFY_TOKEN>
```

Hỏi cho mọi dòng `sync_runs` có `status = started`, cũ trước. Field đọc:

| Field của run | Dùng làm gì |
|---|---|
| `data.status` | `READY`, `RUNNING`: còn chạy, giờ này không bật run mới. `SUCCEEDED`: đọc kết quả. Giá trị khác hoặc không đọc được: ghi failed |
| `data.defaultDatasetId` | dataset bài AI giữ |
| `data.storageIds.datasets.allPosts` | dataset mọi bài AI đã đọc. Run mẫu: `{"datasets": {"default": "...", "allPosts": "..."}}` |
| `data.usageTotalUsd` | ghi vào `sync_runs.apify_usd` (run mẫu: 0.0175, đúng bằng tiền event) |

#### 5.2c Đọc kết quả

```
GET https://api.apify.com/v2/datasets/<defaultDatasetId>/items?clean=true&limit=2000
GET https://api.apify.com/v2/datasets/<allPostsId>/items?clean=true&limit=5000
Authorization: Bearer <APIFY_TOKEN>
```

Không đọc key-value store nào của Page actor. Không phân trang: 1 lần gọi mỗi dataset (tối đa 40 bài giữ, tối đa 40 × 25 = 1000 bài đã đọc, nên đủ).

Dòng của dataset mặc định (bài AI giữ). Field code đọc:

| Field | Nghĩa | Thành cột Supabase |
|---|---|---|
| `post.id` | id bài | `news_items.post_id`, `seen_posts.post_id` (khóa) |
| `post.url` | link bài | `news_items.post_url` |
| `post.text` | chữ của bài | `news_items.text` (nối thêm tiêu đề link, cắt 4000 ký tự), dùng tính `headline`, `kind`, `seen_posts.has_keyword` |
| `post.thumbnail` | ảnh nhỏ | ảnh dự phòng khi không có `media` |
| `page.id` | id số của page | chỉ để điền tên cho `watch_pages` chưa có tên |
| `page.name` | tên page | `news_items.page_name`, điền `watch_pages.page_name` còn trống |
| `page.url` | link page (link đã gửi vào) | `news_items.page_url`, `seen_posts.page_url` |
| `created.timestamp` | giờ đăng, giây Unix | `posted_at` (đổi sang ISO) |
| `media[]` | ảnh, video. Mỗi phần tử có `__typename` hoặc `type`, `uri`, `thumbnail` | `type = "Photo"` lấy `uri`, loại khác lấy `thumbnail`; tối đa 4 → `news_items.images` |
| `shared_content.links[0].title` | tiêu đề link chia sẻ | nối vào `text` |
| `shared_content.links[0].thumbnail` | ảnh link chia sẻ | ảnh dự phòng |
| `ai_filter.kept` | AI giữ | `keep = kept === true && unfiltered !== true` |
| `ai_filter.unfiltered` | AI hỏng, bài trả về không lọc | bài này `keep = false` (vẫn bị tính tiền vì nằm trong dataset mặc định) |
| `ai_filter.reason` | lý do giữ, tiếng Anh | `news_items.reason` (cắt 200 ký tự) |

Field có nhưng Radar không đọc: `engagement`, `video`, `comments`, `partnership`, `ads`, `preview`, `references`, `metadata`, `post.type`, `post.feedback_id`, `post.id_source`, `post.hashtags`, `created.time`.

Dòng của `allPosts` (mọi bài đã gửi cho AI) gọn hơn: `post {id, type, url, text, thumbnail}`, `page {id, name, url}`, `created {time, timestamp}`, `shared_content {links: [{title, url}]}` hoặc null, `ai_filter {kept, reason, unfiltered?, no_text?, returned}`. Không có `media`.

Cách ghép:

```
dòng allPosts + dòng dataset mặc định, ghép theo post.id
(bản ở dataset mặc định thắng vì có đủ ảnh)
   ▼
bỏ post_id đã có trong seen_posts → "bài mới"
   ▼
mỗi bài mới, nếu keep: tải ảnh đầu (8 s, tối đa 4 MB, jpeg/png/webp/gif)
   lên Supabase Storage news-img/<post_id>.<ext>, vì link ảnh Facebook hết hạn sau vài ngày
   ▼
upsert news_items: post_id, coin "BTC", keep, headline (câu đầu ≤ 90 ký tự, chỉ bài giữ),
   kind (sự kiện | dự án | giá | tin, theo từ khóa, chỉ bài giữ), price_mention null,
   reason, text, page_name, page_url, post_url, posted_at, image, images, checked_at
   ▼
upsert seen_posts: post_id, page_url, posted_at, has_keyword ("BTC" đúng hoa thường hoặc "Bitcoin")
   ▼
sync_runs: status saved, saved_at, posts_read = posts_ai = số bài mới, kept, ai_usd null,
   apify_usd = usageTotalUsd, error = "bản actor này không trả dataset allPosts" nếu thiếu allPosts
```

Ghi chú: code không xét `ai_filter.returned`. Bài AI giữ nhưng actor không trả (quá 5 bài một page hoặc quá 40 bài một run) vẫn có `kept: true` trong `allPosts`, nên Radar vẫn lưu `keep = true` (không rõ đây là ý muốn hay sót).

#### 5.2d Lỗi, quá giờ, thử lại

| Chuyện | Code làm gì |
|---|---|
| Run còn `READY` hoặc `RUNNING` lúc gọi | giữ `started`, giờ này không bật run mới. Giờ sau xem lại |
| Run `FAILED`, `ABORTED`, `TIMED-OUT` (hoặc đang `TIMING-OUT`, `ABORTING`) | `sync_runs` failed, `error: "Apify run <status>"`. Không đọc dataset của run đó, kể cả phần đã có |
| Không đọc được run (mạng, HTTP lỗi) | `status` rỗng → cũng ghi failed, `error: "Apify run không đọc được"`. Bài của run đó mất với Radar |
| Bật run lỗi | ghi dòng failed với mã HTTP. Giờ sau tự bật lại |
| Thiếu `APIFY_TOKEN` | trả 500, không ghi dòng nào vào `sync_runs` |
| Thử lại trong cùng lần gọi | không có. Chỉ có vòng mỗi giờ |
| Giới hạn thời gian của run | không gửi; dùng mặc định 3600 s của actor |

Không rõ: khi run hỏng hoặc bị Radar ghi failed, bộ nhớ `onlyNewPosts` của actor đã ghi qua các bài đó chưa. Nếu đã ghi thì run sau không trả lại chúng.

#### 5.2e Tiền mỗi giờ (người dựng lại trả, gói Free)

```
1 run = $0.01 × số GB bộ nhớ (tối thiểu 1) + $0.0025 × số bài trả trong dataset mặc định
```

Bộ nhớ theo công thức `defaultMemoryMbytes` của build `aifilter`, với input của Radar (`postsToScrape` 5, không bình luận, không transcript):
- 1 đến 39 page: 512 MB → 1 event start = $0.01
- 40 page (trần của `admin`): 2048 MB → 2 event = $0.02

| Trường hợp | Tiền 1 run | Tiền 30 ngày (720 run) |
|---|---|---|
| Run mẫu 25/12: 19 page, giữ 3 bài | $0.0175 (đã thấy: `apify-actor-start: 1`, `apify-default-dataset-item: 3`) | khoảng $12.6 nếu giờ nào cũng như vậy |
| Không bài nào mới | $0.01 | $7.20 |
| Trần: 40 page, giữ đủ 40 bài | $0.02 + $0.10 = $0.12 | trần $86.40, thực tế xa mức này |

AI lọc bài không tính thêm (beta). Số tháng là ước từ 1 run mẫu, chưa đo cả tháng.

### 5.3 Nút "Tìm page" (admin → Page Search actor)

Ví dụ thật 25/12/2026 23:10 VN: gõ mô tả, chọn 10 page → 173 giây → 2 thẻ mới (CafeF, DFF.VN), 0 thẻ trùng.

```
web gửi admin {action: "search", prompt, max}
   ▼
admin kiểm: prompt 5-300 ký tự, max là 5, 10 hoặc 20, có APIFY_TOKEN,
   không có lần tìm nào đang started (409 busy), chưa đủ 5 lần trong 24 giờ (429 limit)
   ▼
dựng pagesToSkip, POST bật run → ghi page_search_jobs {prompt, max_pages, apify_run_id, status: started}
   ▼
web hiện "Đang tìm page. Thường mất 2 đến 3 phút.", gọi admin {action: "list"} sau mỗi 10 giây
   (lỗi thì thử lại sau 15 giây)
   ▼
mỗi lần list: hỏi trạng thái run. Xong thì đọc dataset, lọc page đã biết, dịch lý do, lưu logo
   ▼
page_candidates (status new) → web hiện thẻ "Thêm" / "Bỏ qua"
```

#### 5.3a Bật run

```
POST https://api.apify.com/v2/acts/RUq1SkLzhPnB39Pfr/runs?timeout=600
Authorization: Bearer <APIFY_TOKEN>
Content-Type: application/json
```

Chỉ có query `timeout=600` (Apify dừng run sau 10 phút). Không gửi `build` (chạy `latest`), không gửi `memory` (256 MB mặc định), `waitForFinish`, `maxTotalChargeUsd`.

Body:

```json
{
  "searchPrompt": "Page Facebook tiếng Việt về Bitcoin và tiền điện tử",
  "searchMaxPages": 10,
  "pagesToSkip": ["https://www.facebook.com/<page-dang-theo-doi>", "https://www.facebook.com/<page-da-de-xuat>", "..."]
}
```

| Ô | Giá trị | Lấy từ đâu |
|---|---|---|
| `searchPrompt` | chữ người dùng gõ, đã bỏ khoảng trắng 2 đầu | ô mô tả trên web, 5 đến 300 ký tự |
| `searchMaxPages` | 5, 10 hoặc 20 | nút chọn trên web (`MAX_CHOICES`). mặc định 10 (input schema của actor không ghi min, max) |
| `pagesToSkip` | tối đa 200 link (`MAX_SKIP`), mỗi page 1 link | trước: mọi dòng `watch_pages` (cả đã ngừng), theo `added_at`; sau: `page_candidates` mới nhất trước (tối đa 1000 dòng, mọi trạng thái: chờ, đã thêm, đã bỏ qua). Bỏ trùng theo khóa page (id số, hoặc tên trong link viết thường). Danh sách rỗng thì không gửi ô này |

Không gửi `onlyNewPages` (mặc định false). Radar tự nhớ bằng `pagesToSkip`, nên kết quả không phụ thuộc tài khoản hay cách viết câu.

Đọc từ câu trả lời: `data.id`. HTTP lỗi hoặc thiếu id thì trả web 502 `"Apify không bật được lần tìm (http <mã>)."`, không ghi job.

#### 5.3b Hỏi trạng thái và đọc kết quả

```
GET https://api.apify.com/v2/actor-runs/<apify_run_id>
GET https://api.apify.com/v2/datasets/<defaultDatasetId>/items?clean=1&limit=100
Authorization: Bearer <APIFY_TOKEN>
```

Chạy trong `collectSearches()` ở mọi lệnh (qua `state()`, mọi lệnh thành công đều trả `state()`) và thêm một lần trước khi bật lần tìm mới, cho mọi job `status = started`. Không đọc key-value store. Actor có ghi 2 record `FOUND_PAGES` (bảng) và `PAGE_LINKS` (chỉ link) theo README của actor, nhưng Radar không dùng.

Dòng dataset (1 dòng 1 page, tốt nhất trước):

| Field | Nghĩa | Thành cột `page_candidates` |
|---|---|---|
| `pageUrl` (hoặc `page_url`) | link page | `page_url` sau khi chuẩn hóa. Không chuẩn hóa được thì bỏ dòng |
| `pageName` (hoặc `page_name`) | tên page | `page_name`, cắt 120 ký tự |
| `category` | loại page trên Facebook, có thể nhiều loại nối bằng " · " | `category` (cắt 80) và `category_vi` (dịch bằng bảng từ có sẵn trong code, không dùng AI) |
| `followers` | số người theo dõi | `followers`, số nguyên ≥ 0, không thì null |
| `latestPostAt` (hoặc `latest_post_at`) | giờ bài mới nhất, ISO UTC | `latest_post_at` |
| `whyItFits` (hoặc `why_it_fits`) | 1 câu tiếng Anh vì sao hợp | `why_it_fits` (cắt 300) và `why_vi` (dịch, xem dưới) |
| `rank` | thứ hạng, 1 là hợp nhất | `rank`, thiếu thì lấy thứ tự dòng |

Field có nhưng Radar không đọc: `pageId`, `place`, `searchPrompt`, `foundAt`.

Cột khác của `page_candidates`: `job_id`, `logo_url` (ảnh `graph.facebook.com/<tên>/picture` lưu vào Storage `news-img/logo/`, không qua Apify), `status = "new"`.

Lọc trước khi lưu: bỏ page đã có trong `watch_pages` (cả đã ngừng) và page đã có thẻ ở lần tìm khác. Lý do dịch sang tiếng Việt bằng 1 lần gọi OpenAI (`OPENAI_MODEL`, mặc định `gpt-6-luna`, giá trong code $0.10 / $0.50 mỗi 1M token vào / ra) nếu có secret `OPENAI_API_KEY`; không có thì để trống, web hiện tiếng Anh.

Cập nhật `page_search_jobs`: `status done`, `done_at`, `found` (số dòng hợp lệ), `new_found` (số thẻ mới), `apify_usd = data.usageTotalUsd`, `ai_usd`.

#### 5.3c Lỗi, quá giờ, thử lại

| Chuyện | Code làm gì |
|---|---|
| Run còn `READY` hoặc `RUNNING` | chờ lần `list` sau. Quá 15 phút (`SEARCH_TIMEOUT_MIN`) kể từ `started_at` thì job failed `"Chạy quá 15 phút"`. Không gọi abort trên Apify (run tự dừng ở 600 s) |
| Không đọc được trạng thái | bỏ qua, lần sau đọc lại. Không có mốc 15 phút ở nhánh này |
| `SUCCEEDED` nhưng chưa đọc được dataset | lần sau đọc lại; quá 15 phút thì failed `"Không đọc được kết quả tìm page"` |
| Không thành công và dataset rỗng | failed `"Apify run <status>"`, vẫn ghi `apify_usd` |
| Không thành công nhưng có dòng | vẫn dùng các dòng đó như run xong |
| Actor trả 0 page | job done, 0 thẻ, không mất tiền tìm |
| Thiếu `APIFY_TOKEN` | lệnh `search` trả 409 `no_apify`; `collectSearches` dừng |

#### 5.3d Thời gian và tiền mỗi lần tìm

- README của actor: 80 đến 129 giây mỗi lần (4 lần test ngày 26/11/2026), nên tính 1,5 đến 3 phút. Lần bấm thật 25/12: 173 giây.
- Tiền = $0.02 (chỉ khi ra ít nhất 1 page) + $0.005 × số page trả về:

| Chọn | Tối đa |
|---|---|
| 5 page | $0.045 |
| 10 page | $0.07 |
| 20 page | $0.12 |
| 0 page, hoặc run hỏng | $0 |

- Lần tìm thật 25/12 23:07 VN (tài khoản không phải chủ actor): ra 1 page, tốn $0.025.
- Trần trong code: 5 lần mỗi 24 giờ → tối đa $0.60 mỗi ngày. Comment trong code ghi "dưới 0,1 USD mỗi lần tìm, tối đa khoảng 0,5 USD mỗi ngày"; với 20 page con số đúng là $0.12 và $0.60.
- Dịch lý do bằng OpenAI: không rõ số thật, theo giá trong code là dưới $0.001 mỗi lần.
- Page Search actor không trả page nằm trong `pagesToSkip`, nên không tính tiền chúng. Page mà actor đã trả nhưng admin lọc bỏ (page đã biết nhưng nằm ngoài 200 link `pagesToSkip` gửi đi, `MAX_SKIP`) vẫn bị tính $0.005.

### 5.4 Người dựng lại cần gì

1. Tài khoản Apify của mình. Token ở Apify Console > Settings > API & Integrations. Dán vào Supabase Edge Functions > Secrets tên `APIFY_TOKEN`. Không bao giờ để token trong web.
2. Không cần tài khoản Facebook, cookie hay proxy: cả 2 actor đọc dữ liệu công khai, proxy do actor lo.
3. Không cần OpenAI key cho phần Apify: AI lọc bài chạy trong Page actor, chủ actor trả. `OPENAI_API_KEY` chỉ để dịch lý do chọn page.
4. Gọi Page actor luôn kèm `?build=aifilter`. Kiểm `taggedBuilds.aifilter` còn tồn tại trước khi dựng. Run không có `storageIds.datasets.allPosts` là dấu hiệu sai build.
5. Bộ nhớ `onlyNewPosts` gắn với tài khoản Apify của người dựng. Run đầu tiên trả bài 2 ngày gần nhất. Không chạy `onlyNewPosts` trên cùng page bằng cùng token ở chỗ khác, nếu không Radar mất các bài đó.
6. Gói Free của Apify: $5 mỗi tháng (theo README của cả 2 actor). Chạy mỗi giờ tốn $7.20 đến khoảng $12.6 mỗi tháng (mục 5.2e), nên gói Free hết tiền sau khoảng 12 đến 20 ngày. Muốn thử miễn phí lâu hơn thì giãn lịch pg_cron (gợi ý, code hiện tại chạy mỗi giờ). Giới hạn khác của gói Free (bộ nhớ, số run cùng lúc, thời gian giữ dataset): không rõ, xem https://apify.com/pricing.
7. Đặt trần tiền: code không gửi `maxTotalChargeUsd`. Trần chi phí nằm trong code: 40 page, `maxFilteredPostsPerRun` 40, 5 lần tìm mỗi 24 giờ, tối đa 20 page mỗi lần.

Gọi thử bằng tay (thay `<APIFY_TOKEN>`, tốn tiền thật):

```bash
# bật 1 run Page actor như sync-news
curl -s -X POST "https://api.apify.com/v2/acts/QAhtRJ73BUzzsWfJ5/runs?build=aifilter" \
  -H "Authorization: Bearer <APIFY_TOKEN>" -H "Content-Type: application/json" \
  -d '{"pageUrls":["https://www.facebook.com/<page>"],"postsToScrape":5,"postsNewerThan":"2 days","onlyNewPosts":true,"prompt":"<KEEP_PROMPT>","maxFilteredPostsPerRun":40,"includeTopComment":false}'

# hỏi trạng thái, rồi đọc 2 dataset
curl -s "https://api.apify.com/v2/actor-runs/<runId>" -H "Authorization: Bearer <APIFY_TOKEN>"
curl -s "https://api.apify.com/v2/datasets/<defaultDatasetId>/items?clean=true&limit=2000" -H "Authorization: Bearer <APIFY_TOKEN>"
curl -s "https://api.apify.com/v2/datasets/<allPostsId>/items?clean=true&limit=5000" -H "Authorization: Bearer <APIFY_TOKEN>"

# bật 1 lần tìm page như admin
curl -s -X POST "https://api.apify.com/v2/acts/RUq1SkLzhPnB39Pfr/runs?timeout=600" \
  -H "Authorization: Bearer <APIFY_TOKEN>" -H "Content-Type: application/json" \
  -d '{"searchPrompt":"page tin crypto tiếng Việt","searchMaxPages":5}'
```

### 5.5 Chỗ chưa rõ

- Tag `aifilter` có thể bị chủ actor dời sang build khác. Muốn khóa đúng bản đã đo thì gọi theo số build (`?build=1.0.134`); không rõ Apify giữ build cũ bao lâu.
- AI lọc bài "Free during beta": chưa có ngày kết thúc beta hay giá sau beta.
- Công thức bộ nhớ ở mục 5.2e khớp run mẫu (512 MB, 19 page). Trường hợp 40 page (2048 MB) là tính ra, chưa thấy run thật.
- Đã kiểm 25/12/2026: tài khoản Apify không phải chủ actor chạy được cả build `aifilter` của Page actor (run `nV9nBCB6cg1Px0IgC`) và Page Search actor.

## 6. Supabase: bảng, hàm, lịch


Phần này tả toàn bộ backend trên Supabase: bảng, quyền, hàm SQL, Vault, Storage, 3 Edge Function, lịch pg_cron. Đủ để một agent dựng lại backend giống hệt trên project Supabase của chính họ, không cần code gốc.

Nguồn: thư mục `supabase-news/` (schema.sql, admin.sql, page_info.sql, page_info_fill_2026-12-24.sql, seed.sql, cron.sql, functions/sync-news, functions/admin, functions/page-info). Khi README và code khác nhau, file này theo code. Chỗ code không nói rõ ghi "(không rõ trong code)".

Ký hiệu thay chỗ: `<PROJECT_REF>` (ref project Supabase của bạn), `<APIFY_TOKEN>`, `<OPENAI_API_KEY>`, `<WEB_DOMAIN>` (tên miền web Cloudflare của bạn).

---

### 6.0 Toàn cảnh, theo thứ tự chạy

```
Phút 0 mỗi giờ (UTC, cũng là phút 0 giờ VN)
pg_cron gọi Edge Function sync-news, header x-sync-secret lấy từ Vault
        |
sync-news bước 1: cất kết quả run Apify giờ trước
  đọc dataset mặc định (bài AI giữ) + dataset allPosts (mọi bài AI đã đọc)
  bỏ bài đã có trong seen_posts
  ghi news_items (giữ và bỏ), seen_posts, lưu ảnh bài giữ vào Storage news-img
        |
sync-news bước 2: lấy giá BTCUSDT, MXUSDT từ API công khai MEXC → prices
        |
sync-news bước 3: bật run mới của Page actor (build "aifilter")
  input: link mọi page active trong watch_pages + luật giữ tin BTC (KEEP_PROMPT)
  ghi sync_runs (status started)
        |
Phút 30 mỗi giờ: pg_cron gọi page-info
  tối đa 5 page quá 24 giờ chưa cập nhật: tên, thành phố, người theo dõi, giới thiệu, logo
        |
Web (Cloudflare) đọc news_items, prices, watch_pages, rpc news_stats, rpc page_stats
bằng key công khai. Phần Cài đặt của web gọi Edge Function admin.
```

Ví dụ một vòng: 18:00 sync-news bật run R1 với 19 page. R1 chạy khoảng 1 phút, AI đọc 106 bài, giữ 3. 19:00 sync-news thấy R1 SUCCEEDED, ghi các bài chưa có trong seen_posts vào seen_posts và news_items (run thật 25/12: 57 trên 106 bài, 2 bài keep = true), lưu ảnh bài giữ, rồi bật R2. Web hiện 3 tin mới ngay sau 19:00. Vì vậy tin hiện chậm 1 đến 2 lần quét.

---

### 6.1 Cần có trước

| Thứ | Ghi chú |
|---|---|
| Project Supabase | Bản gốc chạy trên gói Free. |
| Extension `pg_cron` | `schema.sql:5` tạo bằng `create extension if not exists pg_cron`. |
| Extension `pg_net` | `schema.sql:6`. Cần cho `net.http_post` trong lịch. |
| Vault (`supabase_vault`) | Có sẵn trên Supabase. Code dùng `vault.create_secret`, `vault.secrets`, `vault.decrypted_secrets`. File SQL không tạo extension này. |
| `pgcrypto` trong schema `extensions` | Có sẵn trên Supabase. Code gọi `extensions.gen_random_bytes`. File SQL không tạo. |
| Data API bật cho schema `public` | Web đọc qua `/rest/v1/...`. Mặc định của Supabase. |
| Secret Edge Function `APIFY_TOKEN` | Bắt buộc cho sync-news và lệnh `search` của admin. |
| Secret `OPENAI_API_KEY` | Không bắt buộc. Chỉ admin dùng để dịch lý do chọn page sang tiếng Việt. Project gốc ngày 26/12/2026 chưa đặt key này (`ready.openai = false`). |
| Secret `OPENAI_MODEL` | Không bắt buộc. Mặc định `gpt-6-luna` (`admin/index.ts:178`). |

Biến môi trường Supabase tự cấp cho mọi Edge Function, code đọc: `SUPABASE_URL`, và key máy chủ `SUPABASE_SERVICE_ROLE_KEY` (project cũ) hoặc `SUPABASE_SECRET_KEYS` (project mới). Cách đọc key máy chủ ở mục 6.8.1.

---

### 6.2 Thứ tự chạy trên project mới

Chạy từng file trong SQL Editor, đúng thứ tự:

| Bước | Việc | Bắt buộc | Lý do thứ tự |
|---|---|---|---|
| 1 | `schema.sql` | có | tạo 5 bảng đầu, RLS, `news_stats`, `sync_secret`, `check_sync_secret`, bucket `news-img` |
| 2 | `seed.sql` | không | 19 page, 148 bài đã đọc, 7 tin, 2 giá, 1 dòng sync_runs của bản gốc. Ảnh 7 tin trỏ về web gốc (mục 6.11). Muốn chủ đề khác thì bỏ bước này. Nếu chạy thì phải chạy trước admin.sql, vì admin.sql điền `category_vi`, `why_vi` cho đúng 19 page này. |
| 3 | `admin.sql` | có | thêm cột cho watch_pages, `fb_key`, `page_removed`, thay policy news_items, viết lại `news_stats`, bảng page_search_jobs và page_candidates, `admin_code`, `check_admin_code`. Dòng 110-128 là `update` cho 19 page gốc, không có page đó thì không đổi gì. |
| 4 | Deploy 3 Edge Function (mục 6.8), tắt Verify JWT cả 3, đặt secret `APIFY_TOKEN` (và `OPENAI_API_KEY` nếu muốn) | có | page_info.sql và cron.sql đặt lịch gọi hàm, hàm phải có trước |
| 5 | `page_info.sql` | có | cần `fb_key` của admin.sql. Thêm cột thông tin page, hàm `page_stats`, lịch `page-info-hourly`. Sửa URL project ở dòng 42 trước khi chạy. |
| 6 | `page_info_fill_2026-12-24.sql` | không | thông tin 15 page gốc đọc từ máy Mac ngày 24/12/2026 lúc Facebook chặn máy chủ Supabase. Chỉ có ích khi dùng đúng các page đó. |
| 7 | `cron.sql` | có | lịch `sync-news-hourly`. Sửa URL project ở dòng 10 trước khi chạy. |

Chạy lại: admin.sql và page_info.sql an toàn khi chạy lại (`if not exists`, `drop policy if exists`, `create or replace`, page_info.sql tự `unschedule` trước khi `schedule`). Chạy lại schema.sql thì phải chạy lại admin.sql ngay sau đó: schema.sql đặt lại policy tin về `using (keep)` và `news_stats` bản cũ, nên tin của page đã ngừng hiện lại. cron.sql không tự `unschedule`; muốn đặt lại thì chạy `select cron.unschedule('sync-news-hourly');` trước.

Nếu bỏ seed.sql thì watch_pages rỗng, sync-news không bật run nào cho tới khi thêm page qua phần Cài đặt (lệnh `add`) hoặc `insert` tay.

---

### 6.3 Bảng

Không có view nào trong các file SQL. Mọi bảng nằm trong schema `public`.

#### 6.3.1 `watch_pages`: page đang theo dõi (và đã ngừng)

Tạo ở `schema.sql:9-17`, thêm cột ở `admin.sql:6-9` và `page_info.sql:4-10`.

| Cột | Kiểu | Mặc định, ràng buộc | Ý nghĩa |
|---|---|---|---|
| `page_url` | text | primary key | link page đã chuẩn hóa, ví dụ `https://www.facebook.com/blogtienao` |
| `page_name` | text | | tên page. Page thêm bằng link có `null`, sync-news hoặc page-info điền sau |
| `category` | text | | loại page tiếng Anh từ Facebook, có thể nhiều loại nối bằng ` · ` |
| `followers` | integer | | số người theo dõi |
| `why_it_fits` | text | | lý do AI chọn page, tiếng Anh |
| `active` | boolean | not null, default `true` | `false` = đã ngừng theo dõi (không xóa dòng) |
| `added_at` | timestamptz | not null, default `now()` | |
| `category_vi` | text | | loại page tiếng Việt |
| `why_vi` | text | | lý do tiếng Việt |
| `source` | text | not null, default `'ai'` | `'ai'` (từ thẻ đề xuất) hoặc `'manual'` (thêm bằng link) |
| `removed_at` | timestamptz | | lúc ngừng theo dõi |
| `fb_id` | text | | id số của page |
| `logo_url` | text | | link public của logo trong Storage, có `?v=<mốc ms>` |
| `intro` | text | | giới thiệu page, tối đa 400 ký tự |
| `city` | text | | thành phố |
| `talking_about` | integer | | số "người đang nói về điều này" |
| `info_at` | timestamptz | | lần cuối page-info đọc page |
| `info_error` | text | | lỗi lần đọc cuối, `null` nếu ổn |

Không có index phụ.

#### 6.3.2 `seen_posts`: mọi bài đã đọc

`schema.sql:20-26`. Dùng để không ghi lại bài cũ và để đếm số bài đọc.

| Cột | Kiểu | Mặc định | Ý nghĩa |
|---|---|---|---|
| `post_id` | text | primary key | id bài Facebook |
| `page_url` | text | | link page lấy từ bài (dạng actor trả, không chuẩn hóa) |
| `posted_at` | timestamptz | | giờ đăng |
| `has_keyword` | boolean | not null, default `false` | bài có chữ `BTC` hoặc `Bitcoin` (mục 6.8.2, hàm `hasKeyword`). Chỉ để thống kê |
| `seen_at` | timestamptz | not null, default `now()` | |

#### 6.3.3 `news_items`: bài AI đã đọc, `keep = true` là tin hiện trên web

`schema.sql:29-46`. Bảng chứa mọi bài mới mà actor đọc, giữ hay bỏ.

| Cột | Kiểu | Mặc định | Ý nghĩa |
|---|---|---|---|
| `post_id` | text | primary key | |
| `coin` | text | not null, default `'BTC'` | code luôn ghi `'BTC'` |
| `keep` | boolean | not null, default `false` | AI giữ bài này |
| `headline` | text | | tiêu đề cắt từ chữ bài, chỉ có khi `keep` |
| `kind` | text | | `sự kiện`, `dự án`, `giá` hoặc `tin`, chỉ có khi `keep` |
| `price_mention` | text | | code luôn ghi `null` |
| `reason` | text | | lý do giữ hoặc bỏ của AI, tối đa 200 ký tự |
| `text` | text | | chữ bài + tiêu đề link chia sẻ, tối đa 4000 ký tự |
| `page_name` | text | | |
| `page_url` | text | | |
| `post_url` | text | | |
| `posted_at` | timestamptz | | |
| `image` | text | | link public trong Storage nếu đã lưu được, nếu không thì link ảnh Facebook gốc hoặc `null` |
| `images` | jsonb | not null, default `'[]'` | tối đa 4 link ảnh Facebook gốc |
| `checked_at` | timestamptz | not null, default `now()` | |

Index: `news_items_keep_posted` trên `(keep, posted_at desc)`.

#### 6.3.4 `prices`: giá mới nhất

`schema.sql:49-55`.

| Cột | Kiểu | Mặc định | Ý nghĩa |
|---|---|---|---|
| `symbol` | text | primary key | `BTCUSDT`, `MXUSDT` |
| `last_price` | numeric | | |
| `change_pct` | numeric | | phần trăm 24 giờ, `2.42` nghĩa là 2,42% |
| `quote_volume` | numeric | | khối lượng 24 giờ tính bằng USDT |
| `at` | timestamptz | not null, default `now()` | |

#### 6.3.5 `sync_runs`: mỗi lần chạy Page actor

`schema.sql:58-70`.

| Cột | Kiểu | Mặc định | Ý nghĩa |
|---|---|---|---|
| `id` | bigint | `generated always as identity`, primary key | |
| `apify_run_id` | text | | id run Apify. `null` khi bật run hỏng |
| `status` | text | not null, default `'started'` | `started` → `saved` hoặc `failed` |
| `started_at` | timestamptz | not null, default `now()` | |
| `saved_at` | timestamptz | | lúc cất xong (hoặc lúc báo hỏng) |
| `posts_read` | integer | | số bài mới (chưa có trong seen_posts) |
| `posts_ai` | integer | | code ghi bằng `posts_read` |
| `kept` | integer | | số bài giữ |
| `ai_usd` | numeric | | code luôn ghi `null` (tiền AI nằm trong tiền Apify) |
| `apify_usd` | numeric | | `usageTotalUsd` của run |
| `error` | text | | lý do hỏng, hoặc cảnh báo `bản actor này không trả dataset allPosts` |

#### 6.3.6 `page_search_jobs`: mỗi lần bấm "Tìm page"

`admin.sql:52-65`. Mỗi lần bấm "Tìm page" là một lần chạy actor Facebook Page Search Scraper.

| Cột | Kiểu | Mặc định | Ý nghĩa |
|---|---|---|---|
| `id` | bigint | identity, primary key | |
| `prompt` | text | not null | mô tả page cần tìm, 5 đến 300 ký tự |
| `max_pages` | integer | not null | 5, 10 hoặc 20 |
| `apify_run_id` | text | | |
| `status` | text | not null, default `'started'` | `started` → `done` hoặc `failed` |
| `started_at` | timestamptz | not null, default `now()` | dùng để đếm 5 lần mỗi 24 giờ |
| `done_at` | timestamptz | | |
| `found` | integer | | số dòng hợp lệ actor trả |
| `new_found` | integer | | số page mới sau khi bỏ page đã biết |
| `apify_usd` | numeric | | |
| `ai_usd` | numeric | | tiền dịch OpenAI, 6 chữ số thập phân |
| `error` | text | | |

#### 6.3.7 `page_candidates`: page AI đề xuất, chờ bấm Thêm hoặc Bỏ qua

`admin.sql:68-83`.

| Cột | Kiểu | Mặc định, ràng buộc | Ý nghĩa |
|---|---|---|---|
| `job_id` | bigint | not null, foreign key `page_search_jobs(id) on delete cascade` | |
| `page_url` | text | not null | link đã chuẩn hóa |
| `page_name` | text | | tối đa 120 ký tự |
| `category` | text | | tối đa 80 ký tự |
| `category_vi` | text | | dịch bằng bảng `CATEGORY_VI` (mục 6.8.3) |
| `followers` | integer | | |
| `latest_post_at` | timestamptz | | |
| `why_it_fits` | text | | tối đa 300 ký tự |
| `why_vi` | text | | tối đa 160 ký tự, `null` nếu không dịch |
| `rank` | integer | | thứ hạng actor trả, không có thì số thứ tự từ 1 |
| `status` | text | not null, default `'new'` | `new`, `added`, `dismissed`, `duplicate` |
| `logo_url` | text | | logo lưu ngay khi tạo thẻ |

Primary key: `(job_id, page_url)`.

---

### 6.4 RLS và quyền

Mọi bảng bật RLS. Không bảng nào có policy insert, update hoặc delete, nên chỉ key máy chủ (`service_role`, bỏ qua RLS) ghi được. 3 Edge Function đều dùng key máy chủ.

| Bảng | RLS | Grant | Policy | Web (anon) thấy gì |
|---|---|---|---|---|
| `watch_pages` | bật | `select` cho anon, authenticated; `all` cho service_role | `"web reads active pages"`: select, anon + authenticated, `using (active)` | chỉ page đang theo dõi |
| `news_items` | bật | `select` cho anon, authenticated; `all` cho service_role | `"web reads kept news"`: select, anon + authenticated, `using (keep and not public.page_removed(page_url))` (bản của admin.sql thay bản `using (keep)` của schema.sql) | chỉ tin giữ, trừ tin của page đã ngừng |
| `prices` | bật | `select` cho anon, authenticated; `all` cho service_role | `"web reads prices"`: select, `using (true)` | tất cả |
| `seen_posts` | bật | `all` cho service_role | không có | không thấy |
| `sync_runs` | bật | `all` cho service_role | không có | không thấy |
| `page_search_jobs` | bật | `revoke all` từ anon, authenticated; `all` cho service_role | không có | không thấy |
| `page_candidates` | bật | như trên | không có | không thấy |

Thêm: `grant usage, select on all sequences in schema public to service_role` (`admin.sql:89`).

Storage bucket `news-img` là public nên ai cũng đọc được ảnh qua link public. Code không tạo policy nào cho `storage.objects`; chỉ key máy chủ tải ảnh lên.

---

### 6.5 Hàm SQL

Mọi hàm `security definer` đều `set search_path = ''` và viết tên bảng đầy đủ `public.<bảng>`.

| Hàm | Trả về | Loại | Ai được gọi | Dùng ở đâu |
|---|---|---|---|---|
| `news_stats()` | json | sql, stable, security definer | anon, authenticated, service_role (revoke từ public) | web: `POST /rest/v1/rpc/news_stats` |
| `page_stats()` | table | sql, stable, security definer | anon, authenticated, service_role (revoke từ public) | web: `POST /rest/v1/rpc/page_stats` |
| `fb_key(u text)` | text | sql, immutable | mặc định của Postgres (không revoke) | trong `page_removed`, `page_stats` |
| `page_removed(u text)` | boolean | sql, stable, security definer | anon, authenticated, service_role (revoke từ public) | trong policy của news_items và trong `news_stats` |
| `check_sync_secret(s text)` | boolean | sql, stable, security definer | chỉ service_role (revoke từ public, anon, authenticated) | sync-news, page-info |
| `check_admin_code(s text)` | boolean | sql, stable, security definer | chỉ service_role | hiện không hàm nào gọi (bản demo bỏ mã quản trị) |

#### 6.5.1 `news_stats()` (bản cuối ở `admin.sql:39-49`)

Trả một object:

```json
{
  "pages": 22,                 // count watch_pages where active
  "posts_read_7d": 640,        // count seen_posts where posted_at > now() - 7 days
  "kept_7d": 18,               // count news_items where keep and posted_at > now() - 7 days and not page_removed(page_url)
  "last_sync": "2026-12-26T03:00:41Z"  // max(saved_at) from sync_runs where status = 'saved'
}
```

(Số trong ví dụ chỉ để minh họa hình dạng.)

#### 6.5.2 `fb_key(u text)`: một khóa cho mỗi page dù link viết kiểu nào (`admin.sql:13-23`)

Thứ tự luật:
1. Link có `facebook.com/profile.php` và có `?id=` hoặc `&id=` với từ 5 chữ số trở lên → trả chuỗi số đó.
2. Link dạng `facebook.com/people/<tên>/<số 5+ chữ số>` hoặc `facebook.com/pages/<tên>/<số>` → trả số đó.
3. Còn lại: bỏ `http(s)://` và tên miền con (`www.`, `m.`...) cùng `facebook.com/` ở đầu, cắt ở `#`, rồi ở `?`, rồi lấy đoạn trước dấu `/` đầu tiên, viết thường.

Ví dụ: `https://m.facebook.com/BlogTienAo/posts/1` → `blogtienao`; `https://www.facebook.com/profile.php?id=61567588585245` → `61567588585245`.

SQL gốc:

```sql
select case
  when u ~* 'facebook\.com/profile\.php' and u ~* '[?&]id=\d{5,}'
    then (regexp_match(u, '[?&]id=(\d{5,})', 'i'))[1]
  when u ~* 'facebook\.com/(people|pages)/[^/?#]+/\d{5,}'
    then (regexp_match(u, 'facebook\.com/(?:people|pages)/[^/?#]+/(\d{5,})', 'i'))[1]
  else lower(split_part(split_part(split_part(
    regexp_replace(coalesce(u, ''), '^(https?://)?([a-z]+\.)?facebook\.com/', '', 'i'), '#', 1), '?', 1), '/', 1))
end
```

#### 6.5.3 `page_removed(u text)` (`admin.sql:26-30`)

`true` khi có ít nhất 1 dòng watch_pages `active = false` cùng `fb_key` với `u`, và không có dòng nào `active = true` cùng khóa. Tác dụng: ngừng theo dõi thì tin cũ của page bị ẩn khỏi web; theo dõi lại thì tin hiện lại. Tin của page không có trong watch_pages vẫn hiện.

#### 6.5.4 `page_stats()` (`page_info.sql:15-36`)

Trả mỗi page active một dòng:

| Cột | Kiểu | Cách tính |
|---|---|---|
| `page_url` | text | link page trong watch_pages |
| `posts_7d` | integer | số dòng seen_posts cùng `fb_key`, `posted_at` trong 7 ngày |
| `posts_per_day` | numeric | `round(posts_7d / greatest(1, least(7, số ngày từ bài cũ nhất trong mẫu tới giờ)), 1)`; `0` nếu không có bài |
| `last_post_at` | timestamptz | bài mới nhất trong 7 ngày |
| `btc_7d` | integer | số news_items `keep = true` cùng `fb_key`, `posted_at` trong 7 ngày |

Lý do chia cho số ngày từ bài cũ nhất: mỗi lần chỉ đọc vài bài mỗi page, nên page đăng nhiều vẫn ra đúng nhịp đăng.

Lưu ý: `btc_7d` đếm cả tin của page đang theo dõi, không áp `page_removed` (page đang active nên không cần).

#### 6.5.5 `check_sync_secret(s text)` (`schema.sql:111-114`)

`exists (select 1 from vault.decrypted_secrets where name = 'sync_secret' and decrypted_secret = s)`.

#### 6.5.6 `check_admin_code(s text)` (`admin.sql:101-105`)

`coalesce(length(s), 0) >= 8` và `s` trùng `admin_code` trong Vault. Muốn khóa phần Cài đặt sau này thì gọi hàm này trong admin.

---

### 6.6 Vault

| Tên | Tạo ở | Giá trị | Ai đọc |
|---|---|---|---|
| `sync_secret` | `schema.sql:104-109` | `encode(extensions.gen_random_bytes(24), 'hex')`, 48 ký tự hex, Supabase tự sinh | pg_cron (gắn vào header `x-sync-secret`), `check_sync_secret` |
| `admin_code` | `admin.sql:94-99` | `encode(extensions.gen_random_bytes(12), 'hex')`, 24 ký tự hex | `check_admin_code` (hiện không dùng) |

Cách tạo: khối `do $$ ... $$` chỉ gọi `vault.create_secret(<giá trị>, '<tên>', '<mô tả>')` khi chưa có dòng cùng tên trong `vault.secrets`. Mô tả gốc: `Header x-sync-secret của sync-news` và `Mã quản trị cho phần Cài đặt của Radar`. Không ai phải gõ hay chép giá trị. Đổi mã: sửa trong Integrations > Vault.

---

### 6.7 Storage

| Mục | Giá trị |
|---|---|
| Bucket | `news-img` (id và name), `public = true`, tạo ở `schema.sql:119-121` bằng `insert into storage.buckets ... on conflict (id) do nothing` |
| Giới hạn cỡ file, kiểu file của bucket | không đặt |
| Ảnh tin | đường dẫn ở gốc bucket: `<post_id>.<đuôi>`, đuôi lấy từ content-type (`jpeg`, `png`, `webp`, `gif`). Ví dụ `1224990050470498.jpeg`. Ghi bởi sync-news, `upsert: true` |
| Logo page | `logo/<tên trong link viết thường>.png` nếu ảnh là png, còn lại `.jpg` (kể cả webp, avif: đuôi `.jpg` nhưng content-type giữ đúng). Ghi bởi page-info và admin, `upsert: true`, `cacheControl: "86400"` |
| Link lưu vào bảng | `getPublicUrl(path)`, dạng `https://<PROJECT_REF>.supabase.co/storage/v1/object/public/news-img/<path>`. Logo thêm `?v=<mốc ms>` để trình duyệt tải bản mới |
| Dọn ảnh cũ | không có (không rõ trong code) |

---

### 6.8 Edge Functions

#### 6.8.1 Chung cho cả 3 hàm

- Runtime Deno, `import { createClient } from "npm:@supabase/supabase-js@2"`, tạo client `createClient(SUPABASE_URL, serverKey(), { auth: { persistSession: false } })`.
- Verify JWT: tắt cho cả 3 (README dòng 49, 52, 54). Lý do: pg_cron gọi không có header Authorization, và web gọi admin không gửi key. Deploy bằng dashboard (Edge Functions, bỏ chọn Verify JWT) hoặc CLI `supabase functions deploy <tên> --no-verify-jwt`.
- `serverKey()`: nếu có `SUPABASE_SERVICE_ROLE_KEY` thì dùng. Nếu không, đọc `SUPABASE_SECRET_KEYS`: parse JSON; là chuỗi thì dùng; là object thì lấy `.default`, không có thì giá trị đầu tiên. Parse lỗi mà chuỗi bắt đầu bằng `sb_secret_` thì dùng nguyên chuỗi. Không có gì thì ném lỗi `Không thấy key máy chủ của Supabase` (hàm chết với 500 mặc định của Deno, không có JSON).
- Hàm `cut(s, n)`: dài hơn `n` thì lấy `n - 1` ký tự đầu, thêm `…` (sync-news còn `trimEnd()` trước khi thêm `…`).

#### 6.8.2 `sync-news`

Mục đích: mỗi giờ cất kết quả run Apify trước, cập nhật giá, bật run mới. Hàm không gọi AI nào; AI lọc bài nằm trong Page actor.

Kích hoạt: pg_cron `sync-news-hourly`, `0 * * * *`, POST body `{}`, header `x-sync-secret`. Ai gọi không có mã đúng thì bị 403.

Secrets: `APIFY_TOKEN`.

Hằng số (`sync-news/index.ts`):

| Tên | Giá trị | Dòng |
|---|---|---|
| `APIFY` | `https://api.apify.com/v2` | 9 |
| `PAGE_ACTOR` | `QAhtRJ73BUzzsWfJ5` (Page actor production của bản gốc) | 11 |
| `ACTOR_BUILD` | `aifilter` | 12 |
| `POSTS_PER_PAGE` | `5` (comment: số bài AI giữ tối đa mỗi page mỗi lần; actor đọc tối đa 5 lần số này) | 13 |
| `MAX_KEPT` | `40` (số bài giữ tối đa mỗi run) | 14 |
| `NEWER_THAN` | `"2 days"` | 15 |
| `BUCKET` | `news-img` | 16 |
| `KEYWORDS` | `["BTC", "Bitcoin"]` | 17 |
| `KEEP_PROMPT` | mục 6.10 | 20 |

Các bước, đúng thứ tự:

1. Kiểm mã. Vào: header `x-sync-secret`. Gọi `db.rpc("check_sync_secret", { s })`. Lỗi rpc hoặc kết quả khác `true` → trả 403 `{"error":"forbidden"}`.
2. Kiểm token. Không có `APIFY_TOKEN` → trả 500 `{"error":"Thiếu APIFY_TOKEN trong Edge Functions > Secrets"}`. Mọi lệnh gọi Apify sau đó gửi header `Authorization: Bearer <APIFY_TOKEN>`.
3. Đọc run đang mở: `select id, apify_run_id from sync_runs where status = 'started' order by started_at`. Với từng run, lần lượt:
   1. `GET https://api.apify.com/v2/actor-runs/<apify_run_id>`. Lỗi mạng hoặc http không ok → coi như không đọc được (`status` rỗng).
   2. `status` là `READY` hoặc `RUNNING` → đặt cờ `running = true`, sang run kế.
   3. `status` khác `SUCCEEDED` (gồm cả trường hợp không đọc được) → `update sync_runs set status = 'failed', saved_at = now, error = 'Apify run <status>'` (không đọc được thì `'Apify run không đọc được'`), sang run kế.
   4. `SUCCEEDED`: đọc 2 dataset:
      - `GET /v2/datasets/<data.defaultDatasetId>/items?clean=true&limit=2000`: bài AI giữ.
      - id dataset `allPosts` lấy ở `data.storageIds.datasets.allPosts`; có thì `GET /v2/datasets/<id>/items?clean=true&limit=5000`: mọi bài AI đã đọc, giữ hoặc bỏ.
   5. Đổi từng dòng sang `Post` bằng `toPost` (luật ở dưới). Bài của dataset mặc định chỉ lấy dòng `kept = true`. Ghép theo `post_id`: lấy allPosts trước, rồi bài giữ ghi đè (bản giữ có đủ ảnh hơn).
   6. Bỏ bài cũ: `select post_id from seen_posts where post_id in (<mọi id>)`. Còn lại là `fresh`.
   7. Với từng bài `fresh`:
      - `image` = ảnh đầu tiên hoặc `null`.
      - Nếu bài giữ: tăng `kept`; tải ảnh đầu (mục "tải ảnh" ở dưới); tải được thì `upload` vào `news-img/<post_id>.<đuôi>` (`contentType` đúng, `upsert: true`); upload không lỗi thì `image` = link public.
      - Tạo dòng news_items: `post_id`, `coin: "BTC"`, `keep: p.kept`, `headline: kept ? headlineOf(text) : null`, `kind: kept ? kindOf(text) : null`, `price_mention: null`, `reason`, `text: cut(text, 4000)`, `page_name`, `page_url`, `post_url`, `posted_at`, `image`, `images` (tối đa 4 link gốc), `checked_at: now`.
   8. `upsert` news_items (mọi bài fresh). `upsert` seen_posts `{post_id, page_url, posted_at, has_keyword: hasKeyword(text)}`.
   9. `update sync_runs set status = 'saved', saved_at = now, posts_read = fresh.length, posts_ai = fresh.length, kept, ai_usd = null, apify_usd = data.usageTotalUsd ?? null, error = (có allPosts ? null : 'bản actor này không trả dataset allPosts')`.
   10. Điền tên page còn trống: `select page_url from watch_pages where page_name is null` (cả page đã ngừng). Với từng page, tìm bài đầu tiên có `page_name` mà `pageKey(bài.page_url) = pageKey(page_url)` hoặc `bài.page_id = pageKey(page_url)`; có thì `update watch_pages set page_name`.
   11. Ghi vào báo cáo `{run, posts, fresh, kept}`.
4. Giá MEXC. Với `BTCUSDT` rồi `MXUSDT`: `GET https://api.mexc.com/api/v3/ticker/24hr?symbol=<symbol>` (không key, không timeout). Có `lastPrice` thì thêm `{symbol, last_price: Number(lastPrice), change_pct: Number(priceChangePercent) * 100, quote_volume: Number(quoteVolume), at: now}`. MEXC trả `priceChangePercent` dạng tỉ lệ (`0.0242` = 2,42%). Có dòng nào thì `upsert` prices.
5. Bật run mới, chỉ khi `running = false`:
   1. `select page_url from watch_pages where active = true`. Không có page nào → không làm gì, báo cáo không có `started`.
   2. `POST https://api.apify.com/v2/acts/QAhtRJ73BUzzsWfJ5/runs?build=aifilter`, header `Content-Type: application/json`, body:
      ```json
      {
        "pageUrls": ["https://www.facebook.com/blogtienao", "..."],
        "postsToScrape": 5,
        "postsNewerThan": "2 days",
        "onlyNewPosts": true,
        "prompt": "<KEEP_PROMPT>",
        "maxFilteredPostsPerRun": 40,
        "includeTopComment": false
      }
      ```
      Không gửi timeout, memory: dùng mặc định của actor (không rõ trong code).
   3. Http ok và có `data.id` → `insert sync_runs (apify_run_id, status) values (<id>, 'started')`, báo cáo `started = <id>`.
   4. Không được → `insert sync_runs (status, saved_at, error) values ('failed', now, 'Không bật được run: http <status>')`, báo cáo `started = "error <status>"`.
   5. `running = true` → báo cáo `started = "lần trước còn đang chạy"`.
6. Trả 200:
   ```json
   { "saved": [{ "run": "<apify run id>", "posts": 106, "fresh": 106, "kept": 3 }], "prices": 2, "started": "<apify run id>" }
   ```

Xử lý lỗi: các lệnh ghi bảng ở bước 3 đến 5 không kiểm lỗi; ghi hỏng thì hàm vẫn trả 200.

`toPost(item)`: hình dạng dòng của Page actor bản `aifilter` theo comment `sync-news/index.ts:72`:
`{ post: { id, url, text, thumbnail }, page: { id, name, url }, created: { timestamp }, media: [...], shared_content: { links: [{ title, thumbnail }] }, ai_filter: { kept, unfiltered, reason } }`.
- Không có `post.id` → bỏ dòng.
- Ảnh: duyệt `media`; kiểu (`__typename` hoặc `type`) là `Photo` và có `uri` → lấy `uri`; kiểu khác mà có `thumbnail` → lấy `thumbnail`. Không có ảnh nào → lấy `shared_content.links[0].thumbnail`, không có thì `post.thumbnail`. Giữ tối đa 4.
- `text` = `post.text` và `shared_content.links[0].title` (nếu là chuỗi) nối bằng xuống dòng.
- `posted_at` = `created.timestamp` (giây Unix) đổi sang ISO.
- `kept` = `ai_filter.kept === true` và `ai_filter.unfiltered !== true`.
- `reason` = `cut(ai_filter.reason, 200)` nếu là chuỗi.

Tải ảnh (`fetchImage`): `GET <link>` header `User-Agent: Mozilla/5.0`, timeout 8 giây. Chỉ nhận http ok, content-type `image/jpeg|png|webp|gif`, cỡ tối đa 4.000.000 byte. Lỗi thì trả `null` và dòng tin giữ link Facebook gốc.

`pageKey(url)` trong sync-news: có `profile.php?...id=<5+ số>` hoặc `/people|pages/<tên>/<5+ số>` thì trả số; còn lại cùng luật nhánh 3 của `fb_key`.

`hasKeyword(text)`: với từng từ khóa; từ dài từ 3 ký tự trở xuống (`BTC`) phải đúng hoa thường; từ dài hơn (`Bitcoin`) so sau khi bỏ dấu tiếng Việt (`đ` → `d`) và viết thường. Khớp nguyên từ: trước và sau không phải chữ hoặc số Unicode. Regex: `(?<![\p{L}\p{N}])<từ>(?![\p{L}\p{N}])`.

`headlineOf(text)` (không dùng AI): duyệt từng dòng (tách theo xuống dòng):
1. Bỏ link `https?://...`, bỏ hashtag `#...`, bỏ ký hiệu ở đầu dòng (mọi ký tự không phải chữ, số, `"`, `“`, `(`), gộp khoảng trắng.
2. Dòng có dưới 12 chữ cái → sang dòng kế.
3. Lấy câu đầu dài 20 đến 90 ký tự kết thúc bằng `.`, `!`, `?` hoặc `…` (regex `^(.{20,90}?[.!?…])(\s|$)`); không có thì lấy cả dòng.
4. Trả `cut(câu, 90)`. Không dòng nào đạt → `null`.

`kindOf(text)` (không dùng AI, so nguyên từ, không phân biệt hoa thường, giữ dấu), xét theo thứ tự, gặp là trả:
1. `sự kiện`: sự kiện, hội thảo, cuộc thi, giải thưởng, chiến dịch, ama, livestream, workshop, meetup, webinar, event, contest, giveaway
2. `dự án`: dự án, airdrop, staking, stake, burn, buyback, mua lại, niêm yết, listing, mainnet, testnet, ra mắt
3. `giá`: giá, tăng giá, giảm giá, đỉnh, đáy, vượt mốc, phá vỡ, ath, price, pump, dump; hoặc có `$` theo sau là số (`/\$\s?\d/`)
4. còn lại: `tin`

#### 6.8.3 `admin`

Mục đích: phần Cài đặt của web: xem danh sách page, ngừng, theo dõi lại, thêm bằng link, AI tìm page, Thêm hoặc Bỏ qua page đề xuất.

Kích hoạt: web gọi `POST https://<PROJECT_REF>.supabase.co/functions/v1/admin`, header chỉ có `Content-Type: application/json`, body `{action, ...}`, timeout phía web 30 giây. Khi đang có lần tìm, web hỏi lại `list` mỗi 10 giây.

Không kiểm mã nào (bản demo, chủ chọn ngày 24/12/2026). Chặn chi phí chỉ bằng giới hạn trong code. CORS chỉ chặn trình duyệt; công cụ ngoài trình duyệt vẫn gọi được mọi lệnh.

Secrets: `APIFY_TOKEN` (lệnh `search` và cất kết quả tìm), `OPENAI_API_KEY` (không bắt buộc), `OPENAI_MODEL` (không bắt buộc).

Hằng số (`admin/index.ts`):

| Tên | Giá trị | Dòng |
|---|---|---|
| `FINDER_ACTOR` | `RUq1SkLzhPnB39Pfr` (Facebook Page Search Scraper, chạy build mặc định) | 21 |
| `MAX_SKIP` | `200` (số link tối đa trong `pagesToSkip`) | 22 |
| `MAX_ACTIVE` | `40` (trần page đang theo dõi) | 23 |
| `SEARCHES_PER_DAY` | `5` (lần tìm trong 24 giờ gần nhất, tính mọi job kể cả hỏng) | 24 |
| `MAX_CHOICES` | `[5, 10, 20]` | 25 |
| `SEARCH_TIMEOUT_MIN` | `15` (phút, quá thì job hỏng) | 26 |
| `ORIGINS` | `/^https:\/\/([a-z0-9-]+\.)?topic-watch-crypto\.pages\.dev$/` và `/^http:\/\/(localhost\|127\.0\.0\.1)(:\d+)?$/` | 27 |
| `PRICE` | `[0.1, 0.5]` USD mỗi 1 triệu token vào, ra (gpt-6-luna) | 28 |
| `BUCKET` | `news-img` | 81 |

CORS (`cors(req)`): luôn có `Vary: Origin`. Origin khớp `ORIGINS` thì thêm `Access-Control-Allow-Origin: <origin>`, `Access-Control-Allow-Methods: POST, OPTIONS`, `Access-Control-Allow-Headers: content-type`, `Access-Control-Max-Age: 86400`. `OPTIONS` → 204 không body. Method khác `POST` → 405 `{"error":"method","message":"Chỉ nhận POST"}`. Body không phải JSON → coi như `{}`, `action` mặc định `list`.

##### Luật chuẩn hóa link page (`normalizePageUrl`, dòng 37-54)

1. Bỏ khoảng trắng hai đầu. Phải khớp `^(?:https?://)?(?:(?:www|m|web|mobile|business)\.)?facebook\.com/([^?#]*)(\?[^#]*)?` (không phân biệt hoa thường), không khớp → không phải page.
2. Tách đường dẫn theo `/`, bỏ đoạn rỗng. Không còn đoạn nào → không phải page.
3. Đoạn đầu là `profile.php` → cần `id=<5+ số>` trong query → `https://www.facebook.com/profile.php?id=<số>`.
4. Đoạn đầu là `people` hoặc `pages`, có ít nhất 3 đoạn, đoạn 3 là 5+ số → `https://www.facebook.com/<people|pages>/<tên>/<số>`.
5. Đoạn đầu (viết thường) nằm trong danh sách không phải page → loại: `groups, watch, reel, reels, photo, photo.php, photos, events, marketplace, share, sharer, sharer.php, story.php, permalink.php, hashtag, login, login.php, help, gaming, search, stories, videos, media, settings, home.php`, và `people`, `pages` không đủ điều kiện ở bước 4.
6. Đoạn đầu phải khớp `^[A-Za-z0-9.\-_]{2,80}$` và có ít nhất 1 chữ hoặc số → `https://www.facebook.com/<đoạn đầu>` (giữ hoa thường như người dùng gõ).

`pageKey(url)` trong admin: chuẩn hóa link; không chuẩn hóa được thì trả link viết thường; link chuẩn kết thúc bằng `id=<số>` hoặc `/<số>` thì trả số; còn lại trả phần sau `https://www.facebook.com/`, viết thường.

`slugOf(url)` (admin và page-info giống nhau): có `?id=` hoặc `&id=` với 5+ số, hoặc kết thúc bằng `/<5+ số>` → trả số; còn lại bỏ `http(s)://`, tên miền con, `facebook.com/`, cắt ở `?`, `#`, `/` đầu tiên (giữ hoa thường).

##### Lưu logo (`saveLogo`, dòng 93-112)

Dùng khi tạo thẻ đề xuất, khi thêm page, khi theo dõi lại page chưa có logo.
1. `slug = slugOf(page_url)`; rỗng hoặc `profile.php` → `null`.
2. `GET https://graph.facebook.com/<slug>/picture?width=320&height=320&redirect=0`, timeout 8 giây, đọc JSON `data.url` và `data.is_silhouette`.
3. Không có `url` hoặc `is_silhouette = true` (hình người mặc định) → `null`.
4. `GET <data.url>`, timeout 8 giây. Cần http ok, content-type `image/jpeg|png|webp|gif|avif`, cỡ tối đa 2.000.000 byte.
5. Upload `logo/<slug viết thường>.<png|jpg>`, `upsert: true`, `cacheControl: "86400"`.
6. Trả `<link public>?v=<Date.now()>`. Mọi lỗi → `null`.

Chạy song song tối đa 4 logo cùng lúc (`mapLimit(..., 4, ...)`).

##### Dịch lý do sang tiếng Việt (`translateWhy`, dòng 169-197)

1. Không có `OPENAI_API_KEY` hoặc không thẻ nào có `why_it_fits` → mọi `why_vi = null`, tiền 0.
2. `POST https://api.openai.com/v1/chat/completions`, header `Authorization: Bearer <OPENAI_API_KEY>`, timeout 30 giây, body:
   ```json
   {
     "model": "gpt-6-luna",
     "messages": [
       { "role": "system", "content": "Translate each \"why\" into one short, plain Vietnamese sentence (max 140 characters). Keep page names as written. Reply with JSON only: {\"items\":[{\"i\":0,\"vi\":\"...\"}]}" },
       { "role": "user", "content": "{\"items\":[{\"i\":0,\"why\":\"...\"}]}" }
     ],
     "response_format": { "type": "json_object" },
     "max_completion_tokens": 1500
   }
   ```
   (`model` lấy `OPENAI_MODEL` nếu có. `i` là vị trí thẻ trong lô.)
3. Tiền = `(prompt_tokens × 0.1 + completion_tokens × 0.5) / 1.000.000` USD.
4. Đọc `items`, gán `why_vi[i] = cut(vi, 160)`. Lỗi bất kỳ → mọi `why_vi = null`, tiền 0.

##### Dịch loại page (`CATEGORY_VI`, dòng 64-79)

Tách `category` theo ` · `, dịch từng phần (so viết thường), phần không có trong bảng giữ nguyên, bỏ trùng, nối bằng `, `. Bảng:

| Tiếng Anh | Tiếng Việt |
|---|---|
| news & media website | Trang tin tức |
| media/news company | Công ty truyền thông |
| broadcasting & media production company | Công ty truyền thông |
| newspaper | Báo |
| magazine | Tạp chí |
| publisher | Nhà xuất bản |
| finance | Tài chính |
| financial service | Dịch vụ tài chính |
| investing service | Dịch vụ đầu tư |
| bank | Ngân hàng |
| cryptocurrency exchange | Sàn tiền mã hóa |
| community organisation, community organization | Tổ chức cộng đồng |
| community | Cộng đồng |
| information technology company | Công ty công nghệ thông tin |
| software company | Công ty phần mềm |
| science, technology & engineering | Khoa học, công nghệ |
| education website | Trang giáo dục |
| education | Giáo dục |
| news personality | Người đưa tin |
| just for fun | Giải trí |
| product/service | Sản phẩm, dịch vụ |
| website | Trang web |
| personal blog | Blog cá nhân |
| digital creator | Người sáng tạo nội dung |
| business service | Dịch vụ doanh nghiệp |
| local business | Cửa hàng, doanh nghiệp địa phương |

##### Cất kết quả lần tìm (`collectSearches`, dòng 231-278)

Chạy đầu mỗi lệnh `list` và mọi lệnh trả trạng thái, và trước khi bật lần tìm mới.
1. `select id, apify_run_id, started_at from page_search_jobs where status = 'started'`. Không có `APIFY_TOKEN` → dừng.
2. Với từng job: `GET /v2/actor-runs/<apify_run_id>`.
3. `READY` hoặc `RUNNING`: quá 15 phút từ `started_at` → `failed`, `done_at = now`, `error = 'Chạy quá 15 phút'`. Sang job kế.
4. Không đọc được status → sang job kế (lần sau xem lại).
5. `GET /v2/datasets/<defaultDatasetId>/items?clean=1&limit=100`.
6. `SUCCEEDED` mà dataset không đọc được: quá 15 phút → `failed`, `error = 'Không đọc được kết quả tìm page'`; chưa quá thì chờ lần sau.
7. Status khác `SUCCEEDED` và dataset rỗng → `failed`, `apify_usd = usageTotalUsd`, `error = 'Apify run <status>'`. (Status khác `SUCCEEDED` mà có dòng, ví dụ `TIMED-OUT` có kết quả dở, vẫn đi tiếp như thành công.)
8. Đổi từng dòng sang thẻ (`toCandidate`): dòng của Page Search Scraper `{rank, pageName, pageUrl, category, followers, latestPostAt, whyItFits, ...}`, cũng nhận tên snake_case (`page_url`, `page_name`, `latest_post_at`, `why_it_fits`). `pageUrl` chuẩn hóa không được → bỏ dòng. `followers` số không âm, làm tròn. `latestPostAt` ngày hợp lệ → ISO. `rank` không phải số → thứ tự từ 1.
9. Bỏ page đã biết: khóa của mọi dòng watch_pages (cả đã ngừng) và mọi page_candidates của job khác (tối đa 5000 dòng), và trùng trong chính lô. Còn lại là `fresh`.
10. Song song: dịch `why_it_fits` của `fresh` và lưu logo.
11. `upsert page_candidates` với `{job_id, page_url, page_name, category, followers, latest_post_at, why_it_fits, rank, category_vi, why_vi, logo_url, status: 'new'}`.
12. `update page_search_jobs set status = 'done', done_at = now, found = <số dòng hợp lệ>, new_found = <số fresh>, apify_usd, ai_usd = <tiền dịch, 6 số lẻ>`.

##### Trạng thái trả về (`state(message)`, dòng 280-308)

1. `collectSearches()`.
2. Mọi dòng watch_pages (cả đã ngừng), sắp theo `added_at` tăng dần, cột: `page_url, page_name, category, category_vi, followers, why_it_fits, why_vi, logo_url, active, source, added_at, removed_at`. Lỗi đọc → 500 `db` "Lỗi đọc danh sách page: <lỗi>".
3. 5 job mới nhất theo `started_at` giảm dần, cột: `id, prompt, max_pages, status, started_at, done_at, found, new_found, apify_usd, error`.
4. Thẻ đang chờ: `page_candidates where status = 'new'`, sắp `job_id` giảm dần rồi `rank` tăng dần, tối đa 100. Mỗi page một thẻ: page đã có trong watch_pages (cả đã ngừng) → đổi status thành `added` và không hiện; page đã có thẻ mới hơn → đổi thành `duplicate` và không hiện.
5. Đếm job có `started_at` trong 24 giờ gần nhất → `searchesLeft = max(0, 5 - số đó)`.

Hình dạng (đã đối chiếu bằng 1 lần gọi `list` thật ngày 26/12/2026):

```json
{
  "ok": true,
  "message": null,
  "pages": [{ "page_url": "...", "page_name": "...", "category": "...", "category_vi": "...", "followers": 167357,
              "why_it_fits": "...", "why_vi": "...", "logo_url": "...", "active": true, "source": "ai",
              "added_at": "...", "removed_at": null }],
  "jobs": [{ "id": 5, "prompt": "...", "max_pages": 20, "status": "done", "started_at": "...", "done_at": "...",
             "found": 0, "new_found": 0, "apify_usd": 0, "error": null }],
  "candidates": [{ "job_id": 5, "page_url": "...", "page_name": "...", "category": "...", "category_vi": "...",
                   "followers": 1000, "latest_post_at": "...", "why_it_fits": "...", "why_vi": null,
                   "logo_url": "...", "rank": 1 }],
  "limits": { "maxActive": 40, "searchesLeft": 0, "maxChoices": [5, 10, 20] },
  "ready": { "apify": true, "openai": false }
}
```

##### Theo dõi một page (`follow(row, what)`, dòng 310-326)

1. Tìm dòng watch_pages cùng `pageKey`.
2. Dòng đó đang active → 409 `exists` "<tên page hoặc 'Page này'> đã có trong danh sách."
3. Số page active ≥ 40 → 409 `full` "Đã đủ 40 page. Ngừng theo dõi bớt page trước khi thêm."
4. Có dòng (đã ngừng): chưa có logo thì lưu logo; `update active = true, removed_at = null` (và `logo_url` nếu vừa lưu). Thông báo "Đã theo dõi lại <tên hoặc 'page này'>."
5. Chưa có dòng: logo lấy từ thẻ nếu có, không thì lưu mới; `insert {...row, logo_url, active: true, added_at: now}`. Thông báo "Đã thêm <tên hoặc what>."
6. Lỗi ghi → 500 `db` với chữ lỗi của Supabase.

`markCandidates(url, status)`: mọi thẻ `status = 'new'` (tối đa 1000) cùng `pageKey` đổi sang `status` mới.

##### Các lệnh

Mọi lệnh thành công trả đúng hình dạng trạng thái ở trên, với `message` là câu báo.

| Lệnh | Body gửi | Việc làm | `message` khi xong |
|---|---|---|---|
| `list` | `{"action":"list"}` | chỉ trả trạng thái | `null` |
| `remove` | `{"action":"remove","page_url":"<page_url đúng như trong list>"}` | `update watch_pages set active = false, removed_at = now where page_url = <đúng chuỗi>` | "Đã ngừng theo dõi <tên hoặc 'page'>." |
| `restore` | `{"action":"restore","page_url":"<page_url đúng như trong list>"}` | tìm đúng chuỗi `page_url`, rồi `follow({page_url})` | "Đã theo dõi lại <tên>." |
| `add` | `{"action":"add","url":"https://www.facebook.com/tenpage"}` | chuẩn hóa link, `follow({page_url, page_name: null, source: 'manual'}, <slug>)`, rồi `markCandidates(url, 'added')`. Page cùng khóa đã ngừng thì được theo dõi lại thay vì thêm dòng mới | "Đã thêm <đoạn đầu của link>. Tin của page này hiện sau 1 đến 2 lần quét." (link `profile.php?id=` ra chữ "page", link `/people/...` ra "people", `/pages/...` ra "pages"). Page cùng khóa đã ngừng: "Đã theo dõi lại <tên>. Tin của page này hiện sau 1 đến 2 lần quét." |
| `accept` | `{"action":"accept","job_id":4,"page_url":"<page_url của thẻ>"}` | đọc đúng thẻ `(job_id, page_url)`, `follow` với `page_url, page_name, category, category_vi, followers, why_it_fits, why_vi, logo_url, source: 'ai'`, đổi thẻ thành `added`, `markCandidates(..., 'added')` | "Đã thêm <tên>. Tin của page này hiện sau 1 đến 2 lần quét." |
| `dismiss` | `{"action":"dismiss","job_id":4,"page_url":"<page_url của thẻ>"}` | đổi thẻ thành `dismissed`, `markCandidates(..., 'dismissed')` | "Đã bỏ qua <tên hoặc 'page'>." |
| `search` | `{"action":"search","prompt":"Page tin tức crypto tiếng Việt","max":10}` | các bước ở dưới | "Đang tìm page. Thường mất 2 đến 3 phút." |

Lệnh `search`, đúng thứ tự:
1. Không có `APIFY_TOKEN` → 409 `no_apify`.
2. `prompt` (đã bỏ khoảng trắng hai đầu) dài dưới 5 hoặc trên 300 ký tự → 400 `bad_prompt`.
3. `max` không phải 5, 10 hoặc 20 → 400 `bad_max`.
4. `collectSearches()`.
5. Còn job `started` → 409 `busy`.
6. Đã có từ 5 job trong 24 giờ → 429 `limit`.
7. Lập `pagesToSkip`: mọi `page_url` của watch_pages (cả đã ngừng) đứng trước, rồi mọi `page_url` của page_candidates (mọi status, sắp `job_id` giảm dần, tối đa 1000); bỏ trùng theo `pageKey`; tối đa 200 link.
8. `POST https://api.apify.com/v2/acts/RUq1SkLzhPnB39Pfr/runs?timeout=600` (Apify dừng run sau 600 giây), header `Authorization: Bearer <APIFY_TOKEN>`, `Content-Type: application/json`, body `{"searchPrompt": "<prompt>", "searchMaxPages": 10, "pagesToSkip": ["..."]}` (`pagesToSkip` chỉ gửi khi không rỗng).
9. Http không ok hoặc thiếu `data.id` → 502 `apify`.
10. `insert page_search_jobs (prompt, max_pages, apify_run_id, status) values (..., 'started')`.
11. Trả trạng thái. Kết quả thật được cất ở lần `list` sau khi run xong.

##### Lỗi admin trả về

Hình dạng: `{"error": "<mã>", "message": "<câu tiếng Việt>"}`.

| Mã | HTTP | Câu |
|---|---|---|
| `method` | 405 | Chỉ nhận POST |
| `db` | 500 | Lỗi đọc danh sách page: <lỗi> (hoặc chữ lỗi Supabase khi ghi) |
| `exists` | 409 | <tên page hoặc "Page này"> đã có trong danh sách. |
| `full` | 409 | Đã đủ 40 page. Ngừng theo dõi bớt page trước khi thêm. |
| `not_found` | 404 | Không thấy page này trong danh sách. (remove, restore) |
| `not_found` | 404 | Không thấy page đề xuất này. (accept, dismiss) |
| `bad_url` | 400 | Link này không phải link page Facebook. Ví dụ đúng: https://www.facebook.com/tenpage |
| `no_apify` | 409 | Chưa có APIFY_TOKEN trong Supabase (Edge Functions > Secrets). |
| `bad_prompt` | 400 | Mô tả page cần tìm dài từ 5 đến 300 ký tự. |
| `bad_max` | 400 | Số page chỉ được chọn 5, 10, 20. |
| `busy` | 409 | Đang có một lần tìm chưa xong. Đợi xong rồi tìm tiếp. |
| `limit` | 429 | Đã tìm 5 lần trong 24 giờ. Mai tìm tiếp. |
| `apify` | 502 | Apify không bật được lần tìm (http <status>). |
| `bad_action` | 400 | Không có lệnh <action>. |
| `server` | 500 | chữ của lỗi, hoặc "Lỗi máy chủ" |

Giá trị trong `error` của job (`page_search_jobs.error`): `Chạy quá 15 phút`, `Không đọc được kết quả tìm page`, `Apify run <status>`.

#### 6.8.4 `page-info`

Mục đích: điền tên, thành phố, người theo dõi, số "đang nói về", giới thiệu, id số và logo của page đang theo dõi. Nguồn miễn phí, không cần key: thẻ og của trang page công khai và ảnh đại diện công khai trên graph.facebook.com.

Kích hoạt: pg_cron `page-info-hourly`, `30 * * * *`, POST body `{}`, header `x-sync-secret`. Body `{"force": true}` bỏ qua mốc 24 giờ (gọi tay).

Secrets: không có.

Hằng số (`page-info/index.ts`): `BUCKET = "news-img"` (9), `STALE_HOURS = 24` (10), `MAX_PER_CALL = 5` (11), `GAP_MS = 4000` (12), `UA = "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)"` (13).

Các bước:
1. Kiểm mã như sync-news → 403 `{"error":"forbidden"}`.
2. Đọc body, `force = body.force === true`.
3. `select page_url, page_name, fb_id, info_at from watch_pages where active order by info_at asc nulls first limit 5`; không `force` thì thêm điều kiện `info_at is null or info_at < now - 24 giờ`. Lỗi → 500 `{"error": "<lỗi>"}`.
4. Làm lần lượt từng page, nghỉ 4 giây giữa 2 page. Với mỗi page, `update` mặc định là `{info_at: now, info_error: null}`:
   1. Đã bị chặn ở page trước (`blocked = true`): không đọc trang; `info_error = 'Chưa đọc: Facebook đang chặn máy chủ'`, `info_at = now - 23 giờ` (để thử lại sau khoảng 1 giờ). Vẫn làm bước logo.
   2. Chưa bị chặn: `GET https://www.facebook.com/<slug>` (slug toàn số thì `https://www.facebook.com/profile.php?id=<slug>`), header `User-Agent: <UA>`, `Accept-Language: vi-VN,vi;q=0.9,en;q=0.5`, theo redirect, timeout 20 giây. Đọc `og:title`, `og:description` trong HTML.
   3. Http không ok hoặc không có `og:title` → `info_error = 'Facebook không trả thông tin page (http <status>)'`, `info_at = now - 23 giờ`, `blocked = true`.
   4. Có: `og:title` tách theo ` | ` thành `[tên, thành phố]`. Đọc `og:description` (luật ở dưới). `fb_id` lấy từ `al:android:url` dạng `fb://profile/<số>` hoặc `fb://page/<số>`, không có thì `media_id=<số>` trong `og:image`, không có thì giữ `fb_id` cũ. Ghi `city`, `intro`, `fb_id`; `followers`, `talking_about` chỉ ghi khi đọc được; `page_name` chỉ ghi khi đang trống.
   5. Logo (làm cả khi trang page báo bị chặn; nhưng nếu lần đọc trang page ném lỗi như timeout hay lỗi mạng thì nhảy sang `catch`, bỏ logo, và `info_at = now` nên 24 giờ sau mới thử lại): `GET https://graph.facebook.com/<slug>/picture?width=320&height=320`, theo redirect, timeout 15 giây. Http ok và content-type `image/jpeg|png|webp|gif` → upload `logo/<slug viết thường>.<png|jpg>` (`upsert`, `cacheControl: "86400"`), `logo_url = <link public>?v=<mốc ms của now>`. Bước này không kiểm hình người mặc định và không giới hạn cỡ ảnh (khác saveLogo của admin).
   6. Lỗi bất kỳ trong page → `info_error = <chữ lỗi>`.
   7. `update watch_pages set <update> where page_url = ...`.
5. Trả 200 `{"pages": 5, "read": 5, "blocked": false, "done": [{ "page_url", "name", "city", "followers", "id", "intro" (60 ký tự đầu), "logo": "ok" | "upload lỗi: ..." | "không lấy được ảnh (http N)", "saved": "ok" | "<lỗi>", "error"? }]}`.

Đọc thẻ meta: tìm `<meta ... property="<tên>" ... content="...">` hoặc thứ tự ngược (`content` trước), `name=` cũng được. Giải mã `&#xHH;`, `&#DD;`, `&quot;`, `&#039;`, `&apos;`, `&lt;`, `&gt;`, `&amp;`.

Đọc `og:description` (`parseDescription`). Dạng tiếng Việt: `<tên>[, <thành phố>]. 183.921 người theo dõi · 10.524 người đang nói về điều này[ · 79 lượt đăng ký ở đây]. <giới thiệu>`. Dạng tiếng Anh: `... 183,921 likes · 10,524 talking about this · 79 were here. <intro>`.
- `followers`: số đứng trước `người theo dõi` hoặc `followers`; không có thì trước `lượt thích` hoặc `likes`.
- `talking`: số đứng trước `người đang nói về điều này` hoặc `talking about this`.
- Đơn vị sau số: `K`, `N`, `nghìn` = × 1.000; `M`, `tr`, `triệu` = × 1.000.000 (có đơn vị thì đổi `,` thành `.` rồi nhân, làm tròn). Không đơn vị thì bỏ mọi ký tự không phải số (`183.921` và `183,921` đều ra 183921).
- `intro`: phần sau đoạn số liệu và dấu chấm. `...` hoặc `…` ở cuối đổi thành `…`. Tối đa 400 ký tự (cắt 399 + `…`).

Regex gốc:

```js
const unit = "(K|M|N|nghìn|triệu|tr)?";
const f = d.match(new RegExp(`([\\d.,]+)\\s*${unit}\\s*(?:người theo dõi|followers)`, "i")) ||
          d.match(new RegExp(`([\\d.,]+)\\s*${unit}\\s*(?:lượt thích|likes)`, "i"));
const t = d.match(new RegExp(`([\\d.,]+)\\s*${unit}\\s*(?:người đang nói về điều này|talking about this)`, "i"));
const stats = d.match(/^[\s\S]*?(?:người đang nói về điều này|talking about this|người theo dõi|followers|lượt thích|likes)(?:\s*·\s*[\d.,]+\s*(?:K|M|N)?\s*(?:người đang nói về điều này|talking about this|lượt đăng ký ở đây|were here))*\.\s*/i);
```

Rủi ro đã thấy: Facebook hay chặn máy chủ Supabase khi đọc nhiều page liền nhau (README dòng 91). Lấy logo theo tên trong link, không theo id số, vì theo id Facebook trả hình người mặc định (README dòng 92).

Thời gian tối đa một lần gọi: 5 × (20 + 15) giây + 4 × 4 giây nếu Facebook chậm hết. Có nằm trong giới hạn thời gian của Edge Function hay không: không rõ trong code.

---

### 6.9 Lịch pg_cron

pg_cron trên Supabase chạy theo UTC. Cả 2 lịch đều theo phút trong giờ nên giờ VN (UTC+7) trùng phút.

| Tên job | Lịch | Gọi | Header | Body | Timeout |
|---|---|---|---|---|---|
| `sync-news-hourly` | `0 * * * *` | `POST https://<PROJECT_REF>.supabase.co/functions/v1/sync-news` | `Content-Type: application/json`, `x-sync-secret: <đọc từ vault.decrypted_secrets name = 'sync_secret' ngay lúc chạy>` | `{}` | 120000 ms |
| `page-info-hourly` | `30 * * * *` | `POST https://<PROJECT_REF>.supabase.co/functions/v1/page-info` | như trên | `{}` | 120000 ms |

Câu SQL của job (mẫu, đổi tên hàm cho job thứ 2):

```sql
select cron.schedule('sync-news-hourly', '0 * * * *', $job$
  select net.http_post(
    url := 'https://<PROJECT_REF>.supabase.co/functions/v1/sync-news',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-sync-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'sync_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000);
$job$);
```

Gọi thử ngay: chạy riêng phần `select net.http_post(...)`. page-info thêm body `{"force":true}` để đọc mọi page không chờ 24 giờ.

Xem kết quả:

```sql
select id, status_code, left(content::text, 300) from net._http_response order by id desc limit 5;
select id, status, started_at, saved_at, posts_read, posts_ai, kept, ai_usd, apify_usd, error from sync_runs order by id desc limit 10;
select id, status, prompt, max_pages, found, new_found, apify_usd, ai_usd, error from page_search_jobs order by id desc limit 10;
```

Dừng lịch: `select cron.unschedule('sync-news-hourly');`, `select cron.unschedule('page-info-hourly');`.

---

### 6.10 Web gọi backend thế nào (hợp đồng với phần giao diện)

Web giữ URL project và key công khai (publishable hoặc anon) trong `radar/index.html:413` và `:415`. Mọi lệnh đọc gửi header `apikey: <key công khai>` và `Authorization: Bearer <key công khai>`, timeout 8 giây (`radar/index.html:461`).

| Lệnh | Gọi |
|---|---|
| tin | `GET /rest/v1/news_items?select=post_id,page_name,page_url,post_url,posted_at,image,images,headline,kind,text&keep=eq.true&posted_at=gte.<mốc>&order=posted_at.desc&limit=<n>` (mốc và n do web chọn) |
| giá | `GET /rest/v1/prices?select=symbol,last_price,change_pct,quote_volume,at` |
| số liệu | `POST /rest/v1/rpc/news_stats` body `{}` |
| page | `GET /rest/v1/watch_pages?select=page_url,page_name,category,category_vi,why_vi,followers,logo_url,intro,city,talking_about&order=followers.desc.nullslast` |
| số bài mỗi page | `POST /rest/v1/rpc/page_stats` body `{}` |
| Cài đặt | `POST /functions/v1/admin` (mục 6.8.3), không gửi key |

---

### 6.11 Hằng số theo chủ đề và chỗ gắn cứng vào project gốc

Đổi chủ đề (ví dụ từ BTC sang vàng) thì sửa nhóm A. Dựng trên project khác thì sửa nhóm B.

#### A. Theo chủ đề

| Chỗ | Giá trị hiện tại | Đổi thành |
|---|---|---|
| `sync-news/index.ts:17` `KEYWORDS` | `["BTC", "Bitcoin"]` | từ khóa chủ đề (chỉ dùng cho cột `has_keyword`) |
| `sync-news/index.ts:20` `KEEP_PROMPT` | nguyên văn ở dưới | luật giữ bài cho chủ đề mới, tiếng Anh |
| `sync-news/index.ts:185` `coin: "BTC"` | | mã chủ đề |
| `schema.sql:31` `coin text not null default 'BTC'` | | mã chủ đề |
| `sync-news/index.ts:61-63` 3 danh sách từ của `kindOf` | sự kiện, dự án, giá (mục 6.8.2) | từ phân loại cho chủ đề mới; nhãn ở dòng 66-69 phải khớp nút lọc trên web |
| `sync-news/index.ts:210` mã giá | `["BTCUSDT", "MXUSDT"]` | mã giá của chủ đề |
| `sync-news/index.ts:211` API giá | `https://api.mexc.com/api/v3/ticker/24hr?symbol=` | API giá khác thì sửa cả cách đọc `lastPrice`, `priceChangePercent` (tỉ lệ), `quoteVolume` ở dòng 212 |
| `page_info.sql:16, 24-25, 32` cột `btc_7d` của `page_stats` | đếm tin giữ 7 ngày | có thể giữ tên; đổi tên thì đổi cả web |
| `admin/index.ts:180` câu dịch | dịch sang tiếng Việt | ngôn ngữ người xem |
| `admin/index.ts:64-74` `CATEGORY_VI` | bảng tiếng Việt | ngôn ngữ người xem |
| `page-info/index.ts:103` `Accept-Language` | `vi-VN,vi;q=0.9,en;q=0.5` | ngôn ngữ trang Facebook; nếu đổi, kiểm lại cụm chữ ở `page-info/index.ts:43-47` |
| Mọi câu báo lỗi, câu `message` của admin | tiếng Việt | ngôn ngữ người xem |
| `admin.sql:110-128` | `category_vi`, `why_vi` của 19 page gốc | bỏ hoặc thay bằng page của bạn |
| `seed.sql` (cả file) | 19 page, 148 bài, 7 tin, giá 24/12/2026, 1 dòng sync_runs `seed-24-12` | bỏ, hoặc viết seed riêng |
| `page_info_fill_2026-12-24.sql` (cả file) | thông tin 15 page gốc | bỏ |

`KEEP_PROMPT` nguyên văn (`sync-news/index.ts:20`):

```
Keep posts that carry news about Bitcoin (BTC): Bitcoin is a main subject of the post (the headline or a large part of the text) and the post gives information about it, such as news, an event, a listing, an exchange program built around Bitcoin, price or market moves of Bitcoin, ETF or fund flows. Do not keep: Bitcoin is not mentioned or appears only in passing (one item in a list, a hashtag, a ticker strip); trading calls or signals (entry, TP, SL, long/short, kèo, gọi lệnh); invitations to trade, join a group or open an account with no news; generic exchange ads or contests not about Bitcoin; greetings, memes, job posts.
```

Comment ở dòng 19: actor đọc chữ của bài; bài chỉ có ảnh không được giữ.

#### B. Gắn cứng vào project, tài khoản, tên miền gốc

| Chỗ | Gắn cứng | Đổi thành |
|---|---|---|
| `cron.sql:10` | URL project gốc trong `url :=` | `https://<PROJECT_REF>.supabase.co/functions/v1/sync-news` |
| `cron.sql:22` | URL project gốc (câu gọi thử, comment) | như trên |
| `page_info.sql:42` | URL project gốc | `https://<PROJECT_REF>.supabase.co/functions/v1/page-info` |
| `page_info.sql:50` | URL project gốc (câu gọi thử, comment) | như trên |
| `README.md:3` | ref project gốc | ref của bạn |
| `admin/index.ts:27` `ORIGINS` | `topic-watch-crypto.pages.dev` và tên miền con | `<WEB_DOMAIN>` của bạn (giữ dòng localhost để thử trên máy) |
| `sync-news/index.ts:11-12` | Page actor `QAhtRJ73BUzzsWfJ5`, build `aifilter` | actor bạn được chạy, với build có AI lọc bài theo `prompt` và trả dataset `allPosts` |
| `admin/index.ts:21` | Facebook Page Search Scraper `RUq1SkLzhPnB39Pfr` | actor tìm page bạn dùng |
| `admin/index.ts:178` | model `gpt-6-luna` | đặt secret `OPENAI_MODEL` thay vì sửa code |
| `admin/index.ts:28` | giá gpt-6-luna `[0.1, 0.5]` | giá model của bạn (chỉ để ghi `ai_usd`) |
| `seed.sql:177-206` | link ảnh 7 tin trỏ về `https://topic-watch-crypto.pages.dev/img/<post_id>_0.jpg` | ảnh sẽ hỏng khi web gốc đổi; bỏ seed hoặc tự lưu ảnh |
| `radar/index.html:413, 415` (phần web) | URL project và key công khai gốc | của bạn |

Token Apify, key OpenAI không nằm trong code. Đặt trong Edge Functions > Secrets.

---

### 6.12 Chi phí

| Việc | Số | Nguồn |
|---|---|---|
| 1 run Page actor mỗi giờ | $0.0175 với 19 page, AI đọc 106 bài, giữ 3, chạy 64 giây | run thật 25/12/2026 18:34 VN |
| Ước mỗi tháng nếu mọi run như vậy | $0.0175 × 24 × 30 ≈ $12.6; run sau chỉ đọc bài mới nên thường ít hơn | ước từ 1 run |
| Tiền AI lọc bài | nằm trong tiền Apify của run; `sync_runs.ai_usd` luôn `null` | `sync-news/index.ts:195` |
| 1 lần tìm page | $0.02 + $0.005 mỗi page (mục 5.3d). Comment ở `admin/index.ts:24` ghi "dưới 0,1 USD" là cũ: chọn 20 page tốn tới $0.12 | bảng giá actor |
| 1 lần tìm page, đo thật | $0.025 (10 page, ra 1 thẻ mới), 173 giây; lần mô tả hẹp ra 0 page, không tính tiền | lần bấm thật 25/12/2026 |
| 3 job mới nhất trên project gốc | $0 (20 page, ra 0), $0.02 (10 page, ra 2), $0.03 (10 page, ra 2); 93 đến 167 giây từ lúc bật tới lúc cất | lệnh `list` ngày 26/12/2026 |
| Dịch lý do | gpt-6-luna $0.1 vào, $0.5 ra mỗi 1 triệu token, tối đa 1500 token ra mỗi lần | `admin/index.ts:28, 184` |
| page-info, giá MEXC, ảnh graph.facebook.com | $0, không key | code |
| Supabase | gói Free | |

### 6.13 Chỗ không rõ và rủi ro

Không rõ trong code:
- Giới hạn thời gian chạy của Edge Function khi Facebook chậm (page-info đọc tối đa 5 page, nghỉ 4 giây giữa 2 page).
- Không có job dọn ảnh cũ trong Storage và dòng cũ của news_items, seen_posts.

Rủi ro nên biết khi dựng lại:
- sync-news coi run là hỏng khi đọc trạng thái Apify lỗi một lần (status rỗng), nên bài của run đó mất (mốc `onlyNewPosts` của actor đã tiến). admin thì chờ lần sau.
- `onlyNewPosts` lưu mốc theo (tài khoản Apify, page). Chạy thử cùng page bằng cùng token ở chỗ khác thì Radar mất bài của lần đó.
- Thiếu `APIFY_TOKEN` thì sync-news trả 500 mỗi giờ. Trang chính không báo gì; chỉ khung Cài đặt báo "Supabase chưa có APIFY_TOKEN...".
- admin không có mã: ai biết URL hàm đều thêm, ngừng, tìm được (CORS chỉ chặn trình duyệt, không chặn curl). Lớp chặn chi phí là trần 40 page và 5 lần tìm mỗi 24 giờ. Muốn khóa: gọi `check_admin_code` trong admin.
- Link sai mà vẫn qua bước kiểm thì page nằm ở trạng thái "chờ lần quét đầu" mãi.
- `remove` và `restore` so đúng chuỗi `page_url`, nên web phải gửi đúng `page_url` lấy từ `list`.

## 7. Giao diện


Bản nháp. Nguồn duy nhất: `radar/index.html` (944 dòng). Số dòng `Lxxx` trỏ vào file đó. Chỗ nào code không nói rõ thì ghi "(không rõ trong code)". Chỗ nào là suy ra từ code (không viết thẳng ra) thì ghi "(suy ra)".

### 7.0 Tóm tắt kỹ thuật

- Một file `index.html`, không build, không framework. CSS nằm trong một thẻ `<style>`, JS nằm trong một IIFE `(() => { ... })()` ở cuối `<body>`.
- Thứ duy nhất tải từ ngoài: font Google `Be Vietnam Pro`. Logo page và ảnh đầu của bài thường là link trong Supabase Storage (ảnh đầu chỉ khi tải lên được). Ảnh thứ 2 trở đi trong `images` là link Facebook gốc, có thể hết hạn sau vài ngày.
- Dữ liệu đọc từ Supabase REST (PostgREST) bằng publishable key. Thao tác sửa danh sách page đi qua một Edge Function tên `admin`.
- Chỉ có giao diện sáng. Không có dark mode, không có `prefers-color-scheme`.
- `<html lang="vi">`, `<meta charset="utf-8">`, `<meta name="viewport" content="width=device-width, initial-scale=1">`.
- `<title>`: `Radar tin BTC: Nghiên AI × MEXC Foundation` (L6).
- `<meta name="description">`: `Tin Bitcoin mới nhất từ các page crypto tiếng Việt, AI đọc và giữ lại mỗi giờ. Giá BTC, MX từ MEXC.` (L7).
- Footer có link `promo/#auto` ("Xem video demo"). Trang `promo/` không nằm trong file này (không rõ trong code).

### 7.1 Cấu trúc trang

#### 7.1.1 Thứ tự từ trên xuống

```
a.skip "Bỏ qua, tới danh sách tin"  (ẩn, hiện khi Tab)
header.bar (sticky)
  lockup: wordmark "Nghiên" + dấu "×" + "MEXC Foundation"
  span.name "Radar tin BTC"
  span.sp (khoảng trống đẩy nút sang phải)
  button#pagesBtn  "Danh sách page"
  button#setBtn    "Cài đặt"
  button#refreshBtn.primary "Làm mới"
main
  section.sum         h1 "<số> tin mới về BTC" + p#sumLine
  div#banner          thanh báo tin mới / lỗi (ẩn mặc định)
  section.tiles       3 ô giá
  p#pNote             nguồn giá + giờ
  section.srcs        "Nguồn tin": dải chip page cuộn ngang
  section.tools       chip loại tin, ô tìm, chọn page, chọn khoảng thời gian
  section#feed.grid   lưới card tin
footer                2 đoạn chữ
div#scrim             nền mờ cho khung trượt
aside#drawer          khung "Page đang theo dõi"
aside#setDrawer.wide  khung "Cài đặt nguồn tin"
div#toast             thông báo nổi
```

#### 7.1.2 Điểm gãy (breakpoint), lấy đúng từ CSS

| Bề ngang | Lưới card | Thay đổi khác |
|---|---|---|
| > 1060px | 3 cột | bản desktop |
| 721 đến 1060px | 2 cột (`@media (max-width:1060px)`, L220) | còn lại như desktop |
| <= 720px | 1 cột (`@media (max-width:720px)`, L221-253) | header 60px, ẩn chữ trên nút header, ẩn "Radar tin BTC", ô giá thu nhỏ, ô tìm full ngang, 2 select mỗi cái nửa ngang |

Thêm `@media (prefers-reduced-motion:reduce)` (L254): tắt hết transition và animation.

#### 7.1.3 Wireframe desktop (> 1060px)

```
+----------------------------------------------------------------------------------------+
| Nghiên/|| × MEXC Foundation | Radar tin BTC          [= Danh sách page][* Cài đặt][@ Làm mới] |  header 68px, sticky
+----------------------------------------------------------------------------------------+
  (main: max-width 1320px, padding 22px 28px 80px)

  42 tin mới về BTC   Tin 7 ngày qua. Trong 7 ngày, AI đọc 1.234 bài từ 12 page. Quét lần cuối lúc 14:00 26/12, lần sau khoảng 15:00.

  +--------------------------------------------------------------------------------+
  | Có 3 tin mới.                                                      [Xem tin mới] |  banner (chỉ khi cần)
  +--------------------------------------------------------------------------------+

  +--------------------------+ +--------------------------+ +--------------------------+
  | BTC/USDT giá trên MEXC   | | Khối lượng 24h BTC/USDT  | | MX/USDT giá trên MEXC    |
  | 95.432 USDT              | | 1,23 tỷ USDT             | | 2,345 USDT               |
  | +1,20% trong 24 giờ      | | Giá trị giao dịch trên MEXC | | -0,50% trong 24 giờ   |
  +--------------------------+ +--------------------------+ +--------------------------+
  Giá: MEXC API, lúc 14:00 26/12. Cập nhật cùng lúc với tin, mỗi giờ một lần.

  Nguồn tin  12 page, tổng 1,2 triệu người theo dõi, khoảng 40 bài mỗi ngày.
  ((o) Page A    ) ((o) Page B    ) ((o) Page C    ) ... (Xem chi tiết 12 page)   -> cuộn ngang
  (    120 nghìn theo dõi, 3,5 bài/ngày)

  (Tất cả 42)(Tin 30)(Sự kiện 5)(Dự án 4)(Giá 3)        [Q Tìm trong tin…][Tất cả page v][7 ngày qua v]

  +-----------+ +-----------+ +-----------+
  |   card    | |   card    | |   card    |     gap 18px
  +-----------+ +-----------+ +-----------+
  +-----------+ +-----------+ +-----------+
  |   card    | |   card    | |   card    |
  +-----------+ +-----------+ +-----------+

  footer: đoạn giải thích + link "Xem video demo"
```

#### 7.1.4 Wireframe phone (<= 720px)

```
+--------------------------------------+
| Nghiên/|| × MEXC Foundation [=][*][@] |  header 60px, nút chỉ còn icon
+--------------------------------------+
 (main padding 16px 16px 64px)
 42 tin mới về BTC                          h1 24px
 Tin 7 ngày qua. Trong 7 ngày, AI đọc ...   tự xuống dòng
 +----------+ +----------+ +----------+     vẫn 3 cột, gap 8px
 |BTC/USDT  | |Khối lượng| |MX/USDT   |     nhãn cho phép xuống dòng
 |95.432    | |24h       | |2,345     |     số 19px, ẩn chữ "USDT" nhỏ
 |+1,20%    | |1,23 tỷ   | |-0,50%    |     ẩn " trong 24 giờ"
 |          | |BTC/USDT  | |          |
 +----------+ +----------+ +----------+
 Giá: MEXC API, lúc 14:00 26/12. ...
 Nguồn tin  12 page, tổng ...
 ((o) Page A)((o) Page B)(...)  -> cuộn ngang
 (Tất cả 42)(Tin 30)(Sự kiện 5)
 (Dự án 4)(Giá 3)                           chip tự xuống dòng
 [Q Tìm trong tin…                    ]     100% ngang
 [Tất cả page   v] [7 ngày qua     v]       mỗi ô calc(50% - 5px)
 +--------------------------------------+
 | card (1 cột), nút < > ảnh luôn hiện  |
 +--------------------------------------+
 ...
 footer (padding 0 16px 28px)
```

#### 7.1.5 Wireframe card tin

```
+----------------------------------+
| (Tin)(Mới)                       |  .badge góc trên trái
|  [<]      ảnh 16:10        [>]   |  .media, ảnh trượt ngang, snap
|            (==) o o              |  .dots (chỉ khi >= 2 ảnh)
+----------------------------------+
| Tiêu đề bài (h2 17px, 700)       |
| (logo20) Tên page   3 giờ trước, 11:20 26/12 |
| Thân bài, tối đa 3 dòng rồi cắt…  |
| [Mở bài gốc] [Chép link]   Xem thêm |
+----------------------------------+
Bài không có ảnh: vùng 16:10 là "card chữ" (nền gradient xanh nhạt, tiêu đề 19px, tối đa 5 dòng, canh đáy).
```

#### 7.1.6 Wireframe khung trượt (drawer)

```
                       +-----------------------------------------+
  nền mờ (scrim)       | Page đang theo dõi  [Sửa danh sách][Đóng] |  .hd
  bấm vào để đóng      +-----------------------------------------+
                       | (logo56) Tên page                       |  .pcard
                       |          Tin tức, TP. Hồ Chí Minh       |
                       |          12.345      2,5        7       |  .stats 3 cột
                       |          người theo  bài mỗi    tin BTC |
                       |          dõi         ngày       7 ngày  |
                       |          Giới thiệu page, 3 dòng…       |
                       |          bài mới nhất 2 giờ trước       |
                       |          [Mở page][Xem tin của page]    |
                       +-----------------------------------------+
  rộng min(460px, 100vw); khung Cài đặt rộng min(560px, 100vw), trượt từ phải
```

### 7.2 Design tokens

#### 7.2.1 Màu (`:root`, L12-18)

| Token | Giá trị | Dùng cho |
|---|---|---|
| `--bg` | `#F5F6F8` | nền trang |
| `--paper` | `#FFFFFF` | nền card, ô, nút, drawer |
| `--ink` | `#17191D` | chữ chính, nền toast, nền chip loại đang chọn |
| `--muted` | `#5B626D` | chữ phụ |
| `--line` | `#E3E6EB` | viền, đường kẻ |
| `--mexc` | `#1463FF` | màu nhấn: số giá, nút chính, focus ring |
| `--mexc-ink` | `#0B3FB3` | chữ xanh đậm (banner, badge, link, "Xem thêm") |
| `--tint` | `#EAF1FF` | nền xanh nhạt (banner, avatar chữ, chip chọn, focus shadow) |
| `--tint-line` | `#C9DAFF` | viền của các khối nền tint |
| `--nghien` | `#FA633E` | màu wordmark "Nghiên", nền badge "Mới" |
| `--up` | `#0A7A3D` | % tăng, thông báo ok |
| `--down` | `#C62828` | % giảm, thông báo lỗi |
| `--warn` | `#8A5A00` | chữ banner lỗi, notice |
| `--warn-bg` | `#FFF6E0` | nền banner lỗi, notice |
| `--ease` | `cubic-bezier(0.23,1,0.32,1)` | đường cong chung |
| `--r` | `16px` | bo góc ô giá |

Màu viết thẳng trong CSS (không qua token):

| Giá trị | Chỗ dùng |
|---|---|
| `#8B919B` | dấu "×" trong lockup |
| `#C9CED6` | viền nút và chip khi hover; số đếm trong chip loại đang chọn |
| `#0F55E0` | nền nút chính khi hover |
| `rgba(245,246,248,.94)` | nền header (kèm blur) |
| `#EEF0F3` | nền vùng ảnh card, nền ảnh logo |
| `#F7FAFF` | điểm cuối gradient của card chữ |
| `#33373E` | thân bài trên card, intro page |
| `#F0D9A6` | viền banner lỗi và notice |
| `#ECEEF2`, `#F6F7F9` | gradient skeleton |
| `rgba(15,20,30,.36)` | scrim |
| `rgba(255,255,255,.95)` | nút < > trên ảnh, nền badge |
| `rgba(255,255,255,.6)` | chấm (dots) chưa chọn |
| `#fff` | chữ trên nút chính, toast, chip chọn, badge "Mới"; chấm đang chọn |

Dark mode: không có.

#### 7.2.2 Font

- Family: `"Be Vietnam Pro", system-ui, sans-serif` (L20), áp cho `html, body`. Nút và ô nhập kế thừa (`font: inherit; color: inherit`, L23).
- Tải từ Google Fonts (L8-10):
  - `<link rel="preconnect" href="https://fonts.googleapis.com">`
  - `<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>`
  - `https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&display=swap`
- Weight dùng: 400, 500, 600, 700, 800.
- `-webkit-font-smoothing: antialiased`.
- Số trong giá, đếm, giờ dùng `font-variant-numeric: tabular-nums`.

#### 7.2.3 Cỡ chữ (desktop, rồi phone nếu khác)

| Chỗ | Cỡ / weight / khác |
|---|---|
| lockup header | 19px (phone 14.5px), line-height 1, letter-spacing -.02em |
| "Radar tin BTC" | 15px 700 |
| nút `.btn` | 14.5px 600 |
| h1 tóm tắt | 30px 800, letter-spacing -.02em (phone 24px) |
| dòng tóm tắt `#sumLine` | 14.5px, màu muted, `b` màu ink 700 |
| banner | 14.5px 600 |
| nhãn ô giá | 13.5px 600 (phone 12px) |
| số ô giá | 28px 800, letter-spacing -.02em (phone 19px); `small` "USDT" 14px 600 (phone ẩn) |
| dòng phụ ô giá | 13.5px (phone 12px) |
| ghi chú giá `.pnote` | 12.5px |
| tiêu đề "Nguồn tin" | 16px 700; mô tả 13.5px |
| chip nguồn: tên / dòng nhỏ | 14px 700 / 12.5px |
| chip loại tin | 14px 600, số đếm 500 |
| ô tìm, select | 14.5px (select 500) |
| card chữ | 19px 700, line-height 1.35, letter-spacing -.01em |
| badge | 12.5px 700 |
| tiêu đề card h2 | 17px 700, line-height 1.38, letter-spacing -.01em |
| meta card | 13.5px |
| thân bài card | 14px, line-height 1.55 |
| nút trong card | 14px |
| trạng thái rỗng | h3 18px, p 14.5px |
| tiêu đề drawer h2 | 18px |
| pcard h3 / sub | 15.5px 700 line-height 1.35 / 13px |
| số `.stats` | 17px 800 (phone 16px); nhãn 12.5px (phone 12px) |
| intro page | 13.5px, line-height 1.5 |
| dòng `.prow` h3 / p / cnt | 15px 700 / 13px line-height 1.45 / 13px 700 |
| tag "Chờ lần quét đầu" | 12px 700 |
| mục cài đặt h3 / hint | 16px 700 / 13.5px line-height 1.5 |
| ô nhập `.txt` | 16px (đủ to để iOS không zoom) |
| `.msg`, `.notice` | 13.5px line-height 1.45 |
| `.progress` | 14px 600 line-height 1.45, `span` 400 |
| toast | 14.5px 600 |
| footer | 13px line-height 1.6, link 600 |

#### 7.2.4 Bo góc

| Giá trị | Chỗ |
|---|---|
| 999px | chip loại tin, chip nguồn, badge, tag |
| 50% | avatar, logo, nút < > ảnh, chấm |
| 3px | chấm đang chọn (dài 16px) |
| 18px | card, trạng thái rỗng, skeleton |
| 16px (`--r`) | ô giá |
| 14px | banner |
| 12px | `.btn`, ô tìm, select, `.txt`, toast, notice, progress |
| 10px | skip link, vòng focus |

#### 7.2.5 Khoảng cách chính

| Chỗ | Giá trị |
|---|---|
| header `.in` | max-width 1320px, cao 68px, padding 0 28px, gap 16px. Phone: cao 60px, padding 0 16px, gap 6px |
| `main` | max-width 1320px, margin 0 auto, padding 22px 28px 80px. Phone 16px 16px 64px |
| `.sum` | gap 6px 18px, margin-bottom 16px |
| `.banner` | padding 12px 16px, gap 12px, margin-bottom 16px |
| `.tiles` | gap 14px (phone 8px); ô padding 13px 18px (phone 10px 12px) |
| `.pnote` | margin 8px 2px 22px |
| `.srcs` | margin-bottom 20px; `.srchd` gap 12px, margin-bottom 10px; `.srow` gap 10px, padding 2px 2px 8px |
| `.tools` | gap 10px, margin-bottom 18px; `.kinds` gap 8px |
| `.grid` | gap 18px |
| card `.body` | padding 15px 18px 16px, gap 8px |
| drawer `.hd` | padding 18px 20px, gap 12px; `.list` padding 8px 20px 24px |
| `.pcard` | padding 16px 0, gap 14px (phone 12px) |
| `.prow` | padding 14px 0, gap 12px |
| `.sec` (cài đặt) | padding 18px 0 |
| footer | max-width 1320px, padding 0 28px 32px (phone 0 16px 28px) |

#### 7.2.6 Bóng đổ

| Chỗ | Giá trị |
|---|---|
| card | `0 1px 2px rgba(20,30,50,.04), 0 18px 40px -26px rgba(30,50,90,.28)` |
| nút < > ảnh | `0 2px 10px -2px rgba(20,30,50,.35)` |
| badge | `0 2px 8px -2px rgba(20,30,50,.25)` |
| chấm | `0 0 0 1px rgba(0,0,0,.12)` |
| logo | `0 0 0 1px rgba(20,30,50,.08)` |
| drawer đang mở | `-20px 0 60px -30px rgba(20,30,50,.5)` |
| focus ô tìm, ô nhập | `0 0 0 3px var(--tint)` |

Header: `backdrop-filter: saturate(1.4) blur(8px)`, viền dưới 1px `--line`.

#### 7.2.7 Chuyển động

| Chỗ | Thuộc tính | Thời gian / easing |
|---|---|---|
| `.btn` | background, border-color | .15s (mặc định ease) |
| `.btn:active` | `transform: scale(.97)` | .12s `var(--ease)` |
| nút Làm mới đang chạy (`.btn.spin svg`) | xoay 360° | .8s linear infinite |
| icon trong `.progress` | xoay 360° | .9s linear infinite |
| skeleton `.sk` | `background-position` tới `-200% 0` | 1.2s linear infinite |
| nút < > ảnh | opacity | .2s |
| chip nguồn | border-color, background | .15s |
| scrim | opacity 0 -> 1 | .25s `var(--ease)` |
| drawer | `translateX(100%)` -> `none` | .32s `var(--ease)`; khi đóng, `visibility` đổi sau .32s |
| toast | opacity .2s; transform `translate(-50%,20px)` -> `translate(-50%,0)` .25s `var(--ease)` | |
| cuộn | trượt ảnh, nút "Xem tin mới", "Xem tin của page" dùng `behavior:'smooth'` trong JS | |

### 7.3 Thành phần

Mọi chuỗi từ dữ liệu đều qua hàm `esc()` (thay `& < > " '` bằng entity) trước khi chèn bằng `innerHTML` (L421).

#### 7.3.1 Skip link

- `<a class="skip" href="#feed">Bỏ qua, tới danh sách tin</a>`.
- Ẩn ở `left:-999px; top:8px`, khi focus thì `left:8px`. Nền paper, padding 10px 14px, bo 10px, z-index 50.

#### 7.3.2 Header (`header.bar`)

- `position: sticky; top:0; z-index:20`.
- Lockup (L261-264), `aria-label="Nghiên AI × MEXC Foundation"`:
  - `.wm`: chữ "Nghiên" (700, màu `--nghien`) liền sau là SVG mark, `viewBox="0 0 66 48"`, `aria-hidden="true"`, fill `currentColor`, cao `.74em`, `translateY(.02em)`:
    `<polygon points="0,48 19,0 33,0 14,48"/><rect x="25" y="0" width="14" height="48"/><rect x="51" y="0" width="14" height="48"/>`
  - `.x`: "×", màu `#8B919B`, weight 400, cỡ `.78em`.
  - `.mexc`: "MEXC Foundation", màu `--mexc`, weight 800, letter-spacing -.015em.
  - Khoảng giữa các phần: `gap:.3em`; giữa chữ và mark: `gap:.1em`.
- `.name` "Radar tin BTC": viền trái 1px, padding-left 16px. Phone: ẩn.
- 3 nút, mỗi nút: icon SVG 17x17 (`aria-hidden`) + `<span class="hide-sm">` chữ (phone ẩn chữ, chỉ còn icon):

| id | Chữ | aria | Icon (viewBox 0 0 20 20, fill none, stroke currentColor) | Bấm |
|---|---|---|---|---|
| `pagesBtn` | Danh sách page | `aria-haspopup="dialog" aria-label="Danh sách page"` | stroke-width 1.8, `M3 5h14M3 10h14M3 15h9` | mở drawer page |
| `setBtn` | Cài đặt | `aria-haspopup="dialog" aria-label="Cài đặt"` | stroke-width 1.7, `<circle cx="10" cy="10" r="2.6"/>` + `M10 2.5v2.1M10 15.4v2.1M2.5 10h2.1M15.4 10h2.1M4.7 4.7l1.5 1.5M13.8 13.8l1.5 1.5M4.7 15.3l1.5-1.5M13.8 6.2l1.5-1.5` | mở Cài đặt |
| `refreshBtn` (`.primary`) | Làm mới | `aria-label="Làm mới"` | stroke-width 1.9, `M16.5 10a6.5 6.5 0 1 1-1.9-4.6M16.5 3.5v3.6h-3.6` | làm mới tay |

- Kiểu `.btn`: `inline-flex`, gap 8px, min-height 40px, padding 0 14px (phone 0 10px), bo 12px, viền 1px `--line`, nền paper, `white-space:nowrap`. Hover: viền `#C9CED6`. `[disabled]`: opacity .6, cursor `progress`. `.primary`: nền và viền `--mexc`, chữ trắng, hover nền `#0F55E0`.

#### 7.3.3 Dòng tóm tắt (`section.sum`, `aria-live="polite"`)

- `h1#title`: `<b id="keptN">N</b> tin mới về BTC`. N = số tin đang hiện sau mọi bộ lọc. Số N màu `--mexc`. Lúc đầu là `0`.
- `p#sumLine`: lúc đầu `Đang tải tin…`. Sau khi tải (L507-508):
  `Tin {nhãn} qua. Trong 7 ngày, AI đọc <b>{posts_read_7d}</b> bài từ <b>{pages}</b> page. ` rồi nếu có `last_sync`: `Quét lần cuối lúc <b>{HH:mm dd/MM}</b>, lần sau khoảng <b>{HH:mm}</b>.`
  - `{nhãn}` theo khoảng thời gian: 1 = `24 giờ`, 3 = `3 ngày`, 7 = `7 ngày`, 30 = `30 ngày`.
  - `{posts_read_7d}` lấy `stats.posts_read_7d || 0`, định dạng số `vi-VN`.
  - `{pages}` lấy `stats.pages`, không có thì số page đã tải.
  - "lần sau khoảng": đầu giờ kế tiếp tính theo đồng hồ máy người xem (`setMinutes(0,0,0)` rồi `+1` giờ), in theo giờ Việt Nam. Trang giả định lần quét chạy mỗi giờ đúng phút 0.
- Lỗi tải lần đầu: `Không tải được tin.`

#### 7.3.4 Banner (`#banner`, `role="status"`)

- Ẩn (`display:none`) cho tới khi có class `show` (`display:flex`).
- Chữ ở `#bannerText`, nút `#bannerBtn` (`.btn`, min-height 36px, `margin-left:auto`). Không có chữ nút thì nút ẩn.
- Hai kiểu:
  - Tin mới (nền `--tint`, viền `--tint-line`, chữ `--mexc-ink`): `Có {n} tin mới.` + nút `Xem tin mới`.
  - Lỗi (class `err`: nền `--warn-bg`, viền `#F0D9A6`, chữ `--warn`): `Không tải được tin mới. Bấm "Làm mới" để thử lại.`, không có nút.
- Bấm `Xem tin mới`: nếu có dữ liệu chờ (`state.pendingNew.items`) thì áp vào state và vẽ lại toàn trang; ẩn banner; cuộn lên đầu trang (smooth).

#### 7.3.5 Ô giá (`section.tiles`, `aria-label="Giá trên MEXC"`)

- Lưới 3 cột bằng nhau ở mọi bề ngang (`repeat(3,minmax(0,1fr))`).
- Ô: nền paper, viền 1px, bo 16px.
- Nội dung (L294-296). Class `.lx` = chữ dài, phone ẩn. Class `.sm-only` = chỉ hiện ở phone.

| Ô | Nhãn | Số (id) | Dòng phụ |
|---|---|---|---|
| 1 | `<b>BTC/USDT</b>` + `.lx` " giá trên MEXC" | `#pBtc`: `fmtPrice(BTCUSDT.last_price)` + `<small>USDT</small>` | `#pBtcSub`: % đổi 24h |
| 2 | "Khối lượng 24h" + `.lx` " <b>BTC/USDT</b>" | `#pVol`: `fmtBig(BTCUSDT.quote_volume)` + `<small>USDT</small>` | `.lx` "Giá trị giao dịch trên MEXC", `.sm-only` "BTC/USDT" |
| 3 | `<b>MX/USDT</b>` + `.lx` " giá trên MEXC" | `#pMx`: `fmtPrice(MXUSDT.last_price)` + `<small>USDT</small>` | `#pMxSub`: % đổi 24h |

- Trước khi có dữ liệu: số là `…`, dòng phụ là `&nbsp;`. Không có dòng `BTCUSDT` hay `MXUSDT` thì ô đó giữ nguyên `…`.
- % đổi: `pct(Number(change_pct) / 100)`. Hàm nhân lại 100, nên trên màn hình là đúng số `change_pct` kèm `%`. Cột `change_pct` phải lưu theo đơn vị phần trăm, ví dụ `1.2` là 1,2% (suy ra). Dạng: `<span class="up|down">{+|−}{2 số lẻ}%</span><span class="lx"> trong 24 giờ</span>`. Dấu âm là ký tự `−` (U+2212). `>= 0` là `up` (xanh lá, 700), còn lại `down` (đỏ, 700).
- Nhãn ô: `nowrap` + ellipsis. Phone: cho xuống dòng, line-height 1.3.
- `#pNote` (`.pnote`): lúc đầu `Giá: MEXC API.`; có giá BTC thì `Giá: MEXC API, lúc {HH:mm dd/MM của BTCUSDT.at}. Cập nhật cùng lúc với tin, mỗi giờ một lần.`

#### 7.3.6 Dải "Nguồn tin" (`section.srcs`)

- `h2#srcTitle` "Nguồn tin" + `p#srcSum`: `{số page} page, tổng {short(tổng followers)} người theo dõi, khoảng {tổng posts_per_day, làm tròn 0 số lẻ} bài mỗi ngày.` Không có page thì rỗng.
- `#srcRow` (`role="group" aria-label="Lọc tin theo page"`): hàng chip cuộn ngang (`overflow-x:auto`, `scrollbar-width:thin`, `scroll-snap-type:x proximity`).
- Mỗi chip `button.schip` (`data-page="{page_url}"`, `aria-pressed`, `data-testid="source-chip"`):
  - avatar cỡ `sm` (34px) + `<b>{tên}</b>` (max-width 200px, ellipsis) + `<small>{short(followers)} theo dõi, {posts_per_day 0-1 số lẻ hoặc 0} bài/ngày</small>`.
  - Kiểu: min-height 56px, padding 8px 14px 8px 8px, bo 999px. Đang chọn: viền `--mexc`, nền `--tint`, chữ nhỏ `--mexc-ink`.
  - Bấm: chọn lọc theo page này; bấm lại page đang chọn thì bỏ lọc.
- Chip cuối `button.schip.all#srcAll` (`data-testid="source-all"`): `Xem chi tiết {n} page`, chữ 14px 600 `--mexc-ink`, padding 8px 16px. Bấm: mở drawer page.
- Thứ tự page: số tin trong 7 ngày giảm dần, bằng nhau thì followers giảm dần (`sortedPages`, L642-645).

#### 7.3.7 Thanh lọc (`section.tools`, `aria-label="Lọc tin"`)

1. Chip loại tin `#kinds` (`role="group" aria-label="Loại tin"`):
   - `Tất cả` (value `''`) rồi 4 loại theo mảng `KINDS` (L418): `tin` = `Tin`, `sự kiện` = `Sự kiện`, `dự án` = `Dự án`, `giá` = `Giá`. Giá trị bên trái phải khớp đúng cột `news_items.kind`.
   - Mỗi chip: `{nhãn}<span>{số}</span>`, `aria-pressed`, `data-kind`, `data-testid="kind-{kind hoặc all}"`.
   - Số đếm = tin khớp mọi bộ lọc trừ bộ lọc loại.
   - Kiểu: min-height 38px, padding 0 14px, bo 999px. Đang chọn: nền và viền `--ink`, chữ trắng, số `#C9CED6`. Không có transition.
2. `span.sp` co giãn (phone ẩn).
3. Ô tìm `label.field[for=q]`: icon kính lúp 16px (`<circle cx="9" cy="9" r="6"/>` + `M14 14l4 4`, stroke 1.8, màu muted), nhãn ẩn "Tìm trong tin", `<input id="q" type="search" placeholder="Tìm trong tin…" autocomplete="off">`, rộng 200px (phone: ô `flex:1 1 100%`, input 100%). Focus: viền `--mexc` + bóng `0 0 0 3px var(--tint)`. Gõ: chờ 180ms rồi lọc.
4. `select#pageSel` (nhãn ẩn "Lọc theo page"): option đầu `Tất cả page` (value `''`), rồi mỗi page theo thứ tự API trả (followers giảm dần): `{tên} ({số tin trong khoảng đang chọn})`, số 0 thì bỏ ngoặc. Value là `page_url`.
5. `select#rangeSel` (nhãn ẩn "Khoảng thời gian"): `1` = `24 giờ qua`, `3` = `3 ngày qua`, `7` = `7 ngày qua` (mặc định), `30` = `30 ngày qua`.
- Kiểu select: min-height 40px, padding 0 34px 0 12px, bo 12px, `appearance:none`, mũi tên là SVG data URI 12x8 (`M1 1l5 5 5-5`, stroke `#5B626D`, width 1.6) đặt `right 12px center`, max-width 240px. Phone: `width: calc(50% - 5px)`.

#### 7.3.8 Lưới tin và card (`section#feed.grid`, `aria-label="Tin về BTC"`)

- Lúc đầu `aria-busy="true"` và 3 skeleton `div.sk` (min-height 340px, bo 18px, gradient `90deg, #ECEEF2 0%, #F6F7F9 50%, #ECEEF2 100%`, `background-size:200% 100%`, chạy 1.2s). Vẽ xong thì `aria-busy="false"`.
- Mỗi tin là `article.card` (`data-id="{post_id}"`), flex dọc, nền paper, bo 18px, viền 1px, bóng như mục 7.2.6.

Vùng ảnh `.media` (tỉ lệ 16/10, nền `#EEF0F3`):
- Danh sách ảnh (`slidesOf`, L526-530): `[image, ...images.slice(1)]`, bỏ rỗng và bỏ trùng, tối đa 6. Phần tử `images[0]` bị bỏ qua vì trang coi nó trùng với `image` (suy ra).
- Có ảnh: `div.track` (`tabindex="-1"`, flex, `overflow-x:auto`, `scroll-snap-type:x mandatory`, ẩn thanh cuộn, `overscroll-behavior-x:contain`). Mỗi `img`: rộng 100%, `object-fit:cover`, `scroll-snap-align:start`, `loading="lazy" decoding="async" referrerpolicy="no-referrer"`. Alt ảnh đầu: `Ảnh bài: {tiêu đề}`; ảnh thứ i: `Ảnh {i} của bài`.
- Nút `button.nav.prev` (`aria-label="Ảnh trước"`, lúc đầu ẩn) và `button.nav.next` (`aria-label="Ảnh sau"`, ẩn nếu chỉ 1 ảnh): tròn 36px, giữa theo chiều dọc, cách mép 10px, nền trắng .95, icon 16px (`M10 3L5 8l5 5` và `M6 3l5 5-5 5`, stroke 2). Opacity 0, hiện khi hover vùng ảnh hoặc khi focus; phone luôn hiện. Bấm: cuộn 1 bề ngang ảnh, smooth.
- Chấm `.dots` (`aria-hidden`, chỉ khi >= 2 ảnh): chấm 6x6, chấm đang chọn trắng, dài 16px, bo 3px. Cách đáy 10px, giữa.
- Khi cuộn: chỉ số ảnh = `round(scrollLeft / clientWidth)`, cập nhật chấm, ẩn nút trước ở ảnh đầu, ẩn nút sau ở ảnh cuối (chạy trong `requestAnimationFrame`).
- Ảnh lỗi (link Facebook hết hạn): bỏ ảnh đó, vẽ lại chấm; hết ảnh thì thay `track` bằng card chữ dùng tiêu đề h2 và gỡ 2 nút (L599-610).
- Không có ảnh: `div.textcard` chứa `<span>{tiêu đề}</span>`: nền `linear-gradient(160deg, var(--tint) 0%, #F7FAFF 70%)`, canh đáy, padding 22px, chữ `--mexc-ink`, cắt 5 dòng.
- Badge `.badge` (góc trên trái, cách 12px): `<b>{nhãn loại}</b>` (nhãn từ `KINDS`, không khớp thì `Tin`) và nếu là tin mới với người xem thì thêm `<b class="new">Mới</b>` (nền `--nghien`, chữ trắng).
  - "Mới" = `posted_at` sau thời điểm lưu trong `localStorage['radar-btc-seen']`. Giá trị này đọc một lần lúc tải trang và được ghi `Date.now()` khi sự kiện `pagehide` chạy. Lần đầu vào (chưa có giá trị) thì không tin nào có "Mới".

Phần chữ `.body`:
- `h2`: `headline`, không có thì 90 ký tự đầu của `text`.
- `.meta`:
  - Link tới `page_url` (tab mới, `rel="noopener"`), chữ 600 màu ink, hover gạch chân. Nếu page đó có `logo_url` trong danh sách page thì có logo `xs` (20px) trước tên. Tên là `page_name` của tin, không có thì `Page`.
  - `<time datetime="{posted_at}" title="{HH:mm dd/MM}">{x trước}, {HH:mm dd/MM}</time>`.
- Thân bài `p.text#t-{post_id}` (`bodyText`, L533-539): nếu headline có và không kết thúc bằng `…`, và headline nằm trong `text` ở vị trí 0 đến 12, thì bỏ đoạn headline khỏi thân và bỏ các ký tự đầu khớp `/^[\s.!?…:;,–-]+/`. Còn lại giữ nguyên `text`. `white-space:pre-line`, cắt 3 dòng. Thân rỗng thì không có thẻ này.
- `.acts` (dính đáy card bằng `margin-top:auto`):
  - `a.btn` `Mở bài gốc` tới `post_url` (tab mới). Không có link thì `#`.
  - `button.btn` `Chép link` (`data-copy="{post_url}"`). Bấm: `navigator.clipboard.writeText`, xong thì toast `Đã chép link bài`; lỗi thì `window.prompt('Chép link này:', link)`.
  - Nếu thân bài dài hơn 160 ký tự: `button.more` `Xem thêm` (`aria-expanded="false"`, `aria-controls="t-{post_id}"`), không viền không nền, chữ `--mexc-ink` 600. Bấm: thêm hoặc bỏ class `open` trên card (thân hiện đủ), chữ đổi thành `Thu gọn` / `Xem thêm`, cập nhật `aria-expanded`.
- Thứ tự card: theo API, `posted_at` giảm dần.

#### 7.3.9 Trạng thái rỗng, đang tải, lỗi (trong `#feed`)

Khối `.empty`: chiếm hết hàng, canh giữa, padding 56px 20px, nền paper, viền 1px nét đứt, bo 18px.

| Khi | h3 | p | Nút |
|---|---|---|---|
| Đang tải lần đầu | 3 skeleton | | |
| Không có tin, đang có bộ lọc (loại, page hoặc chữ tìm) | `Không có tin nào khớp bộ lọc` | `Bỏ bớt bộ lọc hoặc chọn khoảng thời gian dài hơn.` | `Xóa bộ lọc` (`#clearBtn`): xóa loại, page, chữ tìm (giữ khoảng thời gian), vẽ lại |
| Không có tin, không lọc | `Chưa có tin BTC trong khoảng này` | `AI quét lại mỗi giờ. Chọn "30 ngày qua" để xem tin cũ hơn.` | không |
| Tải lần đầu lỗi | `Không tải được tin` | `Mạng chậm hoặc máy chủ chưa trả lời. Bấm "Làm mới" để thử lại.` | không (kèm banner lỗi) |
| Lỗi ở lần làm mới sau | giữ nội dung cũ | | chỉ hiện banner lỗi |

#### 7.3.10 Drawer "Page đang theo dõi" (`aside#drawer`)

- `role="dialog" aria-modal="true" aria-labelledby="drawerTitle"`, đóng thì `aria-hidden="true"` và `inert`.
- `.hd`: `h2#drawerTitle` `Page đang theo dõi`, nút `Sửa danh sách` (`#manageBtn`, mở Cài đặt), nút `Đóng` (`#drawerClose`).
- `#pageList`: mỗi page một `article.pcard`, thứ tự như dải Nguồn tin:
  - avatar `lg` (56px, phone 46px).
  - `h3` tên (`page_name`, không có thì lấy từ link, xem `slugOf` mục 7.4.6).
  - `p.sub`: `category_vi` (không có thì `category`) và tên thành phố, nối bằng `, `. Thành phố đổi sang tiếng Việt theo bảng `CITY` (L626): `Hanoi` = `Hà Nội`, `Ho Chi Minh City` = `TP. Hồ Chí Minh`, `Da Nang` = `Đà Nẵng`, `Haiphong` = `Hải Phòng`, `Can Tho` = `Cần Thơ`; khác thì giữ nguyên.
  - `.stats` 3 ô (desktop `repeat(3,max-content)` gap 6px 22px; phone 3 cột bằng nhau gap 6px 10px):
    - `{followers}` hoặc `?` / `người theo dõi`
    - `{posts_per_day, 0-1 số lẻ}` hoặc `0` / `bài mỗi ngày`
    - `{số tin 7 ngày}` / `tin BTC 7 ngày`. Số > 0 thì class `hot`, số màu `--mexc`.
  - `p.intro`: `intro`, không có thì `why_vi`. Cắt 3 dòng, `pre-line`.
  - `p.sub` (margin-top 8px): `bài mới nhất {x trước}` từ `last_post_at`, không có thì `chưa thấy bài trong 7 ngày`.
  - `.acts2`: `a.btn` `Mở page` (tab mới) và `button.btn` `Xem tin của page` (`data-only`). Bấm nút sau: đóng drawer, lọc theo page đó, cuộn tới `#feed` (smooth, `block:'start'`).

#### 7.3.11 Mở và đóng drawer (L770-794)

- Mở (`openDrawer(id, focusEl)`):
  1. Drawer đó đang mở thì thôi.
  2. Drawer khác đang mở thì đóng nó mà giữ scrim; không thì nhớ phần tử đang focus.
  3. Bỏ `inert`, đặt `aria-hidden="false"`, thêm class `show` cho drawer và scrim, khóa cuộn trang (`body.style.overflow='hidden'`).
  4. Sau 50ms focus vào phần tử chỉ định, mặc định là nút cuối trong `.hd` (nút `Đóng`).
- Đóng (`closeDrawer`): bỏ `show`, đặt lại `aria-hidden="true"` và `inert`, tắt scrim, mở lại cuộn, nếu hash là `#cai-dat` thì xóa hash (`history.replaceState`), trả focus về phần tử đã nhớ.
- Cách đóng: nút `Đóng`, phím `Escape`, bấm scrim. Bấm scrim chỉ có tác dụng khi đã mở quá 400ms (chống cú bấm đúp vào nút mở rơi xuống scrim).
- Không có bẫy focus (focus trap) trong drawer (không có trong code).
- Kiểu: scrim `position:fixed; inset:0`, z-index 30. Drawer `position:fixed; top:0; right:0; bottom:0`, z-index 31, flex dọc, `.list` có `overflow:auto`.

#### 7.3.12 Toast (`#toast`, `role="status" aria-live="polite"`)

- Cố định giữa đáy (`left:50%; bottom:24px`), nền `--ink`, chữ trắng, padding 11px 18px, bo 12px, z-index 40, `pointer-events:none`.
- Hiện 2400ms rồi ẩn. Toast mới thay chữ và đếm lại từ đầu.
- Các chữ toast: `Có {n} tin mới`, `Đã làm mới lúc {HH:mm}. Chưa có tin mới.`, `Đã chép link bài`, `message` server trả sau thao tác cài đặt (không có thì `Đã lưu`), chữ lỗi của thao tác.

#### 7.3.13 Footer

- Đoạn 1: `AI đọc bài từ các page crypto tiếng Việt mỗi giờ và chỉ giữ tin về Bitcoin. Tiêu đề là câu đầu của bài, bấm "Mở bài gốc" để đọc bản đầy đủ. Thông tin tham khảo, không phải lời khuyến nghị tài chính.`
- Đoạn 2: link `Xem video demo` tới `promo/#auto` (màu `--mexc-ink`, 600).

### 7.4 Tải dữ liệu

#### 7.4.1 Hằng số (L413-418)

| Tên | Giá trị | Ý nghĩa |
|---|---|---|
| `SB` | `<SUPABASE_URL>` (dạng `https://<project-ref>.supabase.co`) | gốc mọi request |
| `KEY` | `<SUPABASE_PUBLISHABLE_KEY>` | key công khai, dạng `sb_publishable_...` |
| `AUTO_MS` | `5 * 60 * 1000` | tự làm mới mỗi 5 phút |
| `TZ` | `Asia/Ho_Chi_Minh` | múi giờ hiện ngày giờ |
| `KINDS` | `[['tin','Tin'],['sự kiện','Sự kiện'],['dự án','Dự án'],['giá','Giá']]` | loại tin |

Ghi chú trong code (L414): key công khai nằm trên trình duyệt là cố ý; RLS chỉ cho đọc tin đã giữ, giá, page và số liệu.

#### 7.4.2 Hàm `get(path, opt)` (L461-462)

- `fetch(SB + path)` với header `apikey: <SUPABASE_PUBLISHABLE_KEY>` và `Authorization: Bearer <SUPABASE_PUBLISHABLE_KEY>`, cộng header riêng của từng lệnh.
- Hết giờ sau 8000ms (`AbortSignal.timeout(8000)`).
- HTTP không ok thì ném lỗi `http {status}`. Ok thì trả `r.json()`.

#### 7.4.3 Hàm `load()`: 5 request chạy cùng lúc (`Promise.all`, L464-474)

`since` = bây giờ trừ 30 ngày, dạng ISO, có `encodeURIComponent`.

| # | Method + path | Query / body | Dùng ở |
|---|---|---|---|
| 1 | `GET /rest/v1/news_items` | `select=post_id,page_name,page_url,post_url,posted_at,image,images,headline,kind,text&keep=eq.true&posted_at=gte.{since}&order=posted_at.desc&limit=300` | card, đếm, lọc |
| 2 | `GET /rest/v1/prices` | `select=symbol,last_price,change_pct,quote_volume,at` | ô giá |
| 3 | `POST /rest/v1/rpc/news_stats` | header `Content-Type: application/json`, body `{}` | dòng tóm tắt |
| 4 | `GET /rest/v1/watch_pages` | `select=page_url,page_name,category,category_vi,why_vi,followers,logo_url,intro,city,talking_about&order=followers.desc.nullslast` | danh sách page |
| 5 | `POST /rest/v1/rpc/page_stats` | header `Content-Type: application/json`, body `{}`. Lỗi thì coi như `[]` | số liệu từng page |

- Request 1 đến 4 lỗi bất kỳ cái nào thì cả lần tải lỗi. Riêng request 5 lỗi thì bỏ qua.
- Ghép: mỗi dòng `watch_pages` được trộn thêm dòng `page_stats` có `page_url` bằng đúng chuỗi (`===`, không chuẩn hóa).
- `prices` đổi thành object theo `symbol`. Trang đọc `BTCUSDT` và `MXUSDT`.
- `news_stats` được đọc như một object (không phải mảng), với các trường `last_sync`, `posts_read_7d`, `pages` (suy ra: hàm SQL phải trả một object JSON).
- `page_stats` được đọc như mảng các dòng có `page_url`, `posts_per_day`, `last_post_at` (các trường khác nếu có thì bị trộn vào page nhưng không dùng).
- `talking_about` được lấy về nhưng không hiện ở đâu.

Trường nào hiện ở đâu:

| Bảng / hàm | Trường | Hiện ở |
|---|---|---|
| `news_items` | `post_id` | khóa card, so tin mới, id thân bài |
| | `page_name`, `page_url` | dòng meta card, đếm theo page, lọc page |
| | `post_url` | `Mở bài gốc`, `Chép link` |
| | `posted_at` | giờ trên card, lọc khoảng thời gian, badge "Mới" |
| | `image` (chuỗi), `images` (mảng chuỗi) | ảnh card |
| | `headline` | tiêu đề card, tìm chữ |
| | `kind` | badge loại, chip loại |
| | `text` | thân bài, tìm chữ |
| `prices` | `symbol`, `last_price`, `change_pct`, `quote_volume`, `at` | ô giá, `#pNote` |
| `news_stats` | `last_sync`, `posts_read_7d`, `pages` | `#sumLine` |
| `watch_pages` | `page_url`, `page_name`, `category`, `category_vi`, `why_vi`, `followers`, `logo_url`, `intro`, `city` | dải nguồn, drawer page, select page, logo trên card |
| `page_stats` | `posts_per_day`, `last_post_at` | chip nguồn, drawer page, `#srcSum` |

#### 7.4.4 Làm mới (`refresh(manual)`, L688-719)

1. Đang có một lần làm mới chạy (`busy`) thì bỏ qua.
2. Làm mới tay: nút `Làm mới` bị disable và icon xoay (class `spin`).
3. Gọi `load()`.
4. Tin mới = tin có `post_id` chưa có trong lần trước (lần tải đầu không tính).
5. Nếu có tin mới, làm mới tự động, và người xem đã cuộn quá 300px (`window.scrollY > 300`): không đổi card, giữ dữ liệu ở `state.pendingNew`, hiện banner `Có {n} tin mới.` + `Xem tin mới`.
6. Còn lại: áp dữ liệu, ẩn banner, vẽ lại hết. Làm mới tay thì toast `Có {n} tin mới` hoặc `Đã làm mới lúc {HH:mm}. Chưa có tin mới.`
7. Lỗi: xem mục 7.3.9.
8. Cuối cùng: bỏ `busy`, bật lại nút, tắt xoay.

Khi nào gọi:
- Lúc tải trang: `refresh(false)`.
- Mỗi 5 phút (`setInterval`) nếu tab đang hiện (`!document.hidden`).
- Khi quay lại tab (`visibilitychange`, tab hiện và đã tải lần đầu).
- Bấm `Làm mới`: `refresh(true)`.

#### 7.4.5 Lọc và đếm (L476-486)

Một tin được hiện khi đủ mọi điều kiện:
1. Có `posted_at` và `posted_at >= bây giờ - range ngày` (range là 1, 3, 7 hoặc 30).
2. Có chọn loại thì `kind` phải bằng đúng loại đó.
3. Có chọn page thì `keyOf(tin.page_url) === keyOf(page đang chọn)`.
4. Có chữ tìm thì gộp `headline + text + page_name`, viết thường, tách chữ tìm theo khoảng trắng, mọi từ phải nằm trong chuỗi gộp (so chuỗi con, có phân biệt dấu tiếng Việt).

Đếm:
- Chip loại: điều kiện 1, 3, 4 (bỏ điều kiện 2).
- Option trong select page: chỉ điều kiện 1, theo từng page.
- "tin BTC 7 ngày" (drawer, chip nguồn, cài đặt, thứ tự page): tin có `posted_at` trong 7 ngày, không phụ thuộc bộ lọc.

Bộ lọc nằm trên URL để gửi link cho người khác (L445-459):
- Đọc lúc tải: `?kind=`, `?page=`, `?q=`, `?range=` (chỉ nhận 1, 3, 7, 30).
- Mỗi lần đổi lọc thì ghi lại bằng `history.replaceState`. Giá trị rỗng bị xóa khỏi URL; `range=7` (mặc định) cũng bị xóa.

Vẽ lại sau mỗi thao tác:
- Đổi loại: chip loại, tóm tắt, lưới tin.
- Gõ tìm (sau 180ms): chip loại, tóm tắt, lưới tin.
- Đổi page (chip nguồn, select, nút trong drawer): dải nguồn, chip loại, select page, tóm tắt, lưới tin.
- Đổi khoảng thời gian, xóa bộ lọc, dữ liệu mới: vẽ lại toàn bộ (`renderAll`: giá, tóm tắt, dải nguồn, chip loại, select page, lưới tin, drawer page).

#### 7.4.6 Hàm phụ cho link page

- `keyOf(url)` (L618): khóa để so hai link là cùng một page.
  1. Link có `profile.php?...id={5 số trở lên}` thì khóa là id đó.
  2. Link `facebook.com/people/{tên}/{id}` hoặc `facebook.com/pages/{tên}/{id}` (id 5 số trở lên) thì khóa là id.
  3. Còn lại: bỏ `http(s)://`, bỏ subdomain, bỏ `facebook.com/`, lấy đoạn đầu trước `?`, `#` hoặc `/`, viết thường.
  Ví dụ: `https://www.facebook.com/TenPage/?ref=x` và `facebook.com/tenpage` cùng khóa `tenpage`.
- `slugOf(url)` (L439): tên tạm khi page chưa có tên. Khớp `facebook.com/(profile.php?id={số}|{đoạn})`: có đoạn thì `decodeURIComponent(đoạn)`, có id thì `Page {id}`, không khớp thì `Page`.
- `nameOf(p)` = `p.page_name || slugOf(p.page_url)`.
- `pageOf(url)` = page trong danh sách công khai có cùng `keyOf`.

#### 7.4.7 Định dạng số và ngày

Mọi số dùng `Intl.NumberFormat('vi-VN', {minimumFractionDigits:a, maximumFractionDigits:b})`, nên ngăn nghìn là `.` và dấu thập phân là `,`.

| Hàm | Quy tắc | Ví dụ |
|---|---|---|
| `fmtPrice(x)` | null hoặc không hữu hạn: `?`. `>= 1000`: 0 số lẻ. `>= 1`: 2 đến 3 số lẻ. `< 1`: 4 đến 6 số lẻ | `95432.1` -> `95.432`; `2.3456` -> `2,346`; `0.01234` -> `0,01234` |
| `fmtBig(x)` | không hữu hạn: `?`. `>= 1e9`: `x/1e9` 1 đến 2 số lẻ + ` tỷ`. `>= 1e6`: `x/1e6` 0 số lẻ + ` triệu`. Còn lại 0 số lẻ | `1234567890` -> `1,23 tỷ` |
| `pct(r)` | nhân 100, 2 số lẻ (mục 7.3.5). Trang gọi `pct(change_pct / 100)` | `change_pct = -0.5` → `pct(-0.005)` → `−0,50%` |
| `short(n)` | rỗng hoặc 0: `0`. `>= 1e6`: 0 đến 1 số lẻ + ` triệu`. `>= 1e3`: 0 số lẻ + ` nghìn`. Còn lại 0 số lẻ | `123456` -> `123 nghìn` |
| `fol(n)` | có số thì `{n} người theo dõi`, không thì rỗng | |
| `perDay(p)` | `posts_per_day` null thì rỗng, có thì 0 đến 1 số lẻ | `2.46` -> `2,5` |
| `hm(d)` | `HH:mm` 24 giờ theo `Asia/Ho_Chi_Minh` | `14:05` |
| `dm(d)` | `dd/MM` theo `Asia/Ho_Chi_Minh` | `26/12` |
| `ago(d)` | dưới 1 giờ: `{max(1, round(phút))} phút trước`; dưới 1 ngày: `{round(giờ)} giờ trước`; còn lại `{round(ngày)} ngày trước` | `3 giờ trước` |
| `dur(ms)` | dưới 60 giây: `{s} giây`; còn lại `{phút} phút {giây} giây` | `2 phút 5 giây` |
| `nextScan()` | đầu giờ kế tiếp, in `HH:mm` | `15:00` |

`hm` và `dm` lấy từng phần bằng `formatToParts` rồi ghép, để không phụ thuộc cách trình duyệt nối chuỗi.

#### 7.4.8 Ảnh và logo

- Ảnh bài: mục 7.3.8. Link ảnh Facebook có thể hết hạn; ảnh lỗi bị gỡ, hết ảnh thì thành card chữ.
- Logo page (`avatar(name, logo, size)`, L630-632):
  - Có `logo_url`: `<img class="logo {size}" alt="" loading="lazy" decoding="async" data-letter="{chữ đầu tên}">`. Tròn, `object-fit:cover`, nền `#EEF0F3`, viền mảnh bằng bóng.
  - Không có: `<div class="av {size}" aria-hidden="true">{chữ đầu tên}</div>`. Tròn, nền `--tint`, chữ `--mexc-ink` 800. Tên rỗng thì `?`.
  - Cỡ: mặc định 40px, `lg` 56px (chữ 20px; phone 46px), `sm` 34px, `xs` 20px (chỉ ảnh, `vertical-align:-5px`, `margin-right:6px`).
  - Logo lỗi: một listener `error` chung trên `document` (phase capture, L634-640) thay ảnh bằng `div.av` cùng cỡ chứa chữ đầu. Riêng cỡ `xs` (trên card) thì chỉ gỡ ảnh.

#### 7.4.9 Trạng thái lưu ở trình duyệt

- `localStorage['radar-btc-seen']`: mốc thời gian lần rời trang trước, cho badge "Mới". Code không bọc `try/catch` quanh `localStorage`.
- Không có gì khác lưu ở trình duyệt.

### 7.5 Khung Cài đặt (`#cai-dat`) và Edge Function `admin`

#### 7.5.1 Mở khung

- Cách mở: nút `Cài đặt` ở header, nút `Sửa danh sách` trong drawer page, vào trang với hash `#cai-dat`, hoặc hash đổi thành `#cai-dat`.
- Mở: `openDrawer('setDrawer')`, focus nút `Đóng` (`#setClose`), đặt hash `#cai-dat` bằng `replaceState`, gọi `admin('list')`.
- Đóng thì xóa hash.
- Ghi chú trong code (L796): bản demo mở cho mọi người, không cần mã. Máy chủ giới hạn 40 page và 5 lần tìm page mỗi 24 giờ. Hai con số này do server giữ; trang chỉ hiện số server trả.

#### 7.5.2 Hàm `admin(action, extra)` (L797-808)

- `POST {SB}/functions/v1/admin`.
- Header duy nhất: `Content-Type: application/json`. Không gửi `apikey`, không gửi `Authorization`. Vậy hàm phải tắt kiểm tra JWT và tự trả lời CORS (vì `Content-Type: application/json` kéo theo preflight) (suy ra).
- Body: `JSON.stringify({ action, ...extra })`. Trường `undefined` tự rơi khỏi JSON.
- Hết giờ sau 30000ms.
- Lỗi mạng: ném `Không gọi được máy chủ. Kiểm tra mạng rồi thử lại.`
- HTTP không ok: ném `body.message`, không có thì `Máy chủ báo lỗi {status}. Thử lại sau.`
- Ok: trả body JSON.

#### 7.5.3 Các action

| action | Body gửi | Gọi từ | Sau khi xong |
|---|---|---|---|
| `list` | `{"action":"list"}` | mở khung, poll | `show(d)` |
| `add` | `{"action":"add","url":"<link>"}` | form "Thêm page bằng link" | `show(d)`, xóa ô, `addMsg` = `d.message` (xanh), tải lại dữ liệu công khai |
| `search` | `{"action":"search","prompt":"<mô tả>","max":10}` | form "Tìm page mới bằng AI" | `show(d)`, toast `d.message` |
| `remove` | `{"action":"remove","page_url":"<url>"}` | nút `Ngừng theo dõi` | `show(d)`, toast, tải lại công khai |
| `restore` | `{"action":"restore","page_url":"<url>"}` | nút `Theo dõi lại` | như trên |
| `accept` | `{"action":"accept","page_url":"<url>","job_id":123}` | nút `Thêm` ở page AI tìm | như trên |
| `dismiss` | `{"action":"dismiss","page_url":"<url>","job_id":123}` | nút `Bỏ qua` ở page AI tìm | như trên |

Mọi action đều phải trả cùng một dạng (trang gọi `show(d)` với mọi kết quả):

```json
{
  "pages": [
    { "page_url": "...", "page_name": "... hoặc null", "active": true,
      "source": "manual | ai",
      "category": "...", "category_vi": "...", "followers": 12345, "logo_url": "..." }
  ],
  "limits": { "maxActive": 40, "searchesLeft": 5 },
  "ready": { "apify": true },
  "jobs": [
    { "status": "started | done | (khác = lỗi)", "started_at": "ISO", "done_at": "ISO",
      "max_pages": 10, "prompt": "...", "found": 10, "new_found": 4, "error": "..." }
  ],
  "candidates": [
    { "job_id": 123, "page_url": "...", "page_name": "...", "category": "...", "category_vi": "...",
      "followers": 5000, "latest_post_at": "ISO", "why_vi": "...", "why_it_fits": "...", "logo_url": "..." }
  ],
  "message": "chữ cho toast hoặc addMsg"
}
```

Con số trong ví dụ là minh họa. Trang chỉ đọc các trường trên. `maxChoices` không có trong code UI. `ready` chỉ đọc `ready.apify`.

`jobs`: trang lấy job đang chạy bằng `jobs.find(status === 'started')` và job xong gần nhất bằng `jobs.find(status !== 'started')`, nên server phải xếp `jobs` mới nhất trước (suy ra).

#### 7.5.4 Hàm `show(d)`: vẽ khung từ kết quả (L827-883)

Phần đầu:
- `#admTop` lúc đầu `Đang tải danh sách page…`. Có dữ liệu: `Chủ đề: <b>Bitcoin (BTC)</b>. Đang theo dõi <b>{số page active}</b> trên tối đa {limits.maxActive} page. Thay đổi có hiệu lực từ lần quét lúc <b>{nextScan}</b>.`
- `#admNotice` (khối vàng, rỗng thì ẩn): `ready.apify` false thì `Supabase chưa có APIFY_TOKEN (Edge Functions, Secrets), nên Radar chưa tự quét được.`, còn lại rỗng.
- `list` lỗi: nếu chưa từng có dữ liệu thì `#admTop` = `Chưa tải được danh sách page.`; luôn đặt `#admNotice` = chữ lỗi.

Mục "Thêm page bằng link":
- `h3` `Thêm page bằng link`.
- hint: `Dán link page Facebook, ví dụ https://www.facebook.com/tenpage. Thêm bằng link không tốn tiền.`
- `<input class="txt" id="addIn" type="url" inputmode="url" placeholder="https://www.facebook.com/…" required>` + `button.primary#addBtn` `Thêm`. Trình duyệt tự chặn nếu ô trống hoặc không phải URL.
- Gửi: nút disable, chữ `Đang thêm…`, xóa `#addMsg`. Xong: `#addMsg.ok` = `d.message`. Lỗi: `#addMsg.err` = chữ lỗi. Cuối cùng nút bật lại, chữ `Thêm`.

Mục "Tìm page mới bằng AI":
- `h3` `Tìm page mới bằng AI`.
- hint: `Gõ loại page cần tìm. AI tìm page Facebook hợp mô tả, rồi bạn chọn page nào cần thêm. Page đang theo dõi, đã ngừng hoặc đã bấm "Bỏ qua" không bị đưa lại. Mỗi lần tìm mất khoảng 2 đến 3 phút, tốn dưới 0,1 USD.`
- `<textarea class="txt" id="aiPrompt" maxlength="300" required>` có sẵn chữ `Page tin tức crypto tiếng Việt, hay đăng tin về Bitcoin` (margin-top 10px, min-height 72px, `resize:vertical`).
- `select#aiMax`: `5` = `Tìm 5 page`, `10` = `Tìm 10 page` (mặc định), `20` = `Tìm 20 page`.
- `button.primary#aiBtn` `Tìm page`.
- `show()` đặt nút:
  - disable khi có job `started`, hoặc `ready.apify` false, hoặc `limits.searchesLeft <= 0`.
  - chữ `Đang tìm…` khi có job chạy, còn lại `Tìm page`.
- `#aiMsg` (`.msg`, màu thường):
  - `ready.apify` false: `Cần APIFY_TOKEN trong Supabase để tìm page.`
  - `searchesLeft <= 0`: `Đã dùng hết lượt tìm trong 24 giờ. Mai tìm tiếp.`
  - còn lại: `Còn {searchesLeft} lần tìm trong 24 giờ.`
- Gửi form: nút disable, chữ `Đang bật…`, gọi `search` với `prompt` đã `trim` và `max` là số. Xong: `show(d)` + toast `d.message`. Lỗi: `#aiMsg.err` = chữ lỗi, nút bật lại `Tìm page`.
- `#aiProg` (`.progress`, `role="status"`, hiện khi có job chạy): icon cung tròn 18px xoay (`M10 2.5a7.5 7.5 0 1 1-7.5 7.5`, stroke 2) + chữ, cập nhật mỗi giây:
  `Đang tìm {max_pages} page: {prompt}<br><span>Đã chạy {dur(bây giờ - started_at)}. Thường mất 2 đến 3 phút. Có thể đóng khung này, kết quả vẫn được giữ.</span>`
- `#aiLast` (hint, margin-top 10px), từ job xong gần nhất, giờ lấy `done_at`, không có thì `started_at`:
  - `status === 'done'` và `new_found` > 0: `Lần tìm lúc {HH:mm dd/MM}: AI tìm được {found ?? 0} page, {new_found} page chưa có trong danh sách.`
  - `status === 'done'` và `new_found` 0 hoặc rỗng: `Lần tìm lúc {HH:mm dd/MM}: không có page mới hợp mô tả (page đang theo dõi không tính). Thử mô tả rộng hơn, bớt điều kiện, hoặc chọn 10 hay 20 page.`
  - status khác: `Lần tìm lúc {HH:mm dd/MM} không xong: {error hoặc "lỗi không rõ"}. Bấm "Tìm page" để thử lại.`
  - Không có job xong nào: rỗng.
- `#candList`: mỗi `candidates[i]` một dòng `.prow`:
  - avatar 40px từ `page_name` và `logo_url` của ứng viên.
  - `h3` link tới `page_url` (tab mới): `page_name`, không có thì `slugOf(page_url)`.
  - `p`: `category_vi` (hoặc `category`), `fol(followers)`, `bài mới nhất {x trước}` (từ `latest_post_at`), nối `, `, phần rỗng bị bỏ.
  - `p`: `why_vi`, không có thì `why_it_fits`.
  - `.ra`: `button.primary` `Thêm` (`data-act="accept" data-job="{job_id}" data-url="{page_url}"`) và `button` `Bỏ qua` (`data-act="dismiss"`).
  - Danh sách rỗng thì không hiện gì (`data-empty=""`).

Mục "Page đang theo dõi":
- `h3#onTitle` = `Page đang theo dõi ({n})`.
- hint: `Ngừng theo dõi: radar thôi đọc page đó và ẩn tin cũ của page. Theo dõi lại thì tin hiện lại.`
- `#onList`: các page `active`, xếp theo số tin 7 ngày giảm dần, bằng nhau thì theo tên (`localeCompare(..., 'vi')`). Rỗng: `Chưa theo dõi page nào.`
- Mỗi dòng `.prow`:
  - avatar 40px: `logo_url` của dòng admin, không có thì `logo_url` của page công khai cùng khóa.
  - `h3` link tới `page_url` (tab mới), chữ `nameOf(p)`. Nếu `source === 'manual'` và chưa có `page_name` thì thêm tag `Chờ lần quét đầu` (nền `--tint`, chữ `--mexc-ink`, bo 999px).
  - `p`: `category_vi` (hoặc `category`) và `fol(followers)`, nối `, `.
  - `.cnt`: `{n} tin BTC trong 7 ngày` (chỉ page active).
  - nút `Ngừng theo dõi` (`data-act="remove"`).

Mục "Đã ngừng theo dõi" (`#offSec`, ẩn khi không có page nào):
- `h3#offTitle` = `Đã ngừng theo dõi ({n})`.
- `#offList`: page không active, giữ thứ tự server. Rỗng: `Chưa ngừng page nào.`
- Dòng có class `off` (tên màu muted), không có `.cnt`, nút `Theo dõi lại` (`data-act="restore"`).

Chữ rỗng của danh sách hiện bằng CSS: `.sublist:empty::after { content: attr(data-empty) }`.

#### 7.5.5 Bấm nút trong dòng (L890-904)

1. Mọi nút trong cùng `.ra` bị disable, nút vừa bấm đổi chữ thành `Đang lưu…`.
2. Gọi `admin(act, { page_url, job_id })`. `job_id` đổi sang số, chỉ có ở `accept` và `dismiss`.
3. Xong: `show(d)`, toast `d.message` (không có thì `Đã lưu`), rồi `reloadPublic()` (gọi lại `load()` và vẽ lại trang chính, lỗi thì im lặng chờ lần tự làm mới sau).
4. Lỗi: toast chữ lỗi; nếu nút còn trên trang thì trả chữ cũ và bật lại các nút.

#### 7.5.6 Poll job tìm page

- Mỗi lần `show(d)` chạy, nó hủy timer cũ (`clearInterval(tickT)`, `clearTimeout(pollT)`).
- Có job `started`:
  - `tickT`: mỗi 1000ms vẽ lại chữ tiến độ (đồng hồ chạy).
  - `pollT`: sau 10000ms gọi `admin('list')` rồi `show()`. Lỗi thì đợi 15000ms rồi gọi `loadAdmin()`.
- Vòng này lặp tới khi không còn job `started`, hoặc tới khi 2 lần gọi liền nhau lỗi (lần lỗi đầu chờ 15 giây rồi gọi `loadAdmin()`; lỗi tiếp thì không hẹn lần hỏi sau).
- Đóng khung không dừng poll (code không dừng). Khi job xong, poll không tự gọi `reloadPublic()`.

#### 7.5.7 Tránh trùng

- Page AI đưa lại: server lọc. Hint nói page đang theo dõi, đã ngừng hoặc đã "Bỏ qua" không bị đưa lại. Trang không tự lọc ứng viên.
- Thêm link trùng: page đang theo dõi thì 409 `exists` "<tên> đã có trong danh sách."; page cùng khóa đã ngừng thì được theo dõi lại ("Đã theo dõi lại <tên>.").
- Trong trang: so page bằng `keyOf()` (mục 7.4.6), nên link khác hoa thường hoặc có `?ref=` vẫn tính là một page. Ảnh trên card bỏ link trùng. Tin mới so theo `post_id`.

#### 7.5.8 Logo trong cài đặt

- Dòng page: `p.logo_url`, không có thì logo của page công khai cùng khóa, không có nữa thì chữ cái đầu.
- Dòng ứng viên: `c.logo_url`, không có thì chữ cái đầu của `page_name` (rỗng thì `?`).
- Ảnh lỗi: thay bằng chữ cái đầu (listener chung, mục 7.4.8).

#### 7.5.9 Ví dụ đi qua từng bước: tìm page bằng AI

```
Người dùng mở #cai-dat
  -> POST admin {"action":"list"}
  -> show(): "Còn 5 lần tìm trong 24 giờ."
        |
Gõ "Page tin tức crypto tiếng Việt, hay đăng tin về Bitcoin", chọn "Tìm 10 page", bấm "Tìm page"
  -> nút disable, chữ "Đang bật…"
  -> POST admin {"action":"search","prompt":"Page tin tức crypto tiếng Việt, hay đăng tin về Bitcoin","max":10}
        |
Server trả jobs[0].status="started", message="..." -> toast
  -> show(): nút "Đang tìm…" (disable), khối tiến độ hiện
  -> "Đang tìm 10 page: Page tin tức crypto ... Đã chạy 5 giây. Thường mất 2 đến 3 phút. ..."
        |
Mỗi 10 giây: POST admin {"action":"list"} -> show() lần nữa
        |
Job xong (status="done", found=10, new_found=4)
  -> khối tiến độ ẩn, nút "Tìm page" bật lại, "Còn 4 lần tìm trong 24 giờ."
  -> "Lần tìm lúc 14:32 26/12: AI tìm được 10 page, 4 page chưa có trong danh sách."
  -> 4 dòng ứng viên, mỗi dòng [Thêm] [Bỏ qua]
        |
Bấm "Thêm" ở dòng 1
  -> 2 nút disable, chữ "Đang lưu…"
  -> POST admin {"action":"accept","page_url":"https://www.facebook.com/...","job_id":123}
  -> show(): dòng đó rời danh sách ứng viên, page vào "Page đang theo dõi (n)"
  -> toast message, reloadPublic() vẽ lại trang chính
```

Nhánh lỗi:
- `search` trả lỗi: `#aiMsg` đỏ = chữ lỗi, nút bật lại `Tìm page`.
- Job kết thúc lỗi: `Lần tìm lúc ... không xong: {error}. Bấm "Tìm page" để thử lại.`
- Hết lượt: nút disable, `Đã dùng hết lượt tìm trong 24 giờ. Mai tìm tiếp.`

### 7.6 Trợ năng và responsive có trong code

Trợ năng:
- `<html lang="vi">`.
- Skip link tới `#feed`.
- Vòng focus chung: `:focus-visible { outline: 3px solid var(--mexc); outline-offset: 2px; border-radius: 10px }`. Ô tìm và ô nhập tắt outline và dùng viền xanh + bóng `0 0 0 3px var(--tint)`.
- Class `.sr` (ẩn mắt, còn cho máy đọc): `position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0); white-space:nowrap`. Dùng cho nhãn ô tìm, 2 select, ô thêm link, ô mô tả AI, select số page.
- Nút chỉ có icon trên phone vẫn có `aria-label`. SVG trang trí có `aria-hidden="true"`, trừ 2 icon nút `<` `>` của dải ảnh (L550-551). Bản dựng lại nên thêm `aria-hidden` cho 2 icon đó.
- `aria-haspopup="dialog"` trên 2 nút mở drawer.
- Drawer: `role="dialog"`, `aria-modal="true"`, `aria-labelledby`; đóng thì `aria-hidden="true"` + `inert`. Mở thì focus nút `Đóng`; đóng thì trả focus. `Escape` đóng. Không có focus trap.
- Vùng báo: `.sum` `aria-live="polite"`; banner `role="status"`; toast `role="status" aria-live="polite"`; `#addMsg`, `#aiMsg`, `#aiProg` `role="status"`.
- `aria-pressed` cho chip loại và chip nguồn. `role="group"` + `aria-label` cho 2 nhóm chip.
- `aria-busy` trên `#feed` khi đang tải.
- `Xem thêm`: `aria-expanded` + `aria-controls`.
- Alt ảnh bài như mục 7.3.8; logo `alt=""`; avatar chữ và chấm `aria-hidden`.
- Nút < > ảnh hiện khi được focus (`.nav:focus-visible { opacity:1 }`).
- Link ra ngoài: `target="_blank" rel="noopener"`.
- `prefers-reduced-motion: reduce`: `*{transition:none!important;animation:none!important;scroll-behavior:auto!important}`. Lưu ý: các lệnh cuộn trong JS ghi rõ `behavior:'smooth'` nên vẫn cuộn mượt; CSS này không chặn được chúng.

Responsive (ngoài bảng mục 7.1.2):
- `<= 720px`: ẩn `.name` và mọi `.hide-sm`; nút header padding 0 10px; nút < > ảnh luôn hiện (máy cảm ứng không hover); `.prow` cho xuống dòng, `.ra` rộng 100% và thụt trái 50px; `.stats` 3 cột bằng nhau.
- Drawer rộng `min(460px,100vw)` và `min(560px,100vw)`, nên trên phone phủ hết bề ngang.
- Ô nhập trong cài đặt 16px để iOS không phóng to khi focus.
- `.track` có `overscroll-behavior-x:contain` để vuốt ảnh không kéo cả trang.

`data-testid` có sẵn (để viết test): `open-pages`, `open-settings`, `refresh`, `banner-action`, `search`, `page-filter`, `range-filter`, `kind-all`, `kind-{kind}`, `source-chip`, `source-all`, `open-post`, `copy-link`, `toggle-text`, `clear-filters`, `manage-pages`, `close-pages`, `page-news`, `close-settings`, `add-url`, `add-page`, `ai-prompt`, `ai-max`, `ai-search`, `remove-page`, `restore-page`, `accept-page`, `dismiss-page`.

CSS có mà HTML không dùng: `.linkbtn`, `.prow a.btn`.

### 7.7 Chỗ người dựng phải đổi

| Dòng | Hiện là | Đổi thành |
|---|---|---|
| L413 | URL project Supabase của chúng tôi | `<SUPABASE_URL>` của bạn |
| L415 | publishable key của chúng tôi | `<SUPABASE_PUBLISHABLE_KEY>` của bạn |
| L417 | `Asia/Ho_Chi_Minh` | múi giờ của bạn |
| L418 | `KINDS` (tin, sự kiện, dự án, giá) | đúng giá trị `kind` backend của bạn ghi |
| L2 | `lang="vi"` | ngôn ngữ trang |
| L6, L7 | title và description nhắc BTC, MX, MEXC, Nghiên AI | chủ đề và thương hiệu của bạn |
| L10, L20 | font Be Vietnam Pro | giữ hoặc đổi |
| L13-15 | `--mexc`, `--mexc-ink`, `--tint`, `--tint-line`, `--nghien` | màu thương hiệu của bạn |
| L261-265 | lockup "Nghiên" + SVG mark + "MEXC Foundation", "Radar tin BTC" | logo, tên của bạn (không dùng thương hiệu người khác) |
| L284 | `tin mới về BTC` | chủ đề |
| L293-298 | ô giá BTC/USDT, MX/USDT, chữ "MEXC", `Giá: MEXC API.` | cặp giá và sàn của bạn, hoặc bỏ cả khối |
| L327 | `aria-label="Tin về BTC"` | chủ đề |
| L333 | footer: "page crypto tiếng Việt", "tin về Bitcoin" | chủ đề |
| L334 | link `promo/#auto` | trang demo của bạn hoặc bỏ |
| L376 | "2 đến 3 phút", "dưới 0,1 USD" | thời gian và giá thật của luồng tìm page của bạn |
| L379 | prompt mặc định "Page tin tức crypto tiếng Việt, hay đăng tin về Bitcoin" | mô tả mặc định của bạn |
| L382 | lựa chọn 5, 10, 20 page | khớp giới hạn server |
| L416 | `AUTO_MS` 5 phút | tùy |
| L442 | `localStorage` key `radar-btc-seen` | tên riêng |
| L465, L467 | cửa sổ 30 ngày, `limit=300` | khớp lượng tin của bạn (cửa sổ phải >= lựa chọn dài nhất ở L323) |
| L489, L497 | symbol `BTCUSDT`, `MXUSDT` | symbol trong bảng `prices` của bạn |
| L495 | "MEXC API", "mỗi giờ một lần" | nguồn giá và lịch quét |
| L505, L824 | giả định quét mỗi giờ đúng phút 0 | lịch cron của bạn |
| L507 | "AI đọc ... bài" | chữ của bạn |
| L576-577 | "Chưa có tin BTC", "AI quét lại mỗi giờ" | chủ đề, lịch |
| L626 | bảng `CITY` (thành phố Việt Nam) | thành phố của bạn |
| L658, L842 | "tin BTC 7 ngày", "tin BTC trong 7 ngày" | chủ đề |
| L796 | ghi chú giới hạn 40 page, 5 lần tìm/24 giờ | giới hạn server của bạn |
| L830 | `Chủ đề: <b>Bitcoin (BTC)</b>` | chủ đề |
| L833, L858 | chữ nhắc `APIFY_TOKEN` | tên secret của bạn |
| L373 | ghi chú: hàm `admin` chạy actor "Facebook Page Search Scraper" | actor tìm page bạn dùng |

### 7.8 Câu trả lời từ phía backend cho các chỗ giao diện cần biết

- `limits.maxChoices` admin có trả (`[5, 10, 20]`), nhưng trang không đọc mà ghi cứng 3 lựa chọn ở L382. Giữ 2 chỗ khớp nhau.
- `watch_pages.source`: `'manual'` (thêm bằng link) hoặc `'ai'` (thêm từ thẻ đề xuất), mục 6.3.1.
- Link trùng: 409 `exists`; quá 40 page: 409 `full`; link không phải page: báo lỗi. Trang chỉ hiện `message` server trả (bảng lỗi ở mục 6.8.3).
- `news_stats.pages` đếm page đang theo dõi (`active`), mục 6.5.1.
- `found` = số dòng hợp lệ actor trả; `new_found` = số thẻ mới sau khi bỏ page đã biết (mục 5.3b).
- Server trả `jobs` mới nhất trước. Hàm `admin` chạy không cần JWT và tự trả CORS cho tên miền trong `ORIGINS` (mục 6.8.3, 8.1).
- Trang `promo/` của bản gốc không nằm trong repo; bỏ link ở L334.

## 8. Đổi sang chủ đề và tài khoản của bạn

Gộp từ mục 6.11 và 7.7. Làm nhóm 1 cho mọi bản dựng lại. Làm nhóm 2 khi đổi chủ đề.

### 8.1 Bắt buộc: thay giá trị của bản gốc

| File:dòng | Bản gốc | Đổi thành |
|---|---|---|
| `radar/index.html` L413 | URL project Supabase gốc | `<SUPABASE_URL>` |
| `radar/index.html` L415 | key công khai gốc | `<SUPABASE_PUBLISHABLE_KEY>` (Supabase > Project Settings > API Keys) |
| `supabase-news/functions/admin/index.ts:27` `ORIGINS` | `topic-watch-crypto.pages.dev` | `<WEB_DOMAIN>`. Giữ dòng localhost để thử trên máy. Sai chỗ này thì phần Cài đặt bị trình duyệt chặn (lỗi CORS) |
| `supabase-news/cron.sql:10` và dòng 22 | URL project gốc | `<SUPABASE_URL>/functions/v1/sync-news` |
| `supabase-news/page_info.sql:42` và dòng 50 | URL project gốc | `<SUPABASE_URL>/functions/v1/page-info` |
| `radar/index.html` L6, L7, L261-265, L13-15 | tên, logo, màu Nghiên AI × MEXC Foundation | tên, logo, màu của bạn |
| `radar/index.html` L334 | link `promo/#auto` (trang video không có trong repo) | bỏ, hoặc link của bạn |
| `supabase-news/seed.sql` | 19 page, 7 tin, ảnh trỏ về web gốc | bỏ qua file này, trừ khi muốn đúng chủ đề BTC của bản gốc |

### 8.2 Khi đổi chủ đề

Ví dụ: đổi từ Bitcoin sang "giá vàng SJC".

| File:dòng | Bản gốc | Ví dụ đổi |
|---|---|---|
| `sync-news/index.ts:20` `KEEP_PROMPT` | luật giữ tin Bitcoin (nguyên văn ở mục 5.2a) | luật mới, tiếng Anh, dưới 300 từ và 2000 ký tự. Viết theo khuôn: chủ đề là ý chính của bài và bài đưa thông tin; liệt kê loại bài giữ; liệt kê loại bài không giữ |
| `sync-news/index.ts:17` `KEYWORDS` | `["BTC", "Bitcoin"]` | `["SJC", "vàng"]` (chỉ để ghi cột `has_keyword`) |
| `sync-news/index.ts:185` và `schema.sql:31` | `coin "BTC"` | `"GOLD"` |
| `sync-news/index.ts:61-69` từ của `kindOf` | sự kiện, dự án, giá, tin | nhãn của bạn; phải khớp `KINDS` ở `radar/index.html` L418 |
| `sync-news/index.ts:210-212` giá | MEXC `BTCUSDT`, `MXUSDT` | nguồn giá khác, hoặc bỏ cả phần giá và khối ô giá trên web (L293-298, L489-497) |
| `radar/index.html` | chữ "BTC", "Bitcoin", "tin BTC 7 ngày", prompt mặc định của "Tìm page" (L379) | chữ của chủ đề mới (danh sách dòng ở mục 7.7) |
| `admin/index.ts:180`, `CATEGORY_VI`, câu báo lỗi | tiếng Việt | ngôn ngữ người xem |

Chủ đề mới cần page mới: thêm bằng link trong phần Cài đặt, hoặc bấm "Tìm page" với một câu mô tả như "Page tiếng Việt đăng giá vàng SJC mỗi ngày".

Luật giữ bài đọc chữ của bài và tiêu đề link chia sẻ. Bài chỉ có ảnh hoặc video thì không được giữ.
Chủ đề mà tin thường nằm trong ảnh (bảng giá chụp màn hình) sẽ giữ được ít bài.

## 9. Dựng từng bước

Mỗi bước: làm gì, rồi kiểm tra gì. Lệnh chạy trong thư mục gốc của bản clone.

**Bước 1. Lấy code**
```bash
git clone https://github.com/AnhtuanTranpro04/radar-tin-btc my-radar
cd my-radar
```
Kiểm tra: có `radar/index.html` và `supabase-news/`.

**Bước 2. Chọn tên web.** Đặt tên project Cloudflare Pages trước (ví dụ `my-radar`), vì tên miền `<WEB_DOMAIN>` = `my-radar.pages.dev`
phải ghi vào `ORIGINS` của hàm admin trước khi deploy. Kiểm tra: tên chỉ có chữ thường, số, dấu gạch ngang.

**Bước 3. Tạo project Supabase** (người dùng làm trên supabase.com, gói Free, chọn vùng gần người xem). Ghi lại `<PROJECT_REF>`
(trong địa chỉ `https://supabase.com/dashboard/project/<PROJECT_REF>`) và `<SUPABASE_PUBLISHABLE_KEY>` (Project Settings > API Keys).
Kiểm tra: `curl -s -o /dev/null -w '%{http_code}' <SUPABASE_URL>/rest/v1/` in ra `401` (tên miền đúng, chưa có quyền). Lỗi tên miền nghĩa là ref sai.

**Bước 4. Sửa giá trị gắn với bản gốc** theo mục 8.1 (và 8.2 nếu đổi chủ đề). Kiểm tra:
```bash
grep -rn "xhirsfejbfnailgaugxi\|topic-watch-crypto\|sb_publishable_1BYYPIo0" radar supabase-news --include='*.html' --include='*.ts' --include='*.sql'
```
không còn dòng nào, trừ `seed.sql` và `page_info_fill_2026-12-24.sql` nếu không dùng 2 file đó.

**Bước 5. Chạy SQL và deploy hàm**, đúng thứ tự ở mục 6.2:
1. SQL Editor của Supabase > New query > dán `schema.sql` > Run. (Bỏ `seed.sql` nếu đổi chủ đề.) Rồi `admin.sql`.
2. Deploy 3 hàm, tắt Verify JWT (web và pg_cron gọi hàm không kèm JWT):
```bash
npx supabase init --yes                  # tạo supabase/config.toml
mkdir -p supabase/functions && cp -R supabase-news/functions/* supabase/functions/
npx supabase login                       # người dùng đăng nhập trên trình duyệt
npx supabase link --project-ref <PROJECT_REF>
npx supabase functions deploy sync-news --no-verify-jwt --use-api --yes
npx supabase functions deploy admin --no-verify-jwt --use-api --yes
npx supabase functions deploy page-info --no-verify-jwt --use-api --yes
```
   Đã kiểm với Supabase CLI 3.8.0: `--use-api` đóng gói hàm trên máy chủ Supabase nên không cần Docker; `--yes` để lệnh không dừng chờ hỏi.
   Không dùng CLI thì làm trong Dashboard: Edge Functions > Deploy a new function > Via Editor, đặt đúng tên, dán `index.ts`,
   rồi tắt "Verify JWT" trong phần cài đặt của hàm.
3. Người dùng tự dán secret: Dashboard > Edge Functions > Secrets > Add new secret, tên `APIFY_TOKEN`.
   Không bắt buộc: `OPENAI_API_KEY` (nên là key riêng, có trần chi tiêu), `OPENAI_MODEL`.
4. Chạy `page_info.sql` rồi `cron.sql` (đã sửa URL ở bước 4).

Kiểm tra:
```bash
curl -s -X POST "<SUPABASE_URL>/functions/v1/admin" -H "Content-Type: application/json" -d '{"action":"list"}'
```
trả `"ok": true` và `"ready": {"apify": true, ...}`. `apify: false` nghĩa là chưa có secret `APIFY_TOKEN`.
Trong SQL Editor: `select jobname, schedule from cron.job;` có `sync-news-hourly` (`0 * * * *`) và `page-info-hourly` (`30 * * * *`).

**Bước 6. Thử web trên máy**
```bash
cd radar && python3 -m http.server 8000
```
Mở http://localhost:8000. Kiểm tra: trang hiện, không có lỗi đỏ trong Console, phần Cài đặt (nút "Cài đặt" hoặc `#cai-dat`) mở được và hiện "0 page".

**Bước 7. Thêm page.** Trong Cài đặt, dán link page Facebook công khai đúng chủ đề, bấm "Thêm". Nên có 10 đến 20 page.
Hoặc bấm "Tìm page" (tốn tiền thật, mục 3). Kiểm tra: `select page_url, active from watch_pages;` có các page vừa thêm.

**Bước 8. Chạy lần quét đầu, không chờ đầu giờ.** Chạy câu gọi thử ở `cron.sql` dòng 22-24 (bỏ dấu `--` ở 3 dòng đó; dòng 21 là chữ chú thích, giữ nguyên).
Chờ khoảng 2 phút, chạy lại câu đó một lần nữa để cất kết quả. Kiểm tra:
```sql
select id, status, started_at, saved_at, posts_read, kept, apify_usd, error from sync_runs order by id desc limit 5;
```
có 1 dòng `saved` và 1 dòng `started`. Run đầu chỉ lấy bài 2 ngày gần nhất; có thể giữ 0 bài nếu các page ít tin.
Muốn quét 3 giờ một lần: `select cron.unschedule('sync-news-hourly');` rồi chạy lại `cron.sql` với lịch `'0 */3 * * *'`.

**Bước 9. Đưa web lên Cloudflare Pages**
```bash
npx wrangler login                       # người dùng đăng nhập
npx wrangler pages project create my-radar --production-branch main
npx wrangler pages deploy radar --project-name my-radar --branch main
```
Không dùng CLI: Cloudflare Dashboard > Workers & Pages > Create > Pages > Upload assets, đặt tên `my-radar`, kéo thư mục `radar` vào.
Kiểm tra: `https://my-radar.pages.dev` hiện tin, phần Cài đặt gọi được admin (không lỗi CORS trong Console).

**Bước 10.** Chạy hết mục 10.

## 10. Kiểm tra đã dựng đúng

Mỗi dòng là một phép thử có kết quả rõ. Tất cả phải qua.

| # | Thử | Đúng khi |
|---|---|---|
| 1 | `curl` admin `{"action":"list"}` | `ok: true`, `ready.apify: true`, `limits.maxActive: 40`, `limits.searchesLeft` từ 0 đến 5 |
| 2 | `curl "<SUPABASE_URL>/rest/v1/news_items?select=post_id&limit=1" -H "apikey: <SUPABASE_PUBLISHABLE_KEY>"` | 200, trả mảng |
| 3 | dùng key công khai `POST` hoặc `PATCH` vào `/rest/v1/watch_pages` | bị từ chối (401 hoặc 403). Web không ghi thẳng được vào bảng |
| 4 | dùng key công khai đọc `/rest/v1/sync_runs` | `permission denied`. Bảng nội bộ không lộ ra ngoài |
| 5 | gọi `sync-news` không kèm header `x-sync-secret` | 403 `{"error":"forbidden"}`. Người lạ không bật run được |
| 6 | 2 lần gọi sync-news cách nhau 2 phút (mục 9 bước 8) | `sync_runs` có dòng `saved`, `apify_usd` khoảng $0.01 đến $0.02 |
| 7 | Cài đặt > thêm 1 link page, rồi "Ngừng theo dõi", rồi "Theo dõi lại" | page hiện, chuyển sang danh sách đã ngừng, rồi quay lại; tin cũ của page bị ẩn khi ngừng và hiện lại khi theo dõi lại |
| 8 | thêm lại đúng page đó với link viết khác (`m.facebook.com/<tên>?ref=...`) | 409 `exists`, web báo "... đã có trong danh sách.", không tạo dòng thứ 2 |
| 9 | thêm link đầy đủ nhưng không phải page (`https://www.facebook.com/groups/abc`, `https://www.facebook.com/watch`) | hiện "Link này không phải link page Facebook. Ví dụ đúng: https://www.facebook.com/tenpage". (Link thiếu `https://` bị trình duyệt chặn trước, vì ô nhập là `type="url"`.) |
| 10 | "Tìm page" với 5 page | sau 2 đến 3 phút có thẻ đề xuất, có logo, không có page đã theo dõi, `page_search_jobs` có dòng `done` |
| 11 | sau 5 lần "Tìm page" trong 24 giờ | trên web: nút bị khóa, hiện "Đã dùng hết lượt tìm trong 24 giờ. Mai tìm tiếp."; gọi thẳng bằng curl `{"action":"search",...}`: 429 `limit` "Đã tìm 5 lần trong 24 giờ. Mai tìm tiếp." |
| 12 | 1 giờ sau lần quét có bài giữ | web hiện card: ảnh (từ Storage, không phải link Facebook), tên page, giờ đăng theo giờ của bạn, nhãn loại tin |
| 13 | mở web trên điện thoại (rộng 375px) | không cuộn ngang, card 1 cột, các nút bấm được |
| 14 | phút 30 sau khi thêm page | `watch_pages` của page đó có `logo_url` và `followers` (nếu Facebook không chặn máy chủ Supabase) |

Ghi chú cho #3 và #4: project Supabase mới có thể đang bật "tự cấp quyền cho bảng mới". Khi đó #4 trả `200 []` thay vì lỗi quyền, và #3 trả `204` mà không đổi dòng nào. Vẫn an toàn, vì RLS không có policy ghi nào. Đọc lại bảng bằng SQL Editor để chắc không có dòng nào bị đổi.

## 11. Ranh giới cho agent

Luôn làm:
- dùng tài khoản và project của người dùng; kiểm lại tên project trước mỗi lệnh ghi;
- giữ RLS như mục 6.4: key công khai chỉ đọc bảng tin; mọi lệnh ghi đi qua Edge Function bằng key máy chủ;
- giữ các trần trong code: 40 page đang theo dõi, 5 lần tìm mỗi 24 giờ, tối đa 20 page mỗi lần tìm, 40 bài giữ mỗi lần quét;
- gọi Page actor với `?build=aifilter` (mục 5.1).

Hỏi người dùng trước:
- mỗi việc tốn tiền ngoài các lần quét và tìm thử ở mục 9 và 10;
- đổi lịch quét, đổi trần, tắt RLS, thêm key OpenAI.

Không bao giờ:
- tự gõ, in ra, ghi vào file hay commit key và token; key máy chủ Supabase và token Apify không bao giờ nằm trong web;
- gọi project Supabase, tên miền hay tài khoản của bản gốc;
- dùng tên, logo, màu thương hiệu của bản gốc cho bản của người dùng;
- chạy actor bằng token của người khác.

## 12. Lỗi thường gặp

| Thấy gì | Vì sao | Sửa |
|---|---|---|
| Phần Cài đặt báo lỗi mạng, Console ghi CORS | `ORIGINS` trong admin không có tên miền web | sửa `admin/index.ts:27`, deploy lại admin |
| admin `list` trả `ready.apify: false` | thiếu secret `APIFY_TOKEN` | dán secret, không cần deploy lại |
| `sync_runs` trống sau nhiều giờ | lịch chưa chạy, URL trong `cron.sql` sai, hoặc thiếu `APIFY_TOKEN` (hàm trả 500, không ghi dòng nào) | `select status_code, left(content::text,300) from net._http_response order by id desc limit 5;` |
| `sync_runs` báo `Apify run FAILED` hoặc `TIMED-OUT` | actor lỗi hoặc hết tín dụng Apify | xem run trên Apify Console, kiểm số dư |
| Run không có dataset `allPosts`, `error` ghi "bản actor này không trả dataset allPosts" | gọi sai build | thêm `?build=aifilter` |
| Web hiện 0 tin dù `sync_runs` có `kept` > 0 | bài cũ hơn cửa sổ thời gian đang chọn, hoặc page đã ngừng theo dõi | chọn khoảng thời gian dài hơn |
| Page mới thêm mãi ghi "chờ lần quét đầu" | link sai hoặc page không công khai | mở link khi chưa đăng nhập Facebook; ngừng page đó |
| Logo và người theo dõi trống | Facebook chặn máy chủ Supabase khi đọc nhiều page liền | chờ lần chạy phút 30 sau; page-info tự thử lại |
| Bài đã thấy ở chỗ khác không vào Radar | cùng token đã chạy `onlyNewPosts` trên cùng page ở chỗ khác, actor coi bài đó là cũ | dùng token riêng cho Radar |

## 13. Ngoài phạm vi và chỗ chưa rõ

Ngoài phạm vi của bản này (bản gốc chưa làm):
- đăng nhập, mỗi người một danh sách page riêng; hiện ai có link cũng sửa được danh sách;
- đọc chữ trong ảnh và video của bài;
- nhiều chủ đề trên cùng một web;
- gửi thông báo (email, Telegram) khi có tin;
- dọn ảnh và dòng cũ trong Supabase.

Chỗ chưa rõ hoặc có thể đổi:
- Tag `aifilter` do chủ actor giữ và có thể chuyển sang build khác. Trước khi dựng, đọc `taggedBuilds.aifilter` ở
  `GET https://api.apify.com/v2/acts/QAhtRJ73BUzzsWfJ5` (không cần token). Khi AI lọc bài lên bản `latest`, bỏ `?build=aifilter`.
- AI lọc bài đang miễn phí (beta). Giá sau beta chưa có.
- Code gốc chưa xử lý: sync-news ghi run là hỏng ngay khi đọc trạng thái Apify lỗi 1 lần, nên bài của run đó mất;
  admin để job tìm page ở `started` mãi nếu không bao giờ đọc được trạng thái run. Dựng lại y hệt thì giữ nguyên; muốn tốt hơn thì
  thử đọc lại ở lần gọi sau trước khi ghi hỏng.
- Không có mã quản trị: lớp chặn chi phí duy nhất là các trần trong hàm admin. Muốn khóa, gọi `check_admin_code` (mục 6.5.6) trong admin.
