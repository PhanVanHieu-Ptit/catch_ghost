# Interaction và Physics Objects — sandbox solo M0

Triển khai **02/12/2026**. Mở **Vào prototype 3D** từ Bàn trực. Đây là tương tác
và cargo vật lý trong sandbox, chưa là inventory nhiệm vụ, Living Artifacts,
extraction/rewards hoặc co-op qua mạng. Colyseus hiện vẫn chỉ có diagnostics.

## Thử trong sandbox

| Thao tác      | Phím mặc định | Hành vi                                                                                    |
| ------------- | ------------- | ------------------------------------------------------------------------------------------ |
| Tương tác     | E             | Nhặt, tham gia giữ khung khi đủ đội, cửa/công tắc, dùng máy đo hoặc kết thúc theo mục tiêu |
| Thả           | G             | Nhả toàn bộ quyền giữ, triệt vận tốc để hạ bằng trọng lực; không ném                       |
| Đặt           | V             | Nhìn xuống mặt phẳng trong 2.2 m; khung xanh cho vị trí hợp lệ, cam khi bị chặn            |
| Xoay          | R / T         | Đổi góc mục tiêu ±15°, Rapier áp từng bước có kiểm tra khoảng trống                        |
| Xem hồ sơ     | I             | Xem vật đang giữ hoặc cổ vật đang nhắm; có khối lượng và độ bền thực                       |
| Dùng thiết bị | U hoặc E      | Máy đo bên phải mẫu tím tiêu 10/100 pin và ghi độ bền cargo gần máy                        |

Cue ngữ cảnh giữ tối thiểu 1.2 s trước khi được cue bước chân thay thế.
Tất cả action có nút UI và remap trong phiên. Blur/pause/dispose xóa queued
commands; giữ phím không lặp pickup/drop/rotate. Prompt và telemetry lấy snapshot
4 Hz; action luôn kiểm tra ray và quyền giữ lại tại fixed tick 30 Hz. Xem
[Player Controller](PLAYER_CONTROLLER.md) cho movement/camera/touch. Thiết bị
hết pin hoặc tay bận không tiêu pin; máy đo không tạo evidence nhiệm vụ.

Mẫu Chuông Im (3 kg), Hòm Đếm Nhịp (22 kg, hai tay), Khung Đồng Nhịp (40 kg,
hai người) là fixture nội bộ, chưa phải canon. Bệ mẫu cao 0.2 m có thể bước qua.
Mẫu tím phải đang được mang hoặc thực sự nằm gần bảng cuối mới kết thúc được;
đã nhặt rồi bỏ lại trong phòng không đủ điều kiện. Độ bền về 0 vẫn mang được.

## Module và dữ liệu

- `packages/game-core/src/interaction.ts`: `Interactable`, `InteractionRegistry`,
  `InteractionDetector`, options/prompt có action, priority và disabled reason.
  Collider gần nhất che toàn bộ mục tiêu phía sau; trong một mục tiêu, ưu tiên
  action hợp lệ rồi priority lớn hơn, tie theo action ID. Khi pickup bị khóa,
  inspect vẫn khả dụng. Target bị hủy hoặc đổi permission bị reject lúc commit. Registry revision
  ngăn prompt cũ tác động lên instance đăng ký lại cùng ID. `destroyEntity` hủy
  body/ownership/inspection/prompt một lần, giữ tombstone cho renderer.
- `packages/game-core/src/objects.ts`: `PhysicsObjectSystem`, actor/custody, tải,
  pair constraints, drop/place/rotate, durability và recovery; không DOM/React/
  Three/Rapier/networking. Physics port được inject; caller là authority duy nhất.
- `apps/client/src/physics/PhysicsWorld.ts`: rigid body dynamic, mass, CCD,
  spring, damping, sweep/overlap/support queries, rotation và impact events.
  Adapter sở hữu và free world/controller/event queue, cleanup body maps.
- `PrototypeSimulation` nối interactions với motor, cửa và thiết bị; renderer
  chỉ nội suy position/quaternion, highlight và vẽ placement preview. Không
  animation nào tự quay cargo tách khỏi collider. Không cập nhật React mỗi frame.
- `packages/content/src/prototype.json.objects` là tuning runtime, Zod validate
  trước khi tạo world. Baseline đồng bộ ở
  [interaction-objects.default.json](design/config/interaction-objects.default.json),
  [schema](design/config/interaction-objects.schema.json). Chưa playtest balance.
  Per-entity `cargo`/`device` cũng được validate; không chấp nhận mass mỗi người
  vượt hard cap, thiếu metadata, cặp không dùng hai tay hoặc pin không đủ một lượt.

## Custody và lực mang

`world → waiting (vật cần hai người) → carried → world`; lỗi pose dùng `recovery`.
Một actor có tối đa một vật đang giữ; một vật có 1 hoặc 2 owner theo definition.
Pickup kiểm tra Active, slot, hard cap, reach và LOS ngay trước transaction.
Lệnh xử lý nối tiếp theo thứ tự authority nhận; cùng vật một người, chỉ lần
pickup đầu thành công. Domain không nhận tọa độ đặt từ UI: place tự raycast lại.
Mọi pose do physics trả về. Multiplayer sau này phải xác thực input/actor và
thứ tự sequence/session ở server; API này không tự tạo transport security.

Người giữ đầu của vật hai người chỉ đặt grip reservation, vật vẫn nằm trên đất.
Đủ hai người mới bật spring và chia **toàn bộ** mass 50/50; không có mass miễn
phí. Chỉ owner đầu điều khiển góc xoay; target vị trí là trung bình hai grip.
Khoảng cách hai người tối đa 2.6 m; object cách owner tối đa 3.2 m. Mất Active,
disconnect, thả hoặc vượt khoảng cách: giải phóng cả hai grip và hạ vật; chưa
có auto-takeover/deposit pair. Solo chỉ đọc hồ sơ khung; cần ít nhất hai actor Active mới được đặt grip
reservation. Không có luồng chờ người thứ hai vô thời hạn trong sandbox solo. Vitest nhiều actor kiểm tra domain này, không thay cho test
hai client mạng. Không có teammate giả hoặc nút co-op giả.

Spring acceleration = `(target − position) × 35 + (targetVelocity − velocity) × 9`, giới hạn
35 m/s², vận tốc vật và feed-forward target 4 m/s. Damping theo vận tốc
tương đối giúp vật không trễ rồi đè lên camera khi người chơi đi bộ. Đây là spring vật lý có damping, không teleport theo
camera. Trọng lực tắt khi giữ; walls/cargo vẫn va chạm, character được loại
khỏi held-body collision và KCC queries để không tự chặn bước. Thả trả gravity,
collision group và xóa linear/angular velocity; không gây damage lên nhân vật.
Yaw mục tiêu theo hướng nhìn + góc xoay; angular step tối đa 2.5 rad/s.

Motor dùng load ratio hiện có: soft 12 kg, hard 28 kg, tốc độ thấp nhất 0.55×.
Hai tay hoặc vượt soft cap chặn sprint; hai tay chặn jump. Khi đi bộ mang đồ,
drain thêm `loadKg × 0.2 stamina/s`, không hồi trong lúc chịu drain. Đứng yên
hồi sau delay hiện có; về 0 không làm vật tự rơi. Không tính tool inventory chưa
triển khai; `baseLoad` là port để hệ thống đó cấp khối lượng sau này.

## Edge cases và giới hạn hình học

| Trường hợp               | Xử lý triển khai                                                                                        |
| ------------------------ | ------------------------------------------------------------------------------------------------------- |
| Kéo qua tường            | CCD + cuboid sweep mỗi tick, giới hạn lực/tốc độ; không tắt collision kiến trúc                         |
| Xoay ở góc hẹp           | Bước yaw nhỏ, conservative envelope + overlap cuối bước; từ chối góc bị chặn                            |
| Place qua tường/đè người | Ray mặt trên + clear volume + sweep đường đi từ vật + check actor capsule; commit query lại             |
| Place trên mép hẹp       | Bốn corner-support rays; mặt có normal Y > 0.9; không đặt trên cargo/đồng đội                           |
| Constraint bị kẹt        | Sweep bị chặn liên tục 1.5 s thì tự hạ, không tích lũy lực vô hạn                                       |
| Object xuyên geometry    | Query co vào 2.5 cm bỏ contact tolerance; penetration kéo dài 0.8 s → recovery                          |
| Vật ngoài map            | Bounds runtime, chờ 0.8 s, bỏ custody rồi trả về socket gốc cùng ID/độ bền                              |
| Socket gốc đang bị chiếm | Giữ RecoveryPending, dừng gravity/velocity, thử lại khi clear; không chọn điểm tùy ý                    |
| Cửa đóng vào cargo       | Kiểm tra aperture bảo thủ theo kích thước cargo, mở lại; không damage bằng cửa                          |
| Tranh vật / mất owner    | Atomic custody và revalidation; mất người hạ cả vật, không spawn bản sao                                |
| Target hủy               | Registry guard lúc commit; simulation gỡ cargo/body/ownership và prompt ở tick kế                       |
| Va chạm                  | Relative pre-step velocity theo contact normal; vượt 3.5 m/s trừ 4 điểm/m/s vượt ngưỡng, cooldown 0.4 s |

Impact speed được tổng hợp lớn nhất theo vật/tick, có cooldown để không trừ
lặp do resting contact; nhiều impact trong cooldown được gộp. Đây là contract
kỹ thuật sandbox, chưa là contact-event ledger/integrity-value của nhiệm vụ.
Recovery luôn về socket gốc, không đưa cargo tiến gần điểm kết thúc qua cửa khóa.
Chưa có nav-component recovery, cargo escrow hoặc anomaly cost của full P0.

Cuboid/primitive và yaw là phạm vi hiện tại. Không có stacking gameplay,
arbitrary-axis rotation, joints/ragdoll, throw, large mesh concavity hoặc lực
phá cửa. Tuning hướng tới tình huống vật lý dễ kiểm soát; cần playtest người
thật và benchmark trước khi chốt độ vui/balance. Chưa QA thiết bị mobile thật.

## Kiểm chứng

`Objects.test.ts` dùng Rapier WASM thật cho carry/drop/rotation, place, tải và
stamina, tranh ownership, pair reserve/share/disconnect/separation, wall sweep,
blocked timeout, bounds recovery, durability và máy đo. `interaction.test.ts`
kiểm priority, LOS occluder, stale permission/target và registry lifecycle.
Tuyến pickup–door–finish, motor, input cleanup và browser E2E tiếp tục là regression.
Kết quả chạy thực tế ghi trong báo cáo tác vụ; các gate P0/P1 toàn game giữ nguyên.
