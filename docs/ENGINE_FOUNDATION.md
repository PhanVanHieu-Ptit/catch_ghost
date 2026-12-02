# Nền tảng engine 3D — M0

**Cập nhật 02/12/2026:** interaction/cargo vật lý đã được bổ sung; hiện trạng
và giới hạn theo [Interaction System](INTERACTION_SYSTEM.md). Mô tả pickup
xóa collider/cờ mang mẫu bên dưới là lịch sử M0 ban đầu.

Ngày triển khai: **01/12/2026**. Đây là sandbox kỹ thuật solo “Buồng kiểm định
13”, độc lập với HUD mẫu và các nhiệm vụ đề xuất của GDD. Chưa có capture,
Living Artifacts, carry/inventory, rewards, server authority hoặc co-op.

## Chạy và điều khiển

Chạy `pnpm dev`, mở client, chọn **Vào prototype 3D** trên Bàn trực. Không cần
server cho sandbox; server trong lệnh dev vẫn phục vụ health/diagnostics.
Nếu chạy riêng client, chạy `pnpm build:runtime` trước.

- WASD hoặc mũi tên: di chuyển; kéo trên canvas: nhìn. Nút khóa con trỏ là tùy chọn,
  bị từ chối vẫn kéo để nhìn được. Click/chạm cảnh để lấy lại focus bàn phím.
- `E` hoặc nút tương tác: nhặt mẫu tím, mở cửa, xác nhận tại bảng xanh cuối hành lang.
  Có nút công tắc ở hai mặt vách để đóng/mở khi cánh cửa đã trượt lên cao.
- D-pad cảm ứng: mỗi pointer giữ một hướng riêng, độc lập với pointer kéo nhìn.
- `Esc`: pause/resume; nút **Chẩn đoán** hoặc phím backquote bật metrics/collider.
- Chất lượng thấp giảm DPR xuống 1 và tắt shadow; cao giới hạn DPR 1.5, bật shadow.
  Có độ nhạy, master volume, bật/tắt âm. Tùy chọn này chỉ sống trong phiên sandbox.
- Giảm chuyển động và tín hiệu bằng chữ dùng preferences hiện có; tôn trọng
  `prefers-reduced-motion`. Không có rung camera/chớp sáng. Âm chỉ bắt đầu sau
  thao tác bật âm; cue chữ và mục tiêu vẫn dùng được khi mute.

Mẫu kiểm định chỉ chuyển từ world sang `collected` một lần; không cấp inventory
hoặc phần thưởng. Nhặt tức thời là thao tác kiểm tra engine, không triển khai
channel pickup 0.4 giây/custody/carry của P0. Bảng kết thúc từ chối khi chưa nhặt mẫu.
Restart tạo session mới, không giữ trạng thái nhặt/cửa/kết thúc.

## Module đã triển khai

| Module            | Vị trí                                          | Trách nhiệm                                                       |
| ----------------- | ----------------------------------------------- | ----------------------------------------------------------------- |
| GameCanvas        | `apps/client/src/rendering/GameCanvas.tsx`      | R3F Canvas, Drei camera/grid, mesh/light/fog, collider lines      |
| SceneManager      | `apps/client/src/runtime/SceneManager.ts`       | Preload, nối adapter, snapshot store, lifecycle phiên             |
| GameLoop          | `packages/game-core/src/engine.ts`              | Fixed-step clock, pause, bounded catch-up, interpolation alpha    |
| EntityRegistry    | `packages/game-core/src/engine.ts`              | ID duy nhất, transform previous/current, active state             |
| PhysicsWorld      | `apps/client/src/physics/PhysicsWorld.ts`       | Rapier world/KCC capsule, collider/raycast, ownership/free        |
| InputManager      | `apps/client/src/input/InputManager.ts`         | Keyboard, drag/pointer lock, touch intentions, focus cleanup      |
| CameraController  | `apps/client/src/rendering/CameraController.ts` | First-person view, interpolated position, yaw/pitch               |
| AssetManager      | `apps/client/src/rendering/AssetManager.ts`     | Local texture preload/cache, material/geometry disposal           |
| AnimationManager  | `apps/client/src/rendering/AnimationManager.ts` | Three AnimationMixer registration, update, uncache                |
| AudioManager      | `apps/client/src/rendering/AudioManager.ts`     | Web Audio procedural cues, gesture unlock, pause/volume/disposal  |
| InteractionSystem | `packages/game-core/src/engine.ts`              | Fresh fixed-tick nearest-hit/reach query, active target           |
| DebugOverlay      | `apps/client/src/ui/DebugOverlay.tsx`           | FPS, frame ms, draw calls, entities, colliders, dropped time, XYZ |

Scene/tuning nằm ở `packages/content/src/prototype.json`, được Zod validate:
room + corridor, fixed furniture, cửa trượt, công tắc, capsule, pickup, start/end.
Dữ liệu này tách khỏi `docs/design/config` chưa playtest. Simulation không import
React, Three, Rapier, DOM hay networking; runtime nối physics qua interface.

## Clock và ownership

R3F `useFrame` gọi `SceneManager.tick(delta)`; `GameLoop` tích lũy thời gian,
chạy tối đa 5 bước 1/30 giây, rồi trả alpha để nội suy previous/current.
Physics chỉ bước trong fixed update. Rendering/camera/mixer chạy theo render delta;
không đặt transform hoặc collider từ UI. Đổi FPS không đổi số giây simulation
trong điều kiện không vượt catch-up cap. Thời gian dư khi stall dài bị bỏ và
hiển thị trong debug; không cố chạy bù vô hạn.

Pause, blur hoặc tab ẩn nhả input và dừng simulation/animation/audio. Resume
reset accumulator. Renderer vẫn có thể vẽ cảnh tĩnh và cập nhật metrics khi pause.
Simulation revalidate target tại tick xử lý action; collider gần nhất chặn ray
nên không tương tác xuyên tường. Cửa đang đóng xuống sẽ mở lại nếu aperture có người.

Input/clock/frame/scratch vectors dùng lại storage. `FixedStepRunner.advance`
nhận output storage tùy chọn, giữ API cũ cho caller hiện có. Không gọi React
setState theo frame. Zustand xuất snapshot mỗi 250 ms và sự kiện tương tác.
Rapier JS queries có thể cấp phát wrapper; debugRender cấp typed arrays nên chỉ
chạy 4 Hz khi debug bật. Không tuyên bố vòng lặp hoàn toàn không allocation.
Collider lines dùng GPU buffers dung lượng cố định 65,536 vertices, không bật mặc định.
Draw calls lấy renderer info của frame trước; FPS/frame time là trung bình theo
cửa sổ snapshot, không phải GPU timer hoặc benchmark.

Preload có ba đơn vị công việc thật: Rapier WASM, texture/materials, world/session.
Phần trăm theo số công việc, không theo số byte tải. Texture dùng fetch có abort/
timeout 15 giây, decode từ blob URL rồi revoke. WASM init được cache dùng chung;
không hủy init toàn cục khi một session bị đóng, nhưng session đã hủy không tạo world.
Lỗi preload, WebGL initialization/context loss hoặc lỗi render có fallback và retry/
quay về trạm. Dynamic import của sandbox được React Suspense và app error boundary bảo vệ.

Mỗi session sở hữu một cache geometry/material/texture, physics world, input và
AudioContext. Shared mesh dùng `dispose={null}`, AssetManager dispose đúng một lần.
R3F dispose geometry/material riêng của fixture/grid. Debug buffer/material và
mixers được WorldView cleanup; mixers stopAllAction/uncacheRoot. SceneManager free
Rapier controller/world, listeners, pointer lock, audio voices/nodes/context và
asset fetch/cache khi restart, rời cảnh, lỗi hoặc hủy load. Audio mặc định tắt.

## Kiểm chứng và giới hạn

- Vitest kiểm clock/registry/input/schema, Rapier floor/wall/door/LOS, pickup một
  lần, tuyến đến end, cùng chuyển động ở 30/60/144 FPS, pause, chống cửa kẹp người.
- Playwright dùng production build và WebGL thật trong Chromium: tuyến chơi,
  metrics, restart, lỗi asset/retry, context loss, cancel load và touch emulation.
- Kiểm UI prototype hiện có bằng suite E2E toàn repo; không thay các snapshot HUD
  thành trạng thái gameplay giả.

Chưa QA trên điện thoại/tablet thật, Safari/Firefox, gamepad gameplay hoặc phiên
chơi dài; chưa đo target FPS trên thiết bị tối thiểu. Cảnh chỉ có kinematic/fixed
colliders, chưa có dynamic cargo. Gravity/collision có trong sandbox nhưng chưa
có jump/crouch/stairs, AI, mission timer hoặc physics/network determinism.
Rapier compat đóng gói WASM base64 làm lazy chunk engine lớn (khoảng 5.3 MB trước
gzip); Vite cảnh báo chunk size. Production asset streaming/compression và
performance budgets cần được đo/tối ưu ở nhiệm vụ sau.

## Player Controller mở rộng — 01/12/2026

[Xem controller contract](PLAYER_CONTROLLER.md): WASD, sprint/crouch/jump, stamina,
state machine, remapping/hold-toggle, analog touch joystick, camera thứ ba tùy
chọn, KCC slope/stairs/ground/ceiling/clearance, camera clipping và avatar/audio
blockout. Mô tả WASD/D-pad ở trên là nền tảng ban đầu; controller mới thay
D-pad bằng joystick trên thiết bị có coarse pointer. Carrying có cờ nhặt mẫu;
Capturing/Incapacitated có API activity, chưa có hệ thống capture/damage nhiệm vụ.

## Tích hợp Interaction và Physics Objects — 02/12/2026

[Contract mới](INTERACTION_SYSTEM.md) thay pickup xóa collider và animation
quay mẫu bằng cargo dynamic có mass/custody/durability/recovery, quaternion
physics, registry/prompt, drop/place/rotate/inspect/device. Mô tả M0 ban đầu
ở trên giữ làm lịch sử; hiện trạng cargo theo contract mới. Co-op networking,
mission loop và rewards vẫn chưa có.
