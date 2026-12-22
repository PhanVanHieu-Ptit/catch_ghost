# Kiểm tra khởi động — 23/12/2026

Tái hiện `pnpm dev` thất bại với `Port 5173 is already in use`: phiên Vite
chạy riêng từ lượt kiểm tra trước còn hoạt động. `concurrently --kill-others`
dừng cả workspace khi client thoát; đây là xung đột tiến trình, không phải
lỗi build hoặc simulation.

Đã dừng đúng phiên Vite cũ do agent khởi tạo, sau đó chạy lại `pnpm dev` từ
root để khởi động TypeScript watch, client và server cùng nhau. Không sửa mã
game, không tự đổi cổng và không dừng tiến trình ngoài phạm vi dự án.

Kiểm chứng trực tiếp trên phiên vừa khởi động:

- Client tại `127.0.0.1:5173` và `localhost:5173`: HTTP 200.
- Server health tại `127.0.0.1:2567/health`: HTTP 200.
- Chromium: mở trang chủ, chọn Bắt đầu lượt, đạt trạng thái PLAYING, di
  chuyển bằng W, Escape tạm dừng và tiếp tục thành công.
- Không có page error hoặc request thất bại trong lượt smoke này.

README bổ sung cách xử lý cổng bị chiếm. Chỉ chỉnh tài liệu; không chạy lại
toàn bộ unit/E2E/build vì không thay mã. Smoke trên Chromium không xác nhận
trình duyệt hoặc GPU cụ thể của người dùng.
