# Web Lite — kết quả kiểm chứng

Phạm vi: [profile solo](LITE_GAMEPLAY.md), trên nền commit `ce6fbfb` với các
thay đổi Lite trong working tree. Không chứng nhận co-op, thiết bị thật hoặc
cân bằng người chơi.

| Kiểm tra             | Kết quả                                                                                                                                       |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm check` cuối    | PASS: format, lint/boundaries, assets/provenance, content/schema/config, typecheck, tests và build                                            |
| Vitest               | 76 file pass, 1 file PostgreSQL skip; **576 test pass, 11 skip**, 0 fail                                                                      |
| Node asset tests     | 4 pass                                                                                                                                        |
| Unit/physics Lite    | 18 test: terminal/custody, pickup, slots/kg/drop, hiding/LOS, AI attack, deadline, seed/nav, Rapier/cửa, pause/dispose và bỏ lượt lúc loading |
| E2E cuối, một worker | **7 pass**: 5 ca Lite và 2 ca base/engine chạy lại                                                                                            |
| Local Markdown links | 201 đường dẫn tồn tại; 6 path trong manifest Lite tồn tại                                                                                     |
| `git diff --check`   | PASS                                                                                                                                          |

Năm ca Lite dùng production client + server localhost thật trong Chromium:

1. Đi qua cửa, thu 80 điểm tại hai phía kho bắc, quay về và đạt Success.
2. Nhặt cổ vật, xác nhận rút sớm, nhận đúng 25 điểm và replay sạch.
3. Bật audio, pause/resume trả focus về canvas, khôi phục WebGL và bỏ lượt.
4. Hai pointer joystick/look độc lập, cancel nhả input; VI/EN, 390×844,
   844×390, 768×1024 và ảnh kiểm tra bố cục.
5. Giữ chunk renderer chưa tải xong, bỏ lượt và nhận kết quả không tạo canvas.

## E2E toàn bộ và phần chưa giải quyết

Lượt toàn bộ hai workers trước các chỉnh sửa test cuối có **86 pass, 3 fail,
3 skip**. Fail gồm:

- Base: đường đi bằng thời gian cố định không tới prompt Workshop.
- Engine: kỳ vọng đứng lên sau crouch chưa đạt.
- Lite rút sớm: ngắm theo góc cố định trượt collider khi vị trí dừng khác nhau.

Test Lite đã đổi sang điều khiển và ngắm theo pose thực, không đổi quyền
pickup/geometry để làm test pass. Hai ca base/engine pass trong lượt chạy riêng
cùng 5 ca Lite cuối. Lượt song song chưa sạch; chưa xác định đầy đủ nguyên nhân
hai ca cũ và không coi chúng là đã sửa chỉ vì chạy lại pass. Không sửa gameplay
của base/engine hoặc nới assertion của chúng trong nhiệm vụ này.

Một lượt E2E sớm hơn kéo dài bất thường khoảng 3,6 giờ, có 29 fail; giữ riêng
log, không dùng làm bằng chứng PASS hoặc quy nguyên nhân cho code/môi trường
khi chưa đủ dữ liệu. Lượt toàn bộ tiếp theo mất khoảng 3,8 phút như trên.

11 unit/integration PostgreSQL skip vì không cấu hình test DB. Ba E2E skip
gồm native Pointer Lock headless và hai ca cần PostgreSQL. Không gọi các ca
skip là đã kiểm chứng. Build còn cảnh báo chunk lớn, đặc biệt Rapier.

Log trong phiên làm việc: `/tmp/lite-check-final.log`,
`/tmp/lite-targeted-final.log`, `/tmp/lite-all-e2e-final.log` và
`/tmp/lite-all-e2e.log`. Screenshot/trace nằm trong `test-results/` và có thể
bị lần chạy Playwright kế tiếp thay thế.

Chưa có mobile/controller thật, benchmark whole-run trên máy yếu, heap soak,
playtest/balance hoặc full-suite PASS trên bản cuối. Đây là các gate tiếp theo.
