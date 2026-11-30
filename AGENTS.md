# DA HANH — Quy ước phát triển dự án

## Ngữ cảnh bền vững

Dự án: **DA HANH – NIGHTSHIFT ANOMALY (Dạ Hành – Hồ sơ dị giới)**.
Đây là game web 3D co-op horror extraction dành cho 1–4 người, bối cảnh
Việt Nam hư cấu năm 2042. Người chơi thuộc Trạm Điều Tra Số 13, điều tra
hiện tượng Đêm Lệch Pha, thu hồi cổ vật và nghiên cứu linh thể.

Đọc các tài liệu liên quan trước khi làm việc:

- `docs/PRODUCT_BRIEF.md`: tầm nhìn, gameplay, yêu cầu sản phẩm.
- `docs/game-design-document.md`: GDD tổng thể và scope P0/P1/P2.
- `docs/design/README.md`: chỉ mục đặc tả hệ thống, design contract và acceptance.
- `docs/design/config/`: baseline balance/content và schema đề xuất; chưa có runtime loader.
- `docs/ARCHITECTURE.md`: kiến trúc mục tiêu và ranh giới module.
- `docs/ROADMAP.md`: thứ tự triển khai và điều kiện hoàn thành từng mốc.
- `docs/ORIGINALITY.md`: nguyên tắc thiết kế nguyên bản, nguồn gốc tài sản.
- `assets/licenses.json`: manifest giấy phép tài sản thực tế.

Đây là định hướng dài hạn. Không diễn giải roadmap thành danh sách tính năng
đã tồn tại. Kiểm tra codebase và báo cáo đúng hiện trạng trước mỗi nhiệm vụ.
Chỉ dẫn trực tiếp mới của người dùng có ưu tiên hơn tài liệu dự án.

GDD v0.1 bổ sung thiết kế đề xuất, chưa phải canon đã được người dùng phê
duyệt hoặc balance đã playtest. P0 là vertical slice solo; P1 mới là MVP
co-op. Khi sửa gameplay rules, đồng bộ design contract, đặc tả, JSON tuning
và acceptance matrix; không chỉ sửa prose ở một nơi.

## Stack đã được chỉ định

- Client: React, TypeScript **strict mode**, Vite.
- 3D: Three.js, React Three Fiber, Drei.
- Physics: Rapier.
- State: Zustand.
- Multiplayer: Colyseus, WebSocket; server authoritative.
- Backend: Node.js, PostgreSQL, Redis.
- Kiểm thử: Vitest, Playwright.
- Triển khai: Docker, Nginx.
- Giao diện: CSS Modules hoặc CSS thuần, sử dụng design tokens.

Không tự ý đổi stack. Chỉ thêm dịch vụ và dependency khi nhiệm vụ cần đến;
không tạo server, database hoặc kết nối giả để tuyên bố đã hỗ trợ multiplayer.
Nếu phiên bản hoặc API chưa rõ, kiểm tra tài liệu chính thức và dependency
thực tế; không bịa phiên bản hoặc kết quả chạy lệnh.

## Quy trình trước và trong mỗi nhiệm vụ

1. Kiểm tra file, Git status và chức năng hiện có; giữ nguyên thay đổi của người dùng.
2. Xác định module liên quan và đọc hướng dẫn tại module nếu có.
3. Phân tích yêu cầu, dependency và ảnh hưởng đến chức năng hiện có.
4. Nêu implementation plan ngắn gọn trước khi sửa mã.
5. Triển khai đầy đủ trong phạm vi nhiệm vụ; không để nút bấm hay luồng giả.
6. Viết/cập nhật test có ý nghĩa cho logic và hành vi thay đổi. Không tạo test
   chỉ để kiểm tra chính cấu trúc implementation hoặc cho chỉnh sửa tài liệu đơn thuần.
7. Chạy lint, typecheck, test và build phù hợp với phần đã thay đổi khi các lệnh
   đó tồn tại. Nếu chưa có cấu hình hoặc bị lỗi môi trường, ghi rõ; không nói đã pass.
8. Cập nhật tài liệu và manifest khi có thay đổi tương ứng.
9. Báo cáo kết quả, cách kiểm tra, giới hạn và phần chưa hoàn thành.

Với thay đổi chỉ có tài liệu, kiểm tra nội dung, đường dẫn và định dạng;
không bịa ra lệnh lint/test/build khi dự án chưa cấu hình chúng.

## Nguyên tắc kiến trúc và gameplay

- Ưu tiên prototype single-player chơi được trước multiplayer.
- Tách simulation, rendering, networking, persistence và UI.
- Không đặt logic game phức tạp trực tiếp trong React components.
- Không cập nhật React state theo từng frame. Frame loop dùng runtime/ref;
  UI nhận snapshot có chọn lọc hoặc sự kiện qua Zustand.
- Balance và định nghĩa nhiệm vụ, cổ vật, linh thể, thiết bị phải data-driven.
- Simulation có timestep rõ ràng, có thể kiểm thử độc lập với renderer.
- Server xác thực input, tương tác, capture, extraction và rewards; client
  không có quyền tự quyết vị trí hợp lệ, phần thưởng hoặc dữ liệu tiến trình.
- Module sở hữu tài nguyên phải có lifecycle và cleanup: GPU assets, physics,
  audio, listeners, timers, subscriptions, sockets.
- Thiết kế cho desktop, tablet và mobile; có điều khiển cảm ứng và cấu hình
  chất lượng phù hợp. Kiểm tra thực tế trước khi tuyên bố hỗ trợ thiết bị.
- Hỗ trợ tiếng Việt và tiếng Anh; dùng khóa i18n cho nội dung hiển thị.
- Có accessibility settings, tối thiểu hướng đến giảm chuyển động/chớp sáng,
  phụ đề hoặc tín hiệu thay thế âm thanh, điều chỉnh âm lượng và độ nhạy.
- Duy trì sắc thái kinh dị nhẹ kết hợp hài hước, thiết kế và thế giới nguyên bản.

## Sở hữu trí tuệ

Chỉ tham khảo ở cấp độ thể loại. Không sao chép tên, thương hiệu, nhân vật,
sinh vật, bản đồ, model, texture, animation, UI, icon, hiệu ứng nhận diện,
âm thanh, nhạc, cốt truyện, lời thoại hoặc mã nguồn của IP khác.

Không sử dụng tài sản thiếu giấy phép hoặc nguồn gốc. Khi thêm tài sản,
ghi lại provenance, tác giả, giấy phép, nghĩa vụ attribution và chỉnh sửa
trong manifest. Thiết kế nội bộ phải được ghi nhận trong hồ sơ nguyên bản.
