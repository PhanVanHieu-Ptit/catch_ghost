# Player Controller — sandbox solo M0

**Rà soát 22/12/2026:** motor/input/camera được tái sử dụng trong Web Lite;
thêm Hiding/Captured và đồng bộ interaction channel. Phần sandbox M0 dưới đây
giữ phạm vi lịch sử; contract tích hợp mới ở cuối tài liệu.

**Cập nhật 02/12/2026:** interaction/cargo vật lý đã được bổ sung; hiện trạng
và giới hạn theo [Interaction System](INTERACTION_SYSTEM.md). Mô tả pickup
xóa collider/cờ mang mẫu bên dưới là lịch sử M0 ban đầu.

Ngày triển khai: **01/12/2026**. Mở **Vào prototype 3D** từ Bàn trực.
Controller chạy trong sandbox hiện có; chưa có nhiệm vụ, capture gameplay,
damage/revive, inventory vật lý hoặc multiplayer authoritative.

## Điều khiển

| Chức năng  | Desktop mặc định                              | Cảm ứng                                        |
| ---------- | --------------------------------------------- | ---------------------------------------------- |
| Di chuyển  | WASD / mũi tên                                | Joystick analog trái; giới hạn vector độ dài 1 |
| Nhìn       | Mouse khi khóa con trỏ; giữ kéo khi chưa khóa | Kéo trên canvas, pointer riêng                 |
| Chạy / cúi | Shift / Ctrl, hold hoặc toggle                | Giữ nút Chạy nhanh / Cúi; hỗ trợ toggle        |
| Nhảy       | Space, một lần mỗi lần bấm                    | Nút Nhảy                                       |
| Tương tác  | E                                             | Nút theo mục tiêu hiện tại                     |
| Pause      | Esc                                           | Nút Tạm dừng                                   |

**Đổi phím**: focus ô action rồi bấm phím mới. Phím trùng action khác hoặc
không hỗ trợ bị từ chối; Tab/Esc giữ chức năng UI. Binding, toggle, camera,
bobbing và âm lượng áp dụng trong phiên sandbox. Click/chạm canvas để trả
focus gameplay sau khi dùng settings; nhập trong ô settings không di chuyển người.
Pointer Lock chỉ bắt đầu bằng thao tác nút; bị từ chối có drag fallback.
Mất lock, blur, tab ẩn, pause và dispose đều xóa held/toggle/queued input.

First person là mặc định. Third person có arm 2.5 m, avatar blockout nội bộ,
sphere sweep chống xuyên tường và góc. Cả hai camera có nội suy fixed tick và
làm mượt độ cao/tư thế; camera arm làm mượt riêng, collision tính lại sau đó.
Ray tương tác lấy mắt nhân vật và hướng input ở tick hiện tại; không cho phép
camera thứ ba tương tác vòng qua góc tường. Khi cúi/leo bậc, camera có độ trễ
làm mượt nhỏ so với ray tại mắt simulation. Avatar blockout chưa là nhân vật cuối.

Bobbing mặc định **tắt**, có checkbox bật. Giảm chuyển động của game hoặc hệ
điều hành bắt buộc tắt bobbing và giữ pose animation tĩnh. Footsteps là cue
Web Audio tự tổng hợp, chỉ phát khi bật âm và có quãng đường thực trên mặt đất;
không phát khi chỉ đẩy vào tường hoặc ở trên không. Có caption VI/EN, volume
và stamina meter; âm thanh không là điều kiện để chơi.

## Ranh giới module

- `packages/game-core/src/player.ts`: motor/state machine độc lập DOM/React/Three/
  Rapier, input intent, stamina, jump/gravity, load rules và gameplay activity.
- `packages/content/src/prototype.json`: tuning runtime, Zod kiểm tra trước tạo world.
  [Design baseline](design/config/player-controller.default.json) và
  [schema](design/config/player-controller.schema.json) đồng bộ section `controller`.
  Đây là baseline kỹ thuật chưa playtest, không là full design-config loader.
- `apps/client/src/input/InputManager.ts`: bindings/action mapping, keyboard/mouse/
  touch, latch, focus/Pointer Lock và cleanup. Không quyết định vị trí hoặc state.
- `apps/client/src/physics/PhysicsWorld.ts`: KCC capsule, contact/ground/ceiling,
  slide, autostep, snap, stance clearance và camera sphere sweep; sở hữu/free Rapier.
- `apps/client/src/rendering/`: camera, avatar và Three mixer cross-fade 0.16 s;
  upper/lower track độc lập để chân vẫn đi khi tay đang mang/thu phục; animation
  không đẩy collider. `AudioManager` sở hữu Web Audio nodes.
- `SceneManager`: fixed tick 30 Hz, snapshot Zustand 4 Hz; render loop dùng ref/
  runtime object. Không `setState` React theo frame. React chỉ đổi settings/UI.

Motor nhận timestep `(0, 0.1]` giây; pause không gọi prepare/resolve.
`prepare` sinh displacement, adapter chạy physics rồi `resolve` nhận contact và
quãng đường thực. Input jump được consume một lần, không tự nhảy lại khi tiếp đất.
Trong networking sau này, gửi intent có sequence/session qua protocol và chạy
motor với physics/validation của server; API này chưa triển khai networking.

## State machine và luật

Ưu tiên: **Incapacitated → Jumping/Falling → Interacting → Capturing → Carrying
→ Crouching → Running/Walking → Idle**. Posture crouched và grounded là thuộc tính
độc lập, nên mang mẫu vẫn cúi được. State mô tả activity có ưu tiên cao nhất,
không thay thế Active/Downed/Lost của nhiệm vụ.

- Idle/Walking/Running/Crouching theo movement, contact và input. Sau resolve,
  không có dịch chuyển thực thì không báo Walking/Running khi đẩy vào tường.
- Sprint 5 m/s, walk 3.2, crouch 1.6; diagonal normalize, giữ cường độ analog.
  Cúi ưu tiên sprint. Sprint chỉ drain khi có movement intent và grounded;
  đẩy tường vẫn tiêu stamina do đang cố chạy. Không drain khi đứng/cúi/airborne.
- Stamina 100, drain 18/s, regen 15/s sau 1.5 s không sprint. Tick cạn chỉ dùng
  tốc độ sprint trong phần thời gian có thể chi trả; cạn về walk. Chờ hồi 20
  trước khi sprint lại để tránh dao động walk/run khi vẫn giữ nút.
- Jump vận tốc đầu 4.5 m/s, gravity 9.81, terminal 18; chỉ jump từ grounded,
  không crouched/capturing/incapacitated/two-handed carry. Chạm trần xóa vận tốc
  đi lên, tiếp đất xóa vận tốc rơi. Không yêu cầu jump để hoàn thành tuyến M0.
- Capsule đứng radius 0.3, half-height 0.55; cúi half-height 0.25, giữ chân tại
  chỗ bằng local collider offset, mắt hạ 0.6 m. Không đứng dậy khi capsule đầy
  đủ còn overlap vật cản. Slide slope 50°, climb tối đa 45°, bậc tối đa 0.3 m,
  mặt đặt chân tối thiểu 0.2 m, snap xuống 0.2 m. Snap/autostep tắt khi đi lên
  trong jump; autostep chỉ bật khi grounded. Không tự bước qua vật quá cao.
- `beginInteraction()` chỉ chấp nhận người grounded, không capturing/incapacitated.
  M0 cửa/nhặt/bảng kết thúc là hành động tức thời với state Interacting trong
  tick commit; reach/LOS được kiểm tra lại bằng collider gần nhất. Không phải
  channel hold của nhiệm vụ P0. Hoàn tất sandbox đóng băng simulation.
- Nhặt mẫu thực tế bật Carrying đến cuối phiên; mẫu là cờ thu hồi sandbox,
  không mô phỏng spring cargo/inventory. `setActivity` cung cấp carrying,
  twoHanded, loadKg, capturing và incapacitated cho gameplay/server sau này.
  Capturing chặn sprint/jump nhưng cho walk; Incapacitated chặn movement ngang,
  jump và interaction nhưng vẫn chịu gravity. Chưa có input giả để kích capture
  hoặc gục khi hệ thống đó chưa tồn tại.
- Two-handed hoặc load vượt soft cap 12 kg chặn sprint; speed load giảm tuyến
  tính đến 0.55 ở hard cap 28 kg, clamp một lần. Chặn pickup quá hard cap vẫn
  thuộc inventory gameplay chưa triển khai, không thuộc input/motor.

## Kiểm chứng và giới hạn

Vitest kiểm tra movement, normalize/analog/yaw, stamina, FPS/pause, state/activity,
jump/terminal/ceiling, footsteps và mapping. Integration dùng Rapier WASM thật
cho walls/door, floor, jump/ceiling, low beam/stand clearance, stairs/high step,
dốc 20°/65° và camera wall/corner sweep. Three test kiểm tra cross-fade và camera.
Playwright kiểm tra tuyến sandbox cũ, stamina/run/crouch/remap/jump/camera options,
Pointer Lock fallback, lock-loss/blur và joystick/touch look đa pointer. Kết quả chạy thực tế ghi trong báo
cáo tác vụ; browser emulation không là chứng nhận thiết bị mobile thật.

Chưa có glTF/skinned character, footstep material library, moving platform,
network reconciliation hoặc kiểm thử thiết bị thật. Không suy diễn milestone
M1/P1 đã hoàn thành từ controller M0.

Trong Chromium headless của môi trường phát triển, native Pointer Lock bị từ
chối với `WrongDocumentError` dù canvas connected và thuộc document hiện tại.
Test native được skip riêng khi gặp đúng lỗi này; fallback và lock-loss handler
vẫn được kiểm tra. Cần QA Pointer Lock native bằng browser desktop tương tác.

## Tích hợp cargo vật lý — 02/12/2026

[Interaction System](INTERACTION_SYSTEM.md) thay cờ nhặt mẫu bằng quyền giữ
rigid body. Activity carrying/twoHanded/loadKg lấy từ custody mỗi fixed tick;
thả/đặt/mất owner xóa tải ở tick kế. Motor drain theo load khi đi bộ mang đồ,
đứng lại hồi sau delay. Mẫu không bị xóa khi nhặt; door/end vẫn raycast được
qua vật đang giữ. Phần mô tả cờ mang mẫu ban đầu ở trên đã được thay thế.

## Rà soát controller dùng chung — 22/12/2026

- Tái dùng motor fixed 30 Hz, KCC Rapier, input và animation mixer; numeric
  tuning của `prototype.json.controller`, `lite.default.json` và design baseline/
  schema giữ nguyên. Walk/run và cường độ analog được normalize một lần ở motor.
- Activity bổ sung `hiding`, `captured`, `interacting`. Ưu tiên Captured → Hiding
  → Incapacitated → airborne → Interacting → các state cũ. Hide/Captured chặn
  di chuyển ngang, jump/sprint, footsteps và `beginInteraction`; gravity vẫn chạy.
  Hide tự cúi, gameplay sở hữu tương tác ra chỗ nấp; Captured không là Capturing.
- Lite truyền channel pickup/extraction vào Interacting đến commit/cancel; hidden
  vào Hiding; kết quả Dead vào Captured trước khi dừng session. Cửa tương tác
  tức thời vẫn có Interacting trong tick thành công. Không thêm cơ chế bắt/cứu,
  thay điều kiện reach/LOS hoặc thay balance tử vong hiện có.
- Camera giữ nội suy ngang và exponential smoothing tư thế/arm; adapter lấy AABB
  ngang từ geometry solid tĩnh, trừ cameraRadius, clamp đích trước sphere sweep.
  Door/cargo di động không mở rộng footprint. Giới hạn này không thay collider
  tường/góc, không là nav polygon cho bản đồ nhiều tầng.
- Prompt và notice thay đổi phát snapshot ngay; vị trí/stamina/timer giữ cadence
  HUD cấu hình, không phát application state theo render frame.
- Blur/menu reset loại bỏ key repeat cũ, cần nhả/bấm mới. Joystick reset intent,
  owner và núm khi blur/tab ẩn/resize/disable/unmount; không nhận move từ ngón cũ
  sau resume. Knob dùng ref/style, không React state theo pointer move.
- Regression dùng Rapier thật ở 15/30/60/144 FPS và frame không đều, kiểm sliding
  tường; camera smoothing nhiều FPS; Vitest kiểm state/channel/captured/cadence.
  Playwright kiểm WASD/arrows, menu/blur, touch nhiều pointer/cancel và reset
  joystick sau resize/menu. Browser emulation chưa thay kiểm thử thiết bị thật.
