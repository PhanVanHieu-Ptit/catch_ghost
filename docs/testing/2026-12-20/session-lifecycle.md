# Kiểm chứng game session lifecycle — 20/12/2026

Phạm vi: [Session lifecycle](../../SESSION_LIFECYCLE.md), `LiteSession` và
`SceneManager` cùng UI Lite/sandbox/movement tutorial. Working tree sạch trước
nhiệm vụ. Không thêm dependency, thay gameplay tuning, asset, protocol hoặc save.
Môi trường: Node **22.22.3**, pnpm **10.33.0**, Playwright **1.65.1**.

## Kết quả

| Kiểm tra                                                                                                                                                                                | Kết quả                                                                     |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `pnpm format:check`                                                                                                                                                                     | Pass                                                                        |
| `pnpm lint`                                                                                                                                                                             | Pass, gồm layer boundaries và runtime cycles                                |
| `pnpm typecheck`                                                                                                                                                                        | Pass toàn workspace; build cuối cũng kiểm client TypeScript                 |
| `pnpm test`                                                                                                                                                                             | 83 file pass, 1 skip; **601 test pass, 11 skip**; thêm **7 Node test pass** |
| `pnpm build`                                                                                                                                                                            | Pass; production build dùng cho E2E cuối                                    |
| `pnpm exec playwright test tests/e2e/lite-game.spec.ts tests/e2e/engine.spec.ts tests/e2e/architecture.spec.ts tests/e2e/experience.spec.ts tests/e2e/audio-system.spec.ts --workers=2` | **26 pass, 1 skip**, 1,8 phút, không retry/fail                             |
| `git diff --check` và local documentation links                                                                                                                                         | Pass                                                                        |

Test HTTP/WebSocket và Playwright chạy với quyền mở localhost sau khi sandbox
mặc định trả `listen EPERM 127.0.0.1`. Lượt chạy đầy đủ với localhost được phép
đã pass. Không sửa test socket để bỏ qua lỗi môi trường. 11 Vitest skip là
PostgreSQL integration chưa có DB; E2E skip là native Pointer Lock bị Chromium
headless từ chối theo gate có sẵn. Đây là tập E2E liên quan, không phải toàn bộ
suite của dự án.

## Hành vi được kiểm chứng

- Transition sai/trùng/muộn không có side effect; resume khôi phục đúng phase;
  READY không chạy clock trước start; RESULT/ERROR không thể resume.
- Lease giữ từ trước preload: từ chối load song song giữa Lite và sandbox;
  cancel/load lỗi trả lease; promise cũ không tạo world hoặc giải phóng lease mới.
- Abort tiếp tục có hiệu lực sau load; cleanup chịu lỗi vẫn trả lease. Callback
  frame/debug/attach/UI sau dispose không chạy physics hoặc publish lại.
- Pause dừng clock/extraction/input/audio; blur/tab ẩn pause, focus/tab hiện lại
  không tự resume. Resize giữ phiên và reset gestures; Canvas có kích thước hợp lệ.
- Lite thu thập thật qua collider/reach, extraction Success/Withdrawn,
  abandonment trong PAUSED hoặc trước khi renderer chunk tải xong, terminal một lần.
- Replay tạo run ID, registry/world/motor/ghost mới; bag/custody, health/stamina/
  battery, doors, clock, mission/result về trạng thái ban đầu. Tutorial replay và
  UI preferences/audio continuity tiếp tục pass.
- Preload timeout được xóa ngay khi dispose dù fetch/decoder chưa settle;
  WebGL/asset failure có retry, result unmount Canvas, menu exit rồi start lại
  không bị lease/listener cũ cản trở.
- Sandbox phát completion snapshot ngay cả khi chưa tới nhịp HUD, tránh dừng
  simulation trước khi UI biết lượt đã hoàn tất.

## Giới hạn

Production build còn cảnh báo annotation trong Zod và chunk lớn trên 500 kB,
gồm Rapier/shared renderer; không đổi warning threshold. Không có chứng nhận
thiết bị thật, mọi browser hoặc số đo performance mới. Solo không có trạng thái
DISCONNECTED; transport co-op tiếp tục dùng `LobbyConnection` hiện có. Các lab/
controller khác giữ lifecycle riêng. Không thay authority, DB/save hoặc nghiệm
thu full-map multiplayer.
