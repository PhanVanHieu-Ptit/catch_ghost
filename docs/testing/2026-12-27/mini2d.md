# Mini-game 2D — bàn giao 27/12/2026

Theo yêu cầu chuyển sang 2D, entry mặc định đã đổi thành ca trực tại Ga tàu số 0.
Phạm vi: một màn solo, Mai Khuê điều khiển được, hai linh thể, ba loại cổ vật,
mở/kết truyện ngắn, thu thập/rút lui/kết quả/replay. [Contract](../../MINI_GAME_2D.md).
Working tree có thay đổi staged/unstaged từ trước; không reset, stage hoặc commit lại.
Không thêm dependency, backend hoặc tài khoản giả. Art từ image_gen tích hợp,
PNG nguyên byte, prompt/checksum/provenance trong manifest; không lấy asset game tham khảo.

## Kiểm chứng kỹ thuật

| Kiểm tra                                                          | Kết quả                                                                            | Bằng chứng                                 |
| ----------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------ |
| Lint, boundaries/cycles                                           | Pass                                                                               | [lint](logs/lint-final.txt)                |
| TypeScript workspace/tools                                        | Pass                                                                               | [typecheck](logs/typecheck-final.txt)      |
| Toàn bộ unit/integration + CLI assets/dependency                  | 644 Vitest pass, 11 PostgreSQL skip vì chưa có ECONOMY_TEST_DATABASE_URL; CLI pass | [test](logs/test-final.txt)                |
| Logic 2D sau lần đưa hệ số hiệu ứng vào tuning                    | 12 tests pass, gồm schema, simulation và Rapier                                    | [rules](logs/mini2d-rules-final.txt)       |
| Runtime/design JSON/schema drift                                  | Pass                                                                               | [config](logs/config-final.txt)            |
| Asset bytes, provenance, dimensions, RGBA atlas; parity assets cũ | Pass                                                                               | [assets](logs/assets-final.txt)            |
| Build standalone Lite                                             | Pass; còn cảnh báo chunk Three/Rapier lớn                                          | [Lite](logs/build-lite-final.txt)          |
| Build full/dev                                                    | Pass; còn cảnh báo chunk lớn                                                       | [full](logs/build-full-final.txt)          |
| Full build default2D → bàn trực → trở lại/history                 | 1 Chromium test pass trên cổng riêng 2597/4197                                     | [navigation](logs/e2e-full-navigation.txt) |
| Standalone production browser                                     | 6/6 Chromium pass, 47,9 giây                                                       | [E2E](logs/e2e-final.txt)                  |

Bộ browser dùng production static server riêng, không cần Colyseus/database cho Lite.
Các test socket và máy chủ browser cần chạy ngoài giới hạn localhost của sandbox.
Cổng full mặc định 2567 có tiến trình sẵn nên dùng cổng riêng; không dừng tiến trình đó.

Sáu tình huống browser: màn mở 2D và di chuyển thật/không request GLB; đi trong map
nhặt cốc/vé/chuông rồi rút `success` 105 điểm và replay túi rỗng; mute/unmute,
pause/settings không reset và xác nhận rút sớm; viewport 390×844 với joystick
di chuyển/VI–EN/no horizontal overflow; chặn PNG rồi retry thành lượt mới;
pause trước khi texture xong vẫn giữ timer 03:00 tới khi tiếp tục.

Các lỗi phát hiện và đã sửa: grid quá thô làm mất đường tới phòng phải; margin
navigation kẹt mép Rapier; ưu tiên nhặt lại đồ thả ở cửa; ma đánh qua mép vùng
an toàn; tự đi còn dư hủy extraction khi bấm E; asset tải xong làm chạy lại lượt
đang pause. Test pause chụp snapshot sau khi pause đã publish, tránh so với HUD
10 Hz của thời điểm trước pause. Asset test dùng kích thước PNG thực 1585×992.

## Ảnh chụp runtime

Đây là ảnh từ trình duyệt chạy game, không phải mockup hoặc concept.

![Đang chơi với túi ba cổ vật](images/mini2d-bag-ready.png)

[Màn mở](images/mini2d-intro.png) · [Bắt đầu ca](images/mini2d-playing.png) ·
[Kết quả 105 điểm](images/mini2d-success.png) · [Màn hẹp/joystick](images/mini2d-mobile.png).

## Cách xem

`pnpm dev:lite` khi phát triển. Bản đóng gói: `pnpm build:lite`, sau đó
`pnpm preview:lite --port 4283 --strictPort`; mở http://127.0.0.1:4283.
Artifact `dist/lite/`. Full build dùng `/` hoặc `/#lite` cho 2D, `/#lite3d` cho
bản kho 3D cũ. Các hash trong standalone Lite đều mở mini-game.

WASD/mũi tên hoặc bấm điểm để đi; E tương tác, Shift chạy, F đèn, Escape pause.
Màn hẹp có joystick và nút hành động. Mỗi lượt 180 giây, ba HP, ba ô túi.
Tương tác dừng đường tự đi; chủ động di chuyển hủy rút lui.

## Giới hạn còn lại

Cần chủ dự án review mỹ thuật/cảm giác chơi và QA trên điện thoại, GPU/trình duyệt
thật; Chromium màn hẹp chưa chứng nhận hiệu năng hay toàn bộ thao tác cảm ứng.
Chưa triển khai campaign sáu chương, bốn nhân vật chơi được, co-op cùng map hoặc
progression account trong bản 2D. Không nghiệm thu P1 bằng kết quả mini-game.
Ba PNG runtime khoảng 6,1 MB; build vẫn chứa Three/Rapier theo stack đã chỉ định,
chưa benchmark tải mạng chậm hoặc FPS thiết bị. Gamepad và định vị canvas bằng
screen reader chưa được nghiệm thu. Có giảm chuyển động, tăng tương phản,
phụ đề/tín hiệu thị giác và âm lượng; vẫn cần accessibility playtest.
