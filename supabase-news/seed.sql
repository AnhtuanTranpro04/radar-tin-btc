-- Dữ liệu ban đầu: 19 page, 148 bài đã đọc, 7 tin BTC và giá lúc 24/12/2026 17:18 (giờ VN).
-- Chạy sau schema.sql. Ảnh của 7 tin đầu lấy từ trang Cloudflare.

insert into public.watch_pages (page_url, page_name, category, followers, why_it_fits) values
('https://www.facebook.com/nguoiquansat.thongtintaichinh', 'Người Quan Sát', 'News & media website', 594515, 'Người Quan Sát is an established Vietnamese-language economics and finance news publisher, though the available posts do not confirm regular crypto coverage.'),
('https://www.facebook.com/Coin28vn', 'Coin28 - Tin Tức Thị Trường Blockchain', 'Finance', 548316, 'Coin28 is a Vietnamese-language crypto and blockchain market news page with a large following; recent posts include some broader technology and finance topics.'),
('https://www.facebook.com/vneconomy.vn', 'VnEconomy', 'Magazine', 517504, 'VnEconomy is an established Vietnamese-language economy and finance publisher, but the available posts do not confirm regular crypto or blockchain coverage.'),
('https://www.facebook.com/vietnamfinancevn', 'VietnamFinance', 'Magazine', 288956, 'VietnamFinance is a Vietnamese finance magazine, but the available posts do not establish whether it regularly covers crypto or blockchain.'),
('https://www.facebook.com/5phutcrypto.tkv', '5 Phút Crypto', 'News & media website', 183913, '5 Phút Crypto is a Vietnamese-language crypto news and analysis publisher with a large audience and daily posts on global markets.'),
('https://www.facebook.com/ThuanCapital', 'ThuanCapital', 'News & media website', 167538, 'Vietnamese crypto news and analysis outlet serving readers nationwide, with frequent BTC, cryptocurrency, and blockchain coverage.'),
('https://www.facebook.com/blogtienao', 'BLOG TIỀN ẢO', 'News & media website · Education website · Finance', 167358, 'BLOG TIỀN ẢO is a Vietnamese-language crypto news publisher with a substantial following and consistent recent cryptocurrency and blockchain coverage.'),
('https://www.facebook.com/tintuccoin68', 'Coin68', 'Community organisation', 123984, 'Coin68 is a Vietnamese-language crypto and blockchain news publisher, active daily with regular coverage of crypto, DeFi, and blockchain developments.'),
('https://www.facebook.com/remitano', 'Remitano', null, 88679, null),
('https://www.facebook.com/binancevietnamese', 'Binance Vietnam', null, 83253, null),
('https://www.facebook.com/coinminutesvn', 'Coinminutes - Tin tức Crypto, Blockchain mới nhất', 'News & media website · News personality · Just for fun', 71150, 'Coinminutes is a Vietnamese-language crypto and blockchain news publisher with daily updates and an established audience.'),
('https://www.facebook.com/BloombergBusinessweekVietnam', 'Bloomberg Businessweek Vietnam', 'Publisher', 53590, 'Bloomberg Businessweek Vietnam is a Vietnamese-language business, finance, and technology magazine, but regular crypto coverage is unconfirmed.'),
('https://www.facebook.com/OKXVietnamOfficial', 'OKX Vietnam', 'Information technology company', 48733, 'Official OKX Vietnam page, providing active Vietnamese-language updates from a crypto exchange serving Vietnam.'),
('https://www.facebook.com/MEXCVN', 'MEXC Tiếng Việt', null, 35971, null),
('https://www.facebook.com/www.bitcoinvn.io', 'Bitcoin Vietnam', null, 22577, null),
('https://www.facebook.com/followinvn', 'Followin - Nền Tảng Tin Tức Blockchain', 'News & media website', 15786, 'Followin is a Vietnamese-language blockchain news platform with recent crypto and blockchain updates, though some posts are off-topic.'),
('https://www.facebook.com/Bybit.Vietnamese', 'Bybit Việt Nam', null, 10777, null),
('https://www.facebook.com/kyrosventures', 'Kyros Ventures', null, 6796, null),
('https://www.facebook.com/scexofficial', 'SCEX', 'Software Company · Science, Technology & Engineering · Financial service', 4560, 'Vietnam-based official crypto-exchange company page posting Vietnamese updates; it notes its operating-license review is still pending.')
on conflict (page_url) do nothing;

insert into public.seen_posts (post_id, page_url, posted_at, has_keyword) values
('1155616510778604', 'https://www.facebook.com/BloombergBusinessweekVietnam', '2026-12-24T09:00:08Z', false),
('1155619347444987', 'https://www.facebook.com/BloombergBusinessweekVietnam', '2026-12-24T09:03:42Z', false),
('1224235077212662', 'https://www.facebook.com/followinvn', '2026-12-23T16:00:47Z', false),
('1223815630587940', 'https://www.facebook.com/followinvn', '2026-12-23T08:01:20Z', true),
('1215080024379338', 'https://www.facebook.com/nguoiquansat.thongtintaichinh', '2026-12-24T00:55:01Z', false),
('1155604154113173', 'https://www.facebook.com/BloombergBusinessweekVietnam', '2026-12-24T08:42:03Z', false),
('1215170307703643', 'https://www.facebook.com/nguoiquansat.thongtintaichinh', '2026-12-24T02:42:30Z', false),
('1223867557249414', 'https://www.facebook.com/followinvn', '2026-12-23T09:01:07Z', true),
('1215240971029910', 'https://www.facebook.com/nguoiquansat.thongtintaichinh', '2026-12-24T04:23:24Z', false),
('1642218004612656', 'https://www.facebook.com/vietnamfinancevn', '2026-12-24T09:14:22Z', false),
('1642195697948220', 'https://www.facebook.com/vietnamfinancevn', '2026-12-24T08:45:31Z', false),
('1642226314611825', 'https://www.facebook.com/vietnamfinancevn', '2026-12-24T09:27:09Z', false),
('1820345646765915', 'https://www.facebook.com/tintuccoin68', '2026-12-24T05:54:08Z', false),
('1819288723538274', 'https://www.facebook.com/tintuccoin68', '2026-12-23T08:56:10Z', false),
('1818179690315844', 'https://www.facebook.com/tintuccoin68', '2026-12-22T11:59:13Z', false),
('2305791876897129', 'https://www.facebook.com/blogtienao', '2026-12-24T01:39:31Z', false),
('2303670587109258', 'https://www.facebook.com/blogtienao', '2026-12-22T09:50:14Z', false),
('1772594831095799', 'https://www.facebook.com/vneconomy.vn', '2026-12-24T05:30:00Z', false),
('1772738627748086', 'https://www.facebook.com/vneconomy.vn', '2026-12-24T09:10:02Z', false),
('1772627104425905', 'https://www.facebook.com/vneconomy.vn', '2026-12-24T06:22:02Z', false),
('1232187109371516', 'https://www.facebook.com/5phutcrypto.tkv', '2026-12-24T01:06:01Z', false),
('1231737226083171', 'https://www.facebook.com/5phutcrypto.tkv', '2026-12-23T14:23:58Z', false),
('1231767236080170', 'https://www.facebook.com/5phutcrypto.tkv', '2026-12-23T14:56:42Z', false),
('1600324432113297', 'https://www.facebook.com/Coin28vn', '2026-12-21T08:19:31Z', false),
('1600276185451455', 'https://www.facebook.com/Coin28vn', '2026-12-21T07:05:17Z', false),
('1600191858793221', 'https://www.facebook.com/Coin28vn', '2026-12-21T05:08:05Z', false),
('1155590504114538', 'https://www.facebook.com/BloombergBusinessweekVietnam', '2026-12-24T08:21:10Z', false),
('1155593237447598', 'https://www.facebook.com/BloombergBusinessweekVietnam', '2026-12-24T08:25:06Z', false),
('1155593360780919', 'https://www.facebook.com/BloombergBusinessweekVietnam', '2026-12-24T08:25:16Z', false),
('1215078644379476', 'https://www.facebook.com/nguoiquansat.thongtintaichinh', '2026-12-24T00:19:42Z', false),
('1214203461133661', 'https://www.facebook.com/nguoiquansat.thongtintaichinh', '2026-12-23T04:06:23Z', false),
('1214316801122327', 'https://www.facebook.com/nguoiquansat.thongtintaichinh', '2026-12-23T07:08:48Z', false),
('1216063190987962', 'https://www.facebook.com/coinminutesvn', '2026-12-24T05:33:33Z', false),
('1215976197663328', 'https://www.facebook.com/coinminutesvn', '2026-12-24T03:23:01Z', false),
('1215958374331777', 'https://www.facebook.com/coinminutesvn', '2026-12-24T02:55:52Z', false),
('1642076571293466', 'https://www.facebook.com/vietnamfinancevn', '2026-12-24T05:56:44Z', false),
('1642170874617369', 'https://www.facebook.com/vietnamfinancevn', '2026-12-24T08:10:41Z', false),
('1642152097952580', 'https://www.facebook.com/vietnamfinancevn', '2026-12-24T07:43:10Z', false),
('1813245954142551', 'https://www.facebook.com/tintuccoin68', '2026-12-18T09:35:40Z', false),
('1813006844166462', 'https://www.facebook.com/tintuccoin68', '2026-12-18T04:47:26Z', false),
('1817813453685801', 'https://www.facebook.com/tintuccoin68', '2026-12-22T04:40:16Z', false),
('1222205264082310', 'https://www.facebook.com/followinvn', '2026-12-22T05:01:01Z', false),
('1223682097267960', 'https://www.facebook.com/followinvn', '2026-12-23T05:01:26Z', false),
('1222460490723454', 'https://www.facebook.com/followinvn', '2026-12-22T11:00:51Z', false),
('2298937780915872', 'https://www.facebook.com/blogtienao', '2026-12-18T07:29:42Z', true),
('1597882415690832', 'https://www.facebook.com/Coin28vn', '2026-12-19T03:09:22Z', false),
('1155385207468401', 'https://www.facebook.com/BloombergBusinessweekVietnam', '2026-12-24T04:15:07Z', false),
('1155364004137188', 'https://www.facebook.com/BloombergBusinessweekVietnam', '2026-12-24T03:43:01Z', false),
('1155345024139086', 'https://www.facebook.com/BloombergBusinessweekVietnam', '2026-12-24T03:23:49Z', false),
('1772527454435870', 'https://www.facebook.com/vneconomy.vn', '2026-12-24T03:48:35Z', false),
('1772434597778489', 'https://www.facebook.com/vneconomy.vn', '2026-12-24T01:30:02Z', false),
('1772004521154830', 'https://www.facebook.com/vneconomy.vn', '2026-12-23T15:31:00Z', false),
('1231213452802215', 'https://www.facebook.com/5phutcrypto.tkv', '2026-12-23T02:31:24Z', true),
('1231325699457657', 'https://www.facebook.com/5phutcrypto.tkv', '2026-12-23T05:20:09Z', false),
('1230437286213165', 'https://www.facebook.com/5phutcrypto.tkv', '2026-12-22T13:15:46Z', false),
('1213710291182978', 'https://www.facebook.com/nguoiquansat.thongtintaichinh', '2026-12-22T16:13:37Z', false),
('1214118011142206', 'https://www.facebook.com/nguoiquansat.thongtintaichinh', '2026-12-23T02:03:38Z', false),
('1213580221195985', 'https://www.facebook.com/nguoiquansat.thongtintaichinh', '2026-12-22T14:15:00Z', false),
('1642040687963721', 'https://www.facebook.com/vietnamfinancevn', '2026-12-24T05:02:10Z', false),
('1641927561308367', 'https://www.facebook.com/vietnamfinancevn', '2026-12-24T02:22:12Z', false),
('1641986324635824', 'https://www.facebook.com/vietnamfinancevn', '2026-12-24T03:45:08Z', false),
('1212683251325956', 'https://www.facebook.com/coinminutesvn', '2026-12-21T02:54:21Z', false),
('1215103867750561', 'https://www.facebook.com/coinminutesvn', '2026-12-23T06:51:35Z', false),
('1214053151188966', 'https://www.facebook.com/coinminutesvn', '2026-12-22T08:33:09Z', false),
('1219998430969660', 'https://www.facebook.com/followinvn', '2026-12-20T02:01:08Z', false),
('1219540394348797', 'https://www.facebook.com/followinvn', '2026-12-19T15:01:21Z', true),
('1220430677593102', 'https://www.facebook.com/followinvn', '2026-12-20T12:01:08Z', false),
('1155338114139777', 'https://www.facebook.com/BloombergBusinessweekVietnam', '2026-12-24T03:20:41Z', false),
('1155326994140889', 'https://www.facebook.com/BloombergBusinessweekVietnam', '2026-12-24T03:10:18Z', false),
('1155320284141560', 'https://www.facebook.com/BloombergBusinessweekVietnam', '2026-12-24T03:01:09Z', false),
('1213578491196158', 'https://www.facebook.com/nguoiquansat.thongtintaichinh', '2026-12-22T13:46:51Z', false),
('1213180744569266', 'https://www.facebook.com/nguoiquansat.thongtintaichinh', '2026-12-22T12:30:01Z', false),
('1213472381206769', 'https://www.facebook.com/nguoiquansat.thongtintaichinh', '2026-12-22T11:45:04Z', false),
('1771743454514270', 'https://www.facebook.com/vneconomy.vn', '2026-12-23T11:02:00Z', false),
('1641882031312920', 'https://www.facebook.com/vietnamfinancevn', '2026-12-24T01:21:02Z', false),
('1771790441176238', 'https://www.facebook.com/vneconomy.vn', '2026-12-23T12:00:01Z', false),
('1771924861162796', 'https://www.facebook.com/vneconomy.vn', '2026-12-23T14:04:03Z', false),
('1641842507983539', 'https://www.facebook.com/vietnamfinancevn', '2026-12-24T00:18:13Z', false),
('1641861104648346', 'https://www.facebook.com/vietnamfinancevn', '2026-12-24T00:48:22Z', false),
('1230180096238884', 'https://www.facebook.com/5phutcrypto.tkv', '2026-12-22T07:43:57Z', false),
('1229523259637901', 'https://www.facebook.com/5phutcrypto.tkv', '2026-12-21T15:18:05Z', false),
('1229916149598612', 'https://www.facebook.com/5phutcrypto.tkv', '2026-12-22T00:54:33Z', false),
('1155252214148367', 'https://www.facebook.com/BloombergBusinessweekVietnam', '2026-12-24T01:22:26Z', false),
('1155246804148908', 'https://www.facebook.com/BloombergBusinessweekVietnam', '2026-12-24T01:15:05Z', false),
('1155250284148560', 'https://www.facebook.com/BloombergBusinessweekVietnam', '2026-12-24T01:19:08Z', false),
('1219201591049344', 'https://www.facebook.com/followinvn', '2026-12-19T08:01:14Z', false),
('1218132971156206', 'https://www.facebook.com/followinvn', '2026-12-18T08:01:23Z', false),
('1218309887805181', 'https://www.facebook.com/followinvn', '2026-12-18T12:00:56Z', false),
('1209521544975460', 'https://www.facebook.com/coinminutesvn', '2026-12-18T02:42:00Z', false),
('1209575454970069', 'https://www.facebook.com/coinminutesvn', '2026-12-18T03:57:30Z', false),
('1213222477898426', 'https://www.facebook.com/nguoiquansat.thongtintaichinh', '2026-12-22T05:53:22Z', false),
('1213174907903183', 'https://www.facebook.com/nguoiquansat.thongtintaichinh', '2026-12-22T05:12:29Z', false),
('1213383977882276', 'https://www.facebook.com/nguoiquansat.thongtintaichinh', '2026-12-22T09:45:21Z', false),
('1771659574522658', 'https://www.facebook.com/vneconomy.vn', '2026-12-23T09:06:08Z', false),
('1771654947856454', 'https://www.facebook.com/vneconomy.vn', '2026-12-23T09:00:06Z', false),
('1771612447860704', 'https://www.facebook.com/vneconomy.vn', '2026-12-23T08:00:02Z', false),
('1641284558039334', 'https://www.facebook.com/vietnamfinancevn', '2026-12-23T13:34:21Z', false),
('1641372591363864', 'https://www.facebook.com/vietnamfinancevn', '2026-12-23T15:05:57Z', false),
('1641391091362014', 'https://www.facebook.com/vietnamfinancevn', '2026-12-23T15:25:08Z', false),
('1229454836311410', 'https://www.facebook.com/5phutcrypto.tkv', '2026-12-21T14:04:30Z', false),
('1229258576331036', 'https://www.facebook.com/5phutcrypto.tkv', '2026-12-21T09:58:49Z', false),
('1229392826317611', 'https://www.facebook.com/5phutcrypto.tkv', '2026-12-21T12:55:31Z', false),
('1218094607826709', 'https://www.facebook.com/followinvn', '2026-12-18T07:01:09Z', true),
('1218055657830604', 'https://www.facebook.com/followinvn', '2026-12-18T06:00:58Z', false),
('1217975191171984', 'https://www.facebook.com/followinvn', '2026-12-18T04:00:52Z', true),
('1771533324535283', 'https://www.facebook.com/vneconomy.vn', '2026-12-23T06:00:03Z', false),
('1771501741205108', 'https://www.facebook.com/vneconomy.vn', '2026-12-23T05:15:01Z', false),
('1770849111270371', 'https://www.facebook.com/vneconomy.vn', '2026-12-22T14:24:49Z', false),
('1228918589698368', 'https://www.facebook.com/5phutcrypto.tkv', '2026-12-21T01:17:58Z', false),
('1226793436577550', 'https://www.facebook.com/5phutcrypto.tkv', '2026-12-19T00:27:58Z', false),
('1226964839893743', 'https://www.facebook.com/5phutcrypto.tkv', '2026-12-19T04:45:46Z', false),
('1864196295505951', 'https://www.facebook.com/thuancapital', '2026-12-23T07:30:02Z', false),
('1864407915484789', 'https://www.facebook.com/thuancapital', '2026-12-23T11:56:15Z', true),
('1865361155389465', 'https://www.facebook.com/thuancapital', '2026-12-24T07:57:09Z', false),
('1859107392681508', 'https://www.facebook.com/thuancapital', '2026-12-19T02:08:07Z', false),
('1861718509087063', 'https://www.facebook.com/thuancapital', '2026-12-21T07:00:14Z', false),
('1864186615506919', 'https://www.facebook.com/thuancapital', '2026-12-23T07:15:02Z', false),
('1858579096067671', 'https://www.facebook.com/thuancapital', '2026-12-18T15:19:19Z', false),
('1858565159402398', 'https://www.facebook.com/thuancapital', '2026-12-18T15:05:06Z', false),
('1858573416068239', 'https://www.facebook.com/thuancapital', '2026-12-18T15:13:49Z', false),
('1858117002780547', 'https://www.facebook.com/thuancapital', '2026-12-18T07:15:02Z', false),
('1857608419498072', 'https://www.facebook.com/thuancapital', '2026-12-17T19:16:59Z', false),
('1857602212832026', 'https://www.facebook.com/thuancapital', '2026-12-17T19:09:00Z', false),
('1857582959500618', 'https://www.facebook.com/thuancapital', '2026-12-17T18:44:19Z', false),
('1857452249513689', 'https://www.facebook.com/thuancapital', '2026-12-17T16:10:37Z', false),
('1627214906112293', 'https://www.facebook.com/MEXCVN', '2026-12-22T12:27:42Z', false),
('1628091509357966', 'https://www.facebook.com/MEXCVN', '2026-12-24T02:00:13Z', false),
('1627281146105669', 'https://www.facebook.com/MEXCVN', '2026-12-22T13:40:41Z', false),
('1624910826342701', 'https://www.facebook.com/MEXCVN', '2026-12-20T11:48:03Z', false),
('1624694603030990', 'https://www.facebook.com/MEXCVN', '2026-12-21T02:01:29Z', false),
('1623828643117586', 'https://www.facebook.com/MEXCVN', '2026-12-19T11:15:10Z', false),
('1164832259609766', 'https://www.facebook.com/MEXCVN', '2026-12-17T11:59:13Z', false),
('1623799586453825', 'https://www.facebook.com/MEXCVN', '2026-12-19T10:38:15Z', false),
('1623014393199011', 'https://www.facebook.com/MEXCVN', '2026-12-19T02:01:37Z', false),
('1621640576669726', 'https://www.facebook.com/MEXCVN', '2026-12-17T11:18:57Z', true),
('1224990050470498', 'https://www.facebook.com/followinvn', '2026-12-24T10:01:04Z', true),
('1232552639334963', 'https://www.facebook.com/5phutcrypto.tkv', '2026-12-24T10:01:51Z', false),
('1221162010575579', 'https://www.facebook.com/remitano', '2026-12-18T13:00:36Z', false),
('1226285386729908', 'https://www.facebook.com/remitano', '2026-12-23T09:00:28Z', false),
('1820221343438441', 'https://www.facebook.com/OKXVietnamOfficial', '2026-12-21T09:47:02Z', false),
('1821655933294982', 'https://www.facebook.com/OKXVietnamOfficial', '2026-12-22T13:08:50Z', false),
('1825379879589254', 'https://www.facebook.com/OKXVietnamOfficial', '2026-12-24T07:11:07Z', false),
('1234861112208985', 'https://www.facebook.com/binancevietnamese', '2026-12-24T07:13:31Z', false),
('1233626582332438', 'https://www.facebook.com/binancevietnamese', '2026-12-23T02:35:41Z', false),
('1233019109059852', 'https://www.facebook.com/binancevietnamese', '2026-12-22T13:00:08Z', false),
('1231894579172305', 'https://www.facebook.com/binancevietnamese', '2026-12-21T13:31:13Z', false),
('1230668832628213', 'https://www.facebook.com/binancevietnamese', '2026-12-20T08:00:04Z', true),
('1229421016086328', 'https://www.facebook.com/binancevietnamese', '2026-12-19T03:00:05Z', false)
on conflict (post_id) do nothing;

insert into public.news_items (post_id, coin, keep, headline, kind, text, page_name, page_url, post_url, posted_at, image, images) values
('1224990050470498', 'BTC', true, 'Sberbank mở giao dịch BTC bằng ruble và ghi nhận hơn 40.000 đăng ký ví', 'sự kiện', 'Sberbank đã mở tính năng giao dịch Bitcoin (BTC) và Ethereum (ETH) bằng đồng ruble trên ứng dụng và phiên bản web Sberbank Online. Tính năng hiện hỗ trợ Android và web; người dùng iOS cần chờ bản cập nhật ứng dụng.

Người dùng có thể mở ví tiền mã hóa, kiểm tra ví và giao dịch trong cùng một ứng dụng. Đến ngày 24/12, Sberbank ghi nhận hơn 40.000 đơn đăng ký ví, tăng từ 35.000 vào ngày 1/12.

Ngân hàng dự kiến hỗ trợ giao dịch USDT vào đầu năm 2027 và sẽ mở chức năng nạp, rút tài sản số từ các ví…', 'Followin - Nền Tảng Tin Tức Blockchain', 'https://www.facebook.com/followinvn', 'https://www.facebook.com/100088785432790/posts/1224990050470498', '2026-12-24T10:01:04Z', 'https://topic-watch-crypto.pages.dev/img/1224990050470498_0.jpg', '["https://topic-watch-crypto.pages.dev/img/1224990050470498_0.jpg"]'::jsonb),
('1864407915484789', 'BTC', true, 'Michael Saylor nói cần khoảng 20 tỷ năm để tấn công Bitcoin, lâu hơn tuổi thọ Mặt Trời', 'tin', 'Michael Saylor: mất khoảng 20 tỷ năm để thực hiện việc tấn công Bitcoin. Trong khi đó, Mặt Trời chỉ còn tồn tại khoảng 5 tỷ năm nữa.
😎', 'ThuanCapital', 'https://www.facebook.com/thuancapital', 'https://www.facebook.com/100057467953358/posts/1864407915484789', '2026-12-23T11:56:15Z', 'https://topic-watch-crypto.pages.dev/img/1864407915484789_0.jpg', '["https://topic-watch-crypto.pages.dev/img/1864407915484789_0.jpg"]'::jsonb),
('1231213452802215', 'BTC', true, 'Công ty nhà Trump chuyển 20% kho BTC để bán và thế chấp', 'tin', 'Công ty nhà Trump chuyển 20% kho BTC đi bán và thế chấp', '5 Phút Crypto', 'https://www.facebook.com/5phutcrypto.tkv', 'https://www.facebook.com/100077407160948/posts/1231213452802215', '2026-12-23T02:31:24Z', 'https://topic-watch-crypto.pages.dev/img/1231213452802215_0.jpg', '["https://topic-watch-crypto.pages.dev/img/1231213452802215_0.jpg"]'::jsonb),
('2298937780915872', 'BTC', true, 'Peter Schiff cảnh báo Bitcoin có thể đối mặt làn sóng bán tháo mới vào cuối năm', 'giá', 'Peter Schiff cảnh báo Bitcoin có thể đối mặt làn sóng bán tháo mới vào cuối năm', 'BLOG TIỀN ẢO', 'https://www.facebook.com/blogtienao', 'https://www.facebook.com/100023990186433/posts/2298937780915872', '2026-12-18T07:29:42Z', null, '[]'::jsonb),
('1218094607826709', 'BTC', true, 'Pieter Wuille công bố bản Waystone mới đề xuất nâng cấp Bitcoin chống mối đe dọa lượng tử', 'dự án', 'Nhà phát triển Bitcoin Pieter Wuille công bố phiên bản mới của Waystone, đề xuất nâng cấp mật mã nhằm tăng khả năng ứng phó của mạng lưới trước mối đe dọa từ điện toán lượng tử. Đề xuất được công bố ngày 18/12.

Phiên bản mới bổ sung loại đầu ra P2MR hỗ trợ chữ ký đường cong elliptic P-521, chữ ký SHRINCS dựa trên hàm băm và chữ ký lai kết hợp hai loại này. P2MR cũng có thể kết hợp với chữ ký secp256k1 hiện có.

So với các thiết kế trước, phiên bản này loại bỏ hoàn toàn cơ chế Tripwire và chức n…', 'Followin - Nền Tảng Tin Tức Blockchain', 'https://www.facebook.com/followinvn', 'https://www.facebook.com/100088785432790/posts/1218094607826709', '2026-12-18T07:01:09Z', 'https://topic-watch-crypto.pages.dev/img/1218094607826709_0.jpg', '["https://topic-watch-crypto.pages.dev/img/1218094607826709_0.jpg"]'::jsonb),
('1217975191171984', 'BTC', true, 'Binance đã chuyển 340.525 BTC khỏi 9 ví cũ và dự kiến chuyển toàn bộ BTC khách hàng', 'tin', 'Binance cho biết đã hoàn tất 80% quá trình nâng cấp bảo mật hậu lượng tử; phần còn lại sẽ hoàn tất trước ngày 31/01. Sàn cũng dự định chuyển toàn bộ Bitcoin (BTC) của khách hàng sang các địa chỉ mới, chỉ sử dụng một lần, trước cuối tháng 03.

Website và máy chủ giao dịch của Binance hiện chạy giao thức mã hóa hậu lượng tử trên mạng phân phối CloudFront của Amazon — tính năng này đã được Amazon bật mặc định từ tháng 09/2025. Hồ sơ công khai chỉ cho thấy hai thay đổi bên ngoài.

Ngày 06/12, Binanc…', 'Followin - Nền Tảng Tin Tức Blockchain', 'https://www.facebook.com/followinvn', 'https://www.facebook.com/100088785432790/posts/1217975191171984', '2026-12-18T04:00:52Z', 'https://topic-watch-crypto.pages.dev/img/1217975191171984_0.jpg', '["https://topic-watch-crypto.pages.dev/img/1217975191171984_0.jpg"]'::jsonb),
('1621640576669726', 'BTC', true, 'ETF Bitcoin giao ngay tại Mỹ rút ròng phiên thứ 5 liên tiếp, khoảng 1,06 tỷ USD', 'tin', '🔴 Điểm tin thứ 5, 17/12/2026

🕯️ BTC quanh $45,500, vàng giao ngay quanh $3,678, lợi suất trái phiếu Mỹ 10 năm 4.90%.

🔖 Coinbase phát hành 11 token tham chiếu quỹ ETF iShares của BlackRock (gồm IBIT) trên Base - token do Coinbase phát hành, không phải chứng chỉ quỹ.

✏️ Robinhood nộp hồ sơ xin giấy phép ngân hàng ủy thác quốc gia từ OCC để lưu ký tài sản mã hóa - mới là đơn xin, chưa được duyệt.

🔽 ETF Bitcoin giao ngay tại Mỹ rút ròng phiên thứ 5 liên tiếp, tổng khoảng $1.06 tỷ trong giai đoạn…', 'MEXC Tiếng Việt', 'https://www.facebook.com/MEXCVN', 'https://www.facebook.com/100064713979071/posts/1621640576669726', '2026-12-17T11:18:57Z', 'https://topic-watch-crypto.pages.dev/img/1621640576669726_0.jpg', '["https://topic-watch-crypto.pages.dev/img/1621640576669726_0.jpg"]'::jsonb)
on conflict (post_id) do nothing;

insert into public.prices (symbol, last_price, change_pct, quote_volume, at) values
('BTCUSDT', 48138.21, 1.7400, 204824366.99, '2026-12-24T10:18:23Z'),
('MXUSDT', 1.419, 0.4100, 760165.676, '2026-12-24T10:18:23Z')
on conflict (symbol) do nothing;

insert into public.sync_runs (apify_run_id, status, started_at, saved_at, posts_read, posts_ai, kept, error)
values ('seed-24-12', 'saved', '2026-12-24T10:00:00Z', '2026-12-24T10:18:23Z', 148, 11, 7, 'dữ liệu ban đầu từ crypto-data');
