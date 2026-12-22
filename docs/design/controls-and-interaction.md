# Điều khiển và tương tác

**Ưu tiên:** P0 desktop/touch; P1 shared interactions; P2 gamepad tùy chọn.
Phụ thuộc: [custody/physics](physics-and-artifacts.md), [UI](ui-ux-accessibility-localization.md).
Tuning: `cfg.interaction`, `cfg.player`, `cfg.ux`.

## Input actions

| Action | Desktop mặc định | Tablet/mobile | Luật |
| --- | --- | --- | --- |
| Move / look | WASD hoặc mũi tên / mouse | Joystick trái / kéo vùng nhìn | Normalize vector; giữ cường độ analog; không tăng tốc khi đi chéo. |
| Sprint / crouch | Shift / Ctrl | Nút sprint / crouch | Có hold/toggle; mutually exclusive. |
| Interact | E | Nút tương tác ngữ cảnh | Giữ theo channel, có toggle hỗ trợ; hiển thị verb/duration. |
| Use / tune | Chuột trái / wheel hoặc phím bước | Nút use / slider + nút bước | Không yêu cầu wheel hay multitouch chính xác. |
| Secondary / cadence | Chuột phải / R | Nút nhịp | Chuyển recipe rời rạc; không xung đột reload. |
| Tool slots | Phím số | Thanh chọn tool | Không dùng tool cầm tay khi hai tay đang bận. |
| Drop | G | Nút hạ đồ có xác nhận với seal | Hạ an toàn; không throw vào người. |
| Flashlight | F | Nút đèn | Đèn đeo người, hoạt động khi hai tay bận. |
| Ping | Q | Nút ping/ngữ cảnh giữ | Rate limit, không lấy tọa độ hidden entity. |
| Profession skill | X | Nút skill | Cùng validation như equipment action. |
| Notebook / menu | Tab / Esc | Nút hồ sơ / menu | Solo pause; co-op không pause, có nhãn cảnh báo. |

Key bindings là defaults có thể đổi ở settings. Interaction không phụ thuộc
pointer lock: Esc mở menu/release look; vào lại cần thao tác chủ động. Touch
không có hover/right-click bắt buộc; keyboard-only có menu focus và tune bằng bước.

## Chọn mục tiêu và channel

Target candidate phải trong reach, LOS, đúng scene/session và còn trạng thái
cho phép. Ưu tiên tâm reticle, sau đó khoảng cách; có outline và verb trước khi
nhấn. Nếu revive và nhặt đồ cùng reticle, ưu tiên revive người Downed; người
chơi có thể đổi candidate bằng nút lựa chọn, không giấu vật khác vĩnh viễn.

Channel lưu actor, target, action ID, start time và điều kiện duy trì. Mỗi actor
chỉ giữ một channel chủ động; sprint, nhận damage hoặc đổi tool hủy channel
tương tác cầm tay. Calibration cần đứng yên; scan/capture cho đi walk trong
phạm vi nhưng không sprint. Hold-toggle bắt đầu bằng một lần bấm, bấm lại hủy;
validation/cancel vẫn giống hold thật, không là tự động hoàn thành.

Simulation/server revalidate mỗi tick. Progress UI là dự báo, chỉ event xác
nhận mới chuyển ownership/consume item. Channel bị hủy không tự động chọn
một vật khác khi target mất. Không auto-spam cho đến khi tương tác thành công.

## Tranh chấp và cứu mắc kẹt

- `Pickup/Deposit/Revive/CaptureSeal` có lock entity; thắng theo sequence/ID
  trong contract. Người thua nhận lý do, không mất pin/item oan.
- Mở cửa kiểm tra sweep/cargo clearance; không dùng cửa để kẹp người hoặc seal.
- Unstuck yêu cầu giữ tại chỗ, actor mắc geometry được kiểm tra bằng physics,
  cooldown và anomaly cost. Chuyển tới safe point gần nhất trong cùng reachable
  component, không vượt objective gate. Cargo được hạ trước, không teleport theo.
- Không có safe point: pause solo hoặc đánh dấu lỗi authoritative; dừng cho
  support/abort có journal, không gửi người vào extraction như đường tắt.

## Edge cases

- Focus blur/cửa sổ thông báo: release move/use, không giữ sprint vô hạn.
- Pointer lock bị từ chối: menu hướng dẫn và drag-look fallback, không màn hình kẹt.
- Multi-touch di chuyển + nhìn + interact: độc lập pointer IDs; nhả một ngón
  không nhả action của ngón khác. UI không nhận input xuyên xuống world.
- Menu đang mở: keyboard nhập tên/chat không gửi lệnh movement.
- Sau blur/menu reset, key repeat không khôi phục movement; phải nhả/bấm mới.
- Joystick reset cả pointer owner và núm khi blur/tab ẩn/resize/disable/unmount;
  ngón cũ sau resume không tái kích hoạt, vẫn hỗ trợ ngón look độc lập.
- Ping target hết tồn tại: giữ vị trí last-known với dấu cũ, không theo hidden ghost.
- Reach/LOS thay đổi sát completion: chỉ hoàn tất nếu còn hợp lệ ở server tick.

## Acceptance criteria

- **CI-01 (P0):** complete core loop bằng keyboard/mouse và bằng touch, không
  cần hover, wheel, right-click hoặc microphone.
- **CI-02 (P0):** cùng duration/điều kiện cho hold và toggle; focus blur dừng input.
- **CI-03 (P0/P1):** interaction qua tường/ngoài reach/stale ID bị reject; UI
  hiển thị lý do, không commit lạc target.
- **CI-04 (P1):** hai client nhặt/deposit một item chỉ chuyển custody một lần.
- **CI-05 (P0):** unstuck hợp lệ cứu khỏi geometry nhưng không rút ngắn tuyến
  cargo hoặc tăng reward; cooldown không reset qua pause/reconnect.


## Bổ sung hiện trạng M0 — 01/12/2026

[Sandbox engine M0](../ENGINE_FOUNDATION.md) đã có WASD/arrows, drag/pointer lock,
touch D-pad nhiều pointer, E/nút tương tác, pause/blur release và raycast reach/LOS.
Nhặt mẫu kiểm định tức thời không thực hiện pickup channel/carry của P0; chưa có
revive, target cycling, ping, unstuck hoặc gamepad gameplay.

## Player controller M0 mở rộng

[Contract triển khai](../PLAYER_CONTROLLER.md) và [tuning](config/player-controller.default.json)
quy định motor hiện tại. Space nhảy tùy chọn; không bắt buộc platforming. Có
remap trong phiên, hold/toggle sprint/crouch, joystick analog thật và touch look
độc lập. Jump là edge; blur/lock loss/pause xóa cả latch. Instant interaction
M0 đi qua state Interacting một tick, không hoàn thành channel/custody P0.

## Interaction sandbox mở rộng — 02/12/2026

[Contract triển khai](../INTERACTION_SYSTEM.md) thay thế pickup xóa collider M0
bằng registry/prompt/action priority và cargo dynamic. Có G thả, V đặt, R/T xoay,
I hồ sơ, U dùng máy đo; cả nút UI/remap VI/EN. Ray reach/LOS/permission được
kiểm lại lúc commit; target hủy không commit. Chưa có mission channel/revive/ping
hoặc multiplayer transport. Baseline kỹ thuật: `config/interaction-objects.*.json`.
