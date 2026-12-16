# Guest safety, privacy & retention — 16/12/2026

Đây là chính sách kỹ thuật cho prototype hiện có. Chưa có đăng ký email/password,
social login, voice chat, free-text chat, tin nhắn riêng hoặc dịch vụ analytics.
Game hướng thiết kế khoảng 16+ theo GDD; chưa có phân loại độ tuổi chính thức
hoặc hệ thống xác minh tuổi/guardian. Không yêu cầu ngày sinh để bật preset chat.

## Giao tiếp và quyền riêng tư

- Guest bắt đầu với communication `off` và public nickname visibility `false`.
  Khi tự bật giao tiếp, chỉ dùng ping/câu định sẵn/emote thuộc enum đã duyệt.
- Biệt danh tự chọn vẫn hiển thị với đồng đội trong phòng. Không nhập tên thật,
  số điện thoại, email hoặc thông tin riêng tư vào biệt danh.
- Mute chặn tín hiệu người gửi trên server trước replication cho người nhận;
  unmute khôi phục những tín hiệu chưa hết TTL. Block chặn social hai chiều và
  ngăn guest đó chia sẻ phòng khi join, gồm kiểm tra lại sau reservation.
- Block không di chuyển hoặc loại người đã ở cùng trận. Có thể rời phòng hoặc
  dùng nút xóa toàn bộ block list của phiên guest. Không thay reward/custody.
- Host xem reason enum/target của report trong phòng; không nhận reporter ID,
  IP, token hoặc nội dung tự do. Host chỉ kick Waiting/Preparing; ban theo guest
  session áp dụng tới khi phòng dispose. Không kick giữa trận.
- Report chỉ là hồ sơ local trong process. Chưa có đội tiếp nhận, escalation,
  appeals hoặc bằng chứng điều tra durable; UI nói rõ giới hạn này. Report host
  không tự động tạo xử phạt hoặc gửi cho cơ quan/dịch vụ ngoài.
- Guest mới có thể né mute/block/ban. Không thu fingerprint thiết bị hoặc PII
  để giả vờ giải quyết giới hạn đó. Persistent safety/moderation là release gate.

## Dữ liệu được giữ

| Dữ liệu                                                        | Mục đích / nơi lưu                                                   | Hết hiệu lực và dọn dẹp                                                                                      |
| -------------------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Guest ID ngẫu nhiên, nickname, HMAC token                      | Auth `nightshift`; capability trong sessionStorage của tab           | Token 24 giờ theo multiplayer tuning; connection hết hạn bị chấm dứt; mất key khi server restart             |
| Preferences/mute/block                                         | RAM server, khóa theo guest session                                  | Cùng TTL guest; cleanup mỗi 60 giây và khi truy cập; mất khi restart                                         |
| Report: room, reporter/target guest ID, reason enum, thời điểm | RAM server; giới hạn 10.000 report, không free text                  | Hết hiệu lực 7 ngày; cleanup tối đa chu kỳ 60 giây, mất khi restart; phòng đóng không còn UI đọc             |
| Địa chỉ peer HTTP/upgrade                                      | Chỉ làm key rate limit trong RAM; không dùng forwarded IP tùy ý      | Map tối đa 10.000 key/limiter; key idle 60 giây được cleanup mỗi 60 giây; xóa khi server đóng; không ghi log |
| Economy token hash, wallet/save/backup, ledger/journal         | PostgreSQL tùy chọn; token gốc chỉ trả về client và lưu localStorage | Chủ động xóa qua UI; account đủ điều kiện purge sau 180 ngày inactive                                        |
| Corrupt-save quarantine                                        | Chẩn đoán và khôi phục server save                                   | Purge sau 7 ngày; worker chạy startup và mỗi giờ                                                             |
| Solo saves/exports/settings                                    | IndexedDB/localStorage/download do người dùng kiểm soát              | Giữ trên thiết bị; xóa bằng quản lý site data hoặc xóa file export; không upload vào server                  |
| Application logs                                               | Event code, tên loại lỗi, thông số khởi động tối thiểu               | Không token, URL DB, raw payload/save/report hoặc thông tin cá nhân; chưa có log collector/retention service |

Purge economy chạy startup và mỗi giờ, tối đa 100 inactive account/lượt; backlog
có thể kéo dài. Lease đang hoạt động hoặc settlement pending được giữ để tránh
mất/nhân đôi reward; cần operator xử lý job lỗi rồi mới xóa. Đăng nhập và ghi
transaction cập nhật `updated_at`. Không tự dọn reward receipts của account còn
tồn tại vì làm vậy có thể phá idempotency hoặc corrupt-save recovery.

## Xóa tài khoản economy

1. Mở Tiếp vận → Tài khoản online → kết nối bằng capability hiện tại.
2. UI giải thích dữ liệu mất vĩnh viễn, yêu cầu nhập chính xác `DELETE`.
3. Server chỉ dùng account ID từ auth, kiểm tra active lease/pending job và khóa
   transaction cùng settlement. Request không có quyền chọn account khác.
4. Xóa token hash, wallet/save/backup, transaction snapshots, quarantine và các
   completed job chứa account. Nếu bất kỳ bước SQL lỗi, rollback toàn bộ.
5. Sau ACK commit, client xóa capability localStorage và hiển thị đã xóa. Socket
   cũ không còn dùng được wallet đã xóa; auth token cũ bị từ chối.

Solo saves giữ nguyên. Receipt của đồng đội có thể giữ room actor ID ngẫu nhiên
trong fingerprint manifest lịch sử; account mapping của người xóa bị loại bỏ.
Guest identity/report `nightshift` độc lập, không được gắn với economy account.
Mất capability không có email/password recovery hoặc cách chứng minh quyền sở hữu
bằng PII. Chỉ xóa localStorage không phải yêu cầu xóa dữ liệu trên máy chủ.

Chưa có backup ngoài PostgreSQL được quản lý trong dự án. Trước khi bật backup
production phải xác định thời hạn (đề xuất tối đa 30 ngày), bảo vệ quyền đọc,
và thử restore có áp dụng lại deletion để account đã xóa không sống lại.
Đây là việc vận hành còn mở, không phải khả năng đã được kiểm chứng.
