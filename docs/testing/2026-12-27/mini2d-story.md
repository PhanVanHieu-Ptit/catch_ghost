# Truyện Ga tàu số 0 — bàn giao 27/12/2026

Yêu cầu: bổ sung nhiều cốt truyện vào bản 2D. Đã thêm sáu hồ sơ liên tiếp,
18 manh mối, 18 dòng liên lạc, 12 lựa chọn, ba kết cục và tám nhân vật bằng
chữ VI/EN. Mai Khuê là nhân vật điều khiển; sáu hồ sơ cùng dùng một ga hiện có.
[Contract](../../MINI_GAME_2D_STORY.md) ghi nội dung, luật mở truyện và giới hạn.
Baseline Git `d450a8d`, working tree sạch khi bắt đầu; không reset/commit/stage.
Không thêm dependency, ảnh, âm nhạc, voice hoặc dịch vụ bên ngoài.

## Kiểm tra

| Kiểm tra                                      | Kết quả                                                                               | Bằng chứng                                                           |
| --------------------------------------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Lint, dependency boundaries/cycles            | Pass                                                                                  | [lint](story-logs/lint.txt)                                          |
| TypeScript workspace/tools                    | Pass                                                                                  | [types](story-logs/typecheck.txt)                                    |
| Formatting                                    | Pass                                                                                  | [format](story-logs/format.txt)                                      |
| Vitest toàn workspace + CLI dependency/assets | 650 pass, 11 PostgreSQL integration skip vì thiếu ECONOMY_TEST_DATABASE_URL; CLI pass | [tests](story-logs/tests.txt)                                        |
| Runtime/design catalog/schema/save schema     | Pass                                                                                  | [config](story-logs/config.txt)                                      |
| Provenance manifest, byte parity asset cũ     | Pass                                                                                  | [assets](story-logs/assets.txt)                                      |
| Build Lite và full                            | Pass; còn cảnh báo chunk Three/Rapier lớn và annotation Zod                           | [Lite](story-logs/build-lite.txt), [full](story-logs/build-full.txt) |
| Production browser 2D                         | 9/9 Chromium pass                                                                     | [browser](story-logs/browser-final.txt)                              |

Sáu test unit/integration mới kiểm tra schema/ref/VI–EN; discovery từ custody thật
và de-dup; radio time/alert/hide; chặn tiến độ khi fail/withdraw/thiếu loại đồ;
chạy sáu ca MiniRun tới kết quả và cả ba ending; local save/reload, quota,
JSON/version không đọc được vẫn chơi/lưu trong phiên và không ghi đè save cũ.

Browser kiểm tra pickup thực, mở ký ức, lựa chọn/mở hồ sơ sau kết quả và replay
sạch; fixtures progress để đọc hồ sơ sau/khóa hồ sơ/VI–EN; pause reader; ca cuối
đi thật, nhặt ba loại đồ, rút success rồi chọn home/sealed và đọc lại sau reload.
Fixture progress dùng shape save/cấu hình thiết kế, không gọi reducer production
để tạo bằng chứng test. Ma/HP/clock/cargo không bị chỉnh trong browser. Các đoạn
đi lấy đồ dùng chạy và tắt đèn, phù hợp cơ chế tránh ma; balance không đổi.

Điện thoại chỉ được kiểm viewport 390×844 và joystick bằng browser, chưa QA
trên phần cứng thật. Không tuyên bố đã kiểm chéo Firefox/Safari, save cloud,
co-op, gamepad hoặc campaign nhiều map. Full build compile pass; không chạy lại
toàn bộ E2E của các hệ thống/lab cũ vì thay đổi giới hạn trong entry 2D.

## Ảnh runtime

Ảnh từ Chromium chạy production build, không phải concept hoặc mockup.

![Nhật ký hồ sơ](story-images/mini2d-story-journal.png)

[Màn nhận ca](story-images/mini2d-intro.png) ·
[HUD/manh mối](story-images/mini2d-bag-ready.png) ·
[Màn hẹp](story-images/mini2d-mobile.png) ·
[Kết cục (có tiết lộ truyện)](story-images/mini2d-story-ending.png).

## Cách xem

`pnpm build:lite` rồi `pnpm preview:lite --port 4283 --strictPort`, mở
http://127.0.0.1:4283. Màn nhận ca có Hồ sơ điều tra, Đọc giao ca và Nhật ký.
Mang ba cổ vật về, gồm loại bắt buộc trên HUD, rồi chọn xử lý phát hiện để mở
hồ sơ kế. Nhật ký giữ dấu nhớ đã thấy sau khi ca kết thúc, kể cả mất đồ; không
cấp reward online. Key `da-hanh:mini2d-story:v1` độc lập với save trước đây.
Có thể chơi lại hồ sơ cũ để bổ sung ký ức hoặc đổi lựa chọn; đọc nhật ký trong
ca sẽ pause và đóng về menu pause trước khi người chơi tiếp tục.
