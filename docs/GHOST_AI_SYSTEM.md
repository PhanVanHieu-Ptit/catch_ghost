# Ghost AI System — runtime solo

Ngày **05/12/2026**. Đã triển khai domain AI thuần TypeScript, catalog sáu loài,
Ghost Lab 2D/3D và điều kiện thu phục. Mở **Kiểm định linh thể** trên bàn trực
hoặc `/#ghosts`, chọn loài, vào buồng rồi **Đánh thức**. Đây là sandbox AI độc lập,
chưa nối map Ga tàu số 0, nhiệm vụ/extraction/rewards hoặc gameplay Colyseus.
Không xác nhận M1/P0/P1 hoàn tất. Balance chưa playtest; hình khối là blockout.

## Ranh giới và mở rộng

- `shared/src/ghosts.ts`: states, definition, senses, events/effects, authority ports.
- `content/src/ghosts.default.json`: nguồn tuning/content/VI/EN duy nhất.
  `ghosts.ts` validate nghiêm ngặt, kiểm tra liên trường và deep-freeze.
- `game-core/src/ghosts`: `GhostRegistry`, `GhostSpawner`, `PerceptionSystem`,
  `NavigationSystem`, `GhostSystem` và hàm thuần `captureEligibility`.
- `client/src/runtime/GhostSession.ts`: solo adapter, input, notebook/equipment,
  capsule reservation/custody, môi trường và clock; Zustand snapshot 10 Hz.
- `client/src/app/GhostDebugPanel.tsx`: state/reason, senses, last-known target,
  path, think frequency và event history; renderer chỉ cập nhật pose bằng ref.

`artifactGhostStimulus` chuyển effect thật của Artifact System (attraction, noise,
light) sang cue không có owner, giữ timestamp lease. Adapter giữ cue đến TTL
và loại khi effect bị hủy. Có test nối artifact behavior thật vào perception;
Artifact Lab và Ghost Lab vẫn là hai phiên riêng, chưa thành một mission session.

Loài mới dùng behavior có sẵn chỉ cần definition/translation/evidence/recipe.
Khả năng mới bổ sung `GhostAbility`, handler effect tại adapter và test, không
đưa logic simulation vào React. World ports cho LOS/sweep/light/topology,
notebook/equipment/capsule phải lấy dữ kiện từ authority. Không đưa facts từ
client payload trực tiếp vào `GhostCaptureContext`. Server room tương lai có
thể chạy cùng domain; chưa có gameplay wire protocol/room trong thay đổi này.

## FSM và Utility AI

`Dormant → Idle → Patrol`; stimulus dẫn `Investigate`; target thật dẫn
`Alert → Chase → Interact → Retreat → Idle`. Resonance hợp lệ dẫn
`Weakened → Capturable → Captured`. Mỗi chuyển trạng thái có event ID, timestamp,
reason và whitelist cạnh chuyển; `Captured` terminal. Mất coherence có thể
`Capturable → Weakened → Retreat`. Mất memory/path không teleport.

Utility chọn target nhìn thấy, stimulus, khả năng riêng hoặc tuần tra. Trọng số
stimulus lấy từ profile senses của loài; target có stable tie theo ID và margin
để tránh retarget liên tục. FSM quyết định timer/guard, không phụ thuộc animation.

Spawn chỉ ở authored nav node, ngoài 8 m và ngoài LOS mọi actor Active; chặn
node không clear, trùng ID/vị trí và quá active limit. Cùng ID không respawn sau
capture. Spawn warning ít nhất 2 s trước wake; Alert 1.5 s trước Chase, Interact
windup 1.5 s trước hit/effect; recovery 2 s và ability cooldown 8 s. Mỗi windup
chỉ hit một lần, kiểm lại Active/protection, range, LOS và vị trí đã chốt.
Tránh khỏi vùng hoặc đóng cửa làm miss. Decoy chỉ là effect lease; không đổi
vị trí thật, không tạo evidence/cargo/collider. Không sửa topology khóa route.

## Nhận thức

Vision dùng range × illumination (35–100%), FOV và LOS. Distance detection có
range nhỏ và vẫn cần LOS. Hearing dùng event của simulation, không microphone;
radius = source radius × sensitivity × 0.7^portalHops. Disconnected rooms không
truyền tiếng. Chỉ owned noise hợp lệ tạo actor memory ở **vị trí sự kiện**;
noise vô chủ, artifact/anomaly chỉ tạo vị trí điều tra. Light cue cần LOS.

Artifact/anomaly có sensitivity riêng và room attenuation; chúng không tiết lộ
actor/flag sau tường. Memory actor 8 s, noise lease tối đa 6 s; không gia hạn khi
người di chuyển ẩn. Downed/spectator/protected không được chọn. World adapter
phải giữ stimulus đủ TTL để thinker xa nhận được; event có ID/thời điểm bất biến.

Timestep ≤ 0.1 s; lab fixed 30 Hz. Perception/decision: active 20 Hz, gần ≤15 m
10 Hz, 15–35 m 2 Hz, xa/ngủ 1 Hz. Event mới đánh thức thinker. Movement, telegraph,
lease expiry và capture vẫn chạy fixed tick để không tích lũy rồi di chuyển/hit
bù ở một frame. Navigation filter cạnh blocked lúc lập path và recheck segment
mỗi tick; một truy vấn shortest path với virtual start/end và giữ route khi đích
chưa đổi, nav timeout 6 s chuyển Investigate/Idle, không warp về nav node.

## Sáu linh thể

| Loài           | Behavior/đặc tính                                                 | Tín hiệu                   | Điều kiện riêng ngoài equipment/evidence |
| -------------- | ----------------------------------------------------------------- | -------------------------- | ---------------------------------------- |
| Ma Chuông      | Hearing ×2, điều tra tiếng động; phát vòng chuông                 | Chuông rỗng, vệt đồng vòng | Im lặng ít nhất 3 s                      |
| Kẻ Trong Gương | Tạo ảnh vọng wireframe gần tuyến đi được                          | Viền kép, nhịp đáp trễ     | Quét ảnh phản chiếu ≥1 s trong range/LOS |
| Ma Giả Vật     | Hiện vỏ cổ vật, attraction ×1.8                                   | Đường ráp ngược, gõ rỗng   | Quét vỏ ngụy trang thật ≥2 s             |
| Đèn Lạc        | Tạo đèn giả có lease                                              | Quầng đứt, nhịp kéo dài    | Tới trong 2 m, có LOS và dập đèn         |
| Bóng Sương     | Tạo vùng tối, di chuyển nhanh hơn tới ×1.5 khi tối                | Sương tầng, nhịp nhỏ dần   | Illumination tại ghost ≥0.65             |
| Kẻ Đảo Giờ     | Anomaly sensitivity ×2; đổi ánh sáng ổn định và áp lực môi trường | Vạch ngược, gõ đôi         | Làm dịu môi trường cục bộ ít nhất 4 s    |

Tín hiệu quan trọng luôn có chữ/cue và hình ổn định, không flash/rhythm reflex.
Chưa có audio/model cuối cùng. Light lure/illusion không gây damage trực tiếp.
Môi trường Kẻ Đảo Giờ chỉ thay ánh sáng/áp lực, giữ đường đi mở.

## Capture eligibility và custody trong lab

Scan linh thể thật đủ 2 s liên tục trong 5 m/LOS ghi evidence của instance;
ảnh giả không ghi evidence thật. Chọn hypothesis đúng, ≥2 type evidence riêng,
recipe đúng và frequency trong tolerance 0.08 inclusive. Actor Active, tay trống,
pin >0, capsule trống; anchor và actor trong 5 m quanh ghost, actor có LOS.
Thêm condition riêng trong bảng, tất cả phải hợp lệ trên **từng tick**.

Start reserve ghost/capsule cho một primary. Gain 12.5/s, Weakened ở 40,
Capturable ở 80; 100 mới gọi seal transaction. Valid anchor giữ ghost tại vị trí
hiện tại, không dịch chuyển nó vào field. Invalid ngay lập tức ngừng gain và
thả ràng buộc AI; grace 0.5 s giữ coherence, sau grace decay 8/s và release lock.
Seal fail giữ world instance/Capturable; seal thành công atomic, terminal, dừng
AI/effects, không cấp rewards. Dừng channel không reset cooldown/memory.

Đây là capture gate/channel kỹ thuật để thử AI, chưa là toàn bộ
[Resonance Capture proposal](design/resonance-capture.md): chưa có locking phase,
pulse disruption, helpers, capsule cargo/extraction hoặc settlement.

## Kiểm tra và giới hạn

`GhostSystem.test.ts` kiểm LOS/FOV/light/hearing/topology, memory, targeting,
spawn/nav safety, warning/miss/cooldown/lease, FSM, LOD, capture conditions,
invalid grace, failed seal/concurrency và 30/60/120 fixed-step capture.
`GhostSession.test.ts` đi đường thật qua cửa, scan/equipment/counterplay và seal
cả sáu loài, pause và cleanup. `ghosts.test.ts` kiểm catalog validation.
`ghost-system.spec.ts` kiểm browser capture, pause, 3D, VI/EN và touch layout.

Lab dùng footprint sweep/LOS hình học thuần trên arena đã author; không thay
Rapier adapter của gameplay hoặc cam kết pathfinding cho mọi mesh/map tự do.
Chưa có mission integration, multiplayer authority, persistence, audio cuối,
performance benchmark nhiều ghost hay QA trên mobile/tablet thật.

`pnpm content:ghosts:sync` sinh design mirror/schema;
`pnpm content:ghosts:check` kiểm drift (đã nối `pnpm check`). Semantic cross-field
validation vẫn do runtime Zod thực hiện, JSON Schema chỉ biểu diễn cấu trúc.

Anomaly integration 07/12/2026: điều kiện ổn định của Kẻ Đảo Giờ đo thời gian
làm dịu cục bộ, độc lập global meter. Không yêu cầu giảm meter bằng capture
trước khi chính capture có thể bắt đầu; giữ counterplay ở mức dị biến cao.
