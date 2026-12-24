# Findings Sprint 1

Các finding gồm công cụ/diagnostics và favicon trang web; chưa quan sát lỗi chặn gameplay
trong hai lượt regression baseline. Không dùng số test pass để kết luận độ vui.

| ID     | Vấn đề và bằng chứng                                                                                                      | Sửa và kiểm tra                                                                                                                                                                                             | Trạng thái                                |
| ------ | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| S1-F01 | `RenderAudit` chỉ duyệt Mesh nên atlas của ma Sprite không được cộng vào source texture estimate.                         | Tách `sourceTextureBytes`, tính cả Sprite, khử trùng texture dùng chung, loại render targets; hai unit test.                                                                                                | Đã sửa; unit và benchmark pass.           |
| S1-F02 | Gauges texture/geometry/programs vẫn giữ số live cuối sau khi renderer bị hủy; dễ đọc nhầm thành tài nguyên chưa cleanup. | Cleanup đưa counters về 0, thêm `liteSessionActive` theo ResourceScope; soak kiểm các gauge sau kết quả.                                                                                                    | Đã sửa; hai soak pass counters.           |
| S1-F03 | Pilot mới của công cụ đo cache ấm còn màn Results khi `goto` trỏ cùng URL/hash; không thấy chuẩn bị và timeout.           | Dùng reload khi cùng URL. Giữ báo cáo [pilot lỗi](../../performance/sprint1-baseline-pilot.json) và [pilot chạy lại](../../performance/sprint1-baseline-pilot-reload.json); năm cặp đầu đã chạy thành công. | Đã sửa trong công cụ; không sửa gameplay. |

## S1-F04 — Favicon bị 404

Collector nghiêm ngặt bắt 404 `/favicon.ico` trong
[lượt startup trước sửa HTML](../../performance/sprint1-web-startup-final.json).
Game vẫn chơi được nhưng có request lỗi. Đã khai báo SVG nội bộ có sẵn làm
icon tab, đồng bộ provenance/manifest và thêm assertion response lỗi vào test
entry/history. Check/build, 2/2 entry E2E và năm cặp startup verified đã pass; không bỏ qua request lỗi.

## Phần còn mở

**Cập nhật ưu tiên 24/12/2026:** [Sprint 2 hiện hành](../../sprints/SPRINT_02.md)
ưu tiên MVP solo chơi được. Đóng gói tối thiểu S2-01 đã hoàn thành;
tách graph sâu, S2-02 và S2-03 hoãn sau MVP, trừ khi cản trở chơi thực tế.
Các finding tối ưu vẫn mở, không xem là đã sửa.

- **S1-H01 — Chưa có playtest người mới.** Đã chuẩn bị guide/template; số người
  tham gia hiện là 0. Chưa có cơ sở chốt onboarding, độ vui hoặc balance.
- **S2-01 — Đóng gói player Lite.** Sprint 1 chưa có build riêng; Sprint 2 đã
  thêm `pnpm build:lite`, output `dist/lite/`, không mount shell/controller
  ngoài scope. Full/dev và save cũ giữ nguyên. [Bàn giao](../sprint-02/README.md)
  đã kiểm static/ZIP không backend; tách sâu dependency/content graph tiếp tục hoãn.
- **S2-02 — Tối ưu tài nguyên theo thiết bị mục tiêu.** Nén HTTP và cache được
  kiểm trên localhost; chưa có phép đo hosting/CDN hoặc máy yếu. Asset PNG
  truyền tải và source texture sau decode là hai ngân sách khác nhau.
- **S2-03 — Heap chưa được chứng minh ổn định.** Soak đầu sau warm-up tăng
  18.222.568 → 19.969.208 byte qua mười lượt, trong khi DOM/listeners và canvas/
  session counters không tăng. Đuôi tăng chậm hơn; chưa đủ retained-path evidence
  để quy thành leak cụ thể hoặc tuyên bố không leak. Cần soak dài/snapshot riêng.
- **DEVICE-01 — Mobile thật hoãn.** Theo ưu tiên mới của người dùng, Sprint 1
  bàn giao engineering web; touch/viewport emulation không chứng nhận điện thoại.

Không đổi quota, clock, damage, AI, map, custody, extraction, phần thưởng,
dependency hoặc save trong các patch này.
