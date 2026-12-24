# Ma trận kiểm tra Sprint 1

Theo làm rõ của người dùng ngày **24/12/2026**, ưu tiên bản **web trên desktop**.
Điện thoại thật hoãn sang QA thiết bị tiếp theo; không cần tạo app Android.
Emulation không được ghi thành kết quả điện thoại thật.

| Môi trường                            | Nguồn thông tin                                                     | Trạng thái/phạm vi                                                                      |
| ------------------------------------- | ------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Máy chạy công cụ                      | [Baseline host](baseline.json)                                      | OS/CPU/RAM thật của host; không suy model GPU từ CPU.                                   |
| Chromium desktop                      | Version, viewport, headless và renderer trong từng JSON performance | Automation production web; chưa thay kiểm tra browser người dùng hoặc đo thiết bị khác. |
| Chromium 390×844 / 844×390 / 768×1024 | E2E Lite touch/viewport                                             | Giả lập bố cục và pointer, không chứng nhận Android/iOS/tablet.                         |
| Desktop browser người chơi            | Thu tại mỗi phiên playtest                                          | Chưa có người tham gia; ghi model/OS/browser/input/mạng thực khi có.                    |
| Android thật                          | Chưa có thiết bị được chọn                                          | Hoãn; không chặn bàn giao engineering web theo ưu tiên mới.                             |
| iPhone/iPad/controller thật           | Chưa có thiết bị                                                    | Ngoài nghiệm thu Sprint 1.                                                              |

Phép đo startup dùng HTTP gzip xác nhận trên fixture `127.0.0.1:4183`, throttle
10 Mbps và RTT/latency 80 ms do CDP cấu hình. Đây là môi trường phòng thử trên
host đã ghi, không phải phép đo CDN/public hosting. Nếu đổi mạng hoặc server,
ghi lại metadata và không gộp mẫu khác điều kiện.
