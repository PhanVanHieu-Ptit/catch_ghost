# Dạ Hành — kiểm tra trình bày thám hiểm

Ngày 22/12/2026. Thay đổi tập trung vào entry, scene presentation và HUD của
lượt solo hiện có; không thay balance, seed, AI, custody hoặc quyền thưởng.

- `/` và `/#lite` mở màn chuẩn bị có cảnh kho 3D tĩnh, kit/mã ca và VI/EN.
- `/#station` giữ bàn trực, các hệ thống và công cụ cũ. Back/forward, deep
  link và công cụ performance được cập nhật theo entry này.
- Trong lượt có đèn/găng góc nhìn thứ nhất, nền gạch, tủ hồ sơ, biển chữ nội
  bộ và vạch dẫn qua cửa thật. Các chi tiết không tạo vật cản gameplay mới.
- HUD đọc mục tiêu, thời gian, túi và threat thật. Đủ quota đổi hướng dẫn
  quay về; chỉ extraction commit mới tạo kết quả thu hồi.

## Kết quả kiểm tra

- `pnpm lint`: qua, gồm boundary và dependency cycle checks.
- `pnpm typecheck`: qua toàn workspace và tools.
- `pnpm test`: 613 pass, 11 skip; các test Node dependency graph/provenance/
  visual assets đều qua. Các test server cần quyền mở loopback; lần chạy
  sandbox bị EPERM, lần chạy được cấp quyền đã qua. Không có PostgreSQL test
  database để chạy nhóm test đang skip.
- Route unit tests sau đổi entry: 2/2 qua.
- `pnpm build`: qua; còn cảnh báo kích thước chunk của bundle Three/Rapier
  và chú thích Rollup trong Zod. Không thêm dependency.
- `pnpm assets:visual:check`: qua sau khi sinh lại manifest/credits public.
- `pnpm content:lite:check`: qua, runtime/mirror/schema không đổi luật.
- Prettier trên các file được sửa và `git diff --check`: qua. Các tài liệu
  design đang nằm trong `.prettierignore` được kiểm tra nội dung thủ công.
- Vite startup với metrics URL bị chặn, diagnostics bật/tắt: 2/2 qua.
- Bộ Lite trước đổi entry: 10/10 E2E qua, gồm thu đủ quota/rút thành công,
  rút sớm/replay, EN quiet kit, lobby hẹp, touch/look độc lập, pause/resize/
  blur/context loss và bỏ lượt khi chunk renderer còn tải.
- Sau đổi entry, bộ E2E toàn dự án: **98 pass, 3 skip** (101 test, hai worker).
  Các test bị skip gồm online wallet/account khi thiếu test database và pointer
  lock cần môi trường headed; không tính các test này là đã qua.
- Sau thu gọn HUD điện thoại: lint/typecheck/build qua; **6/6 E2E liên quan
  qua**, gồm entry/history, kit EN, lobby hẹp, audio pressed state/pause/recovery
  và hai luồng touch. Ảnh Chromium desktop/390 px kiểm tra trực tiếp không có
  lỗi JavaScript hoặc tràn ngang; không thay bước simulation.

## Giới hạn

Đây vẫn là prototype solo, chưa art production, chưa playtest độ vui hoặc
cân bằng với người chơi, chưa benchmark GPU yếu/whole-run hoặc kiểm thiết bị
cảm ứng thật. Kiểm tra viewport/touch trên Chromium không chứng nhận mobile.
Không bổ sung full-map co-op hoặc ghép tiến trình từ các hệ thống cũ vào Lite.

Provenance: [DH-DES-LITE-002](../../ORIGINALITY.md#archive-presentation--dh-des-lite-002),
manifest `dh-lite-gameplay-001`; không nhập tài sản từ game tham chiếu.
