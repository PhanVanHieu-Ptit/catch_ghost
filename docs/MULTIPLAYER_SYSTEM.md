# Multiplayer synchronization — 11/12/2026

**Security 16/12/2026:** [Audit và remediation](SECURITY_REMEDIATION_REPORT.md),
[threat model](SECURITY_THREAT_MODEL.md), [checklist](SECURITY_CHECKLIST.md) và
[privacy/retention](SECURITY_PRIVACY.md) bổ sung protocol v4, server mute/block,
report giới hạn, lobby moderation, default communication off, nickname opt-in,
account deletion và hardening authority/settlement. Capture/Inventory/Diagnostics
và standalone `mission` chỉ đăng ký development/test; `nightshift` vẫn settlement
trong bộ nhớ. Chưa nghiệm thu public production, durable co-op hoặc M1/M2/M3.

**Runtime 12/12/2026 — Cooperative gameplay:** [Contract](COOPERATIVE_GAMEPLAY_SYSTEM.md)
đã nối ping/quick chat ưu tiên, shared objectives, mang đôi có lời mời, cộng
hưởng/cứu hộ, shared extraction, HUD đội, spectator, bốn kỹ năng hỗ trợ và
hiệu ứng hài có TTL vào room `nightshift` 1–4 người. Có AFK/disconnect và luật
chống cản trở; không voice hoặc giả giọng người chơi. Protocol v3, tuning
`multiplayer.cooperation`. Phạm vi buồng 3D theo node; chưa full map Rapier,
durable account settlement hoặc nghiệm thu M1/M2/M3.

Runtime `nightshift` là Colyseus room thật, TypeScript strict, 1–4 client. Mở
**Phòng chuẩn bị** hoặc `/#lobby`, nhập tên, tạo phòng hoặc nhập mã mời tám ký tự.
`pnpm dev` chạy cả client/server; `VITE_SERVER_URL` chỉ đến host Colyseus.
Host chọn public/private, số chỗ, mission/difficulty; từng người chọn vai trò,
thiết bị và ready. Host khởi hành sau countdown ổn định. Mỗi client xác nhận
**Map loaded** sau khi nhận mission, rồi chơi qua Mission Operations hiện có.

## Phạm vi và ranh giới

- `SessionManager`: guest token HMAC-SHA256 do server cấp, UUID/name/expiry đã ký,
  kiểm bằng constant-time comparison; một identity chỉ giữ một ghế/phòng trên process.
- `RoomDirectory`: mã ngẫu nhiên mật mã, chống trùng, public list không lộ mã private.
- `RoomController`: host, roster, ready, role/loadout, state machine, countdown,
  timeout; không phụ thuộc transport/renderer.
- `MessageValidator`: Zod strict, sequence tăng riêng lobby/match/team theo actor,
  không nhận actorId/position/reward do client khai. 90 messages/s/connection (configurable),
  WebSocket max payload 4096 byte. Lệnh cũ/lặp bị reject, không replay mutation.
- `MatchSimulation`: adapter `MissionSystem` đã có; 30 Hz fixed step, snapshot
  10 Hz. Node travel, hazard, task, custody, capture, extraction và settlement
  được quyết định trên server. Mission revisions và lobby revisions độc lập.
- `PlayerState`, `EntityState`, `MatchState`: shared contracts. Protocol có typed
  client/server message maps và phiên bản riêng `MULTIPLAYER_VERSION = 4`.
- `LobbyConnection`: sở hữu SDK, sessionStorage theo tab/endpoint, reconnect
  token, request cancellation, pending timeout, listeners và cleanup; Zustand
  cung cấp snapshot cho React. VI/EN, keyboard/touch, status bằng chữ.

Room mới không thay `mission`, `resonance-capture`, `inventory` hoặc economy rooms.
Đây là co-op với **buồng 3D tương ứng node nhiệm vụ**: movement liên tục trong
buồng, board travel có thời gian đổi buồng trên server. Chưa ghép map Ga tàu số 0,
Rapier rigid bodies/motor sandbox, toàn bộ inventory workbench hoặc durable economy.
Không đánh dấu các gate M1/M2/M3 hoàn tất.

## World authority và replication v2

- `WorldSimulation` sở hữu fixed-tick poses, yaw/pitch, input đã xử lý, animation,
  cửa có version, vị trí cargo và custody version, kit/battery/revive token, AI và Anomaly.
  `MissionSystem` tiếp tục sở hữu objectives, capture sessions, extraction, manifest/rewards.
  Không có message nhận position, inventory, capture result hoặc rewards do client khai.
- Movement dùng chung `predictMovement` ở server/client; một input tối đa mỗi server tick,
  normalize diagonal, clamp buồng 8×8 m và sweep partition cửa đóng. Walk 3.2 m/s,
  sprint ×1.5, crouch ×0.5; đây là motor buồng phẳng, chưa phải stamina/jump/Rapier motor.
  Khi có cargo server chọn Carrying; channel/capture khóa movement; Downed/terminal
  chọn Incapacitated. Animation được suy ra từ facts, không nhận tên state từ client.
- Board travel chỉ đi link hợp lệ, cửa phải mở. Travel hoàn tất tăng pose epoch và
  xóa input queue. Pickup/revive/station interaction kiểm khoảng cách 2.5 m;
  capture kiểm range/LOS tới ghost thực. Cửa đóng kiểm occupancy của actor/ghost,
  expectedVersion và command sequence. Không tự đóng cửa trên actor.
- `GhostSystem` thật chạy trên server ở graph buồng cộng hưởng, replicate pose/FSM,
  coherence, leased effects và event IDs. Reservation của CaptureSession giữ AI tại
  anchor; capsule commit làm ghost Captured terminal. Damage tích lũy 100 thì Downed.
  Không chạy AI authoritative thứ hai trên client. Anomaly chạy trước mission commit,
  scale /100 vào capture; level 100 ưu tiên kết thúc Lost trước launch. Chỉ bật các
  event không đổi topology: powerOutage/deviceNoise/falseLight; effects là lease hiển thị.
- `movement-input`: `{roomId,epoch,serverTick,inputs[1..8]}`. Mỗi input có sequence,
  axes, yaw/pitch và sprint/crouch; không có client dt. Queue tối đa 90, sequence
  chỉ được dẫn ack tối đa 90. Duplicate được bỏ qua; input cũ theo ack/epoch,
  future tick hoặc tuổi quá 2000 ms bị loại. Thiếu input thì neutral, không giữ
  phím chạy cũ. Client gửi lại tối đa tám input chưa ack gần nhất ở 20 Hz.
- Server chạy 30 Hz, snapshot định kỳ 10 Hz; receipt của lobby/match có thể phát
  snapshot ngay. Tuning/rates/bounds nằm trong `content/src/multiplayer.default.json`
  và được mirror/schema bằng `content:multiplayer:sync`.
- Mỗi connection có `ReplicationStream`: `room-keyframe {sequence,state}` hoặc
  `room-delta {roomId,sequence,base,patches}`. Diff từng field/dictionary, arrays
  atomic; full mỗi 2 giây hoặc nếu delta lớn hơn full. Client chỉ áp delta đúng
  baseline, bỏ sequence cũ/lặp; gap yêu cầu resync, throttle 500 ms. Reconnect
  reset baseline và nhận keyframe. Payload patch chặn prototype traversal.
- Interest radius 22 m lọc spatial artifacts/doors/ghosts/effects, gồm removal khi
  ra vùng và full entity khi vào lại. Party players, inventory/custody/objectives,
  capture/extraction và rewards vẫn global cho co-op; đây không phải cơ chế che
  thông tin bí mật. Global cargo trên mission board vẫn có nodeId.
- `NetworkSynchronization` giữ prediction + input history ngoài React. Mỗi ack
  đặt lại pose authoritative rồi replay input còn chờ. Correction >2 cm được đếm;
  visual offset <1 m giảm trong 100 ms, epoch/teleport snap. Remote player/ghost
  có buffer 32 snapshots, interpolation 150 ms và shortest-arc yaw; không extrapolate
  qua missing snapshots. Silence >max(1000 ms, 4×inputTimeoutMs) dừng input/resync.
  Pending input đầy cũng dừng prediction và yêu cầu resync.
- Drop xóa queue, tăng epoch, neutral input, thả cargo tại authoritative pose;
  giữ kit/battery/token/cooldown. Keyframe mới không phát lại input trước drop.
  Dispose hủy timer, SDK listeners, replication baselines, queues, AI và Anomaly.

Mở `/#lobby`, start/load mission để thấy world. WASD/arrows di chuyển, Q/E hoặc
kéo chuột xoay, Shift chạy, C cúi; nút hướng hỗ trợ pointer/touch. Board bên dưới
cho travel/task/capture/deposit/launch thật. VI/EN và reduced-motion được áp dụng.
Network Debug Overlay hiển thị RTT echo, jitter RTT, message/s hai chiều,
payload UTF-8 KiB/s ước tính, reconciliation count, pending input và resync count.
Băng thông chưa gồm framing Colyseus/WebSocket/TLS; metrics xuất UI mỗi giây,
poses/rendering dùng refs, không set React state theo frame. Chưa benchmark WAN
hoặc chứng nhận thiết bị mobile/tablet thật.

## Lifecycle và luật

`Waiting → Preparing → Loading → Playing → Extracting → Results → Closed`.
Cancel extraction hợp lệ trở về Playing. Deadline/wipe/disconnect/loading-timeout
có thể vào Results trực tiếp. Last deliberate leave đóng phòng ngay.

1. Waiting/Preparing cho phép join tới capacity. Thay role/equipment/config/
   visibility/roster hoặc drop reset tất cả ready và hủy countdown. Chỉ host
   prepare/configure/visibility/start; tất cả ghế phải connected + ready.
2. Start đặt countdown 3 giây trên server. Hết countdown chốt roster/loadout,
   tạo MissionSystem đúng mission/difficulty/role, khóa matchmaking. Seat đã
   reserve nhưng chưa onJoin cũng bị kiểm tra lại; không late join sau Loading.
3. Tất cả loaded mới Playing; sau 30 giây stuck Loading → SystemAbort/Results.
   Client chỉ gửi loaded intent, không tự đặt phase. Match setup commands bị khóa.
4. Thiết bị lấy ID/weight từ inventory catalog, tối đa 5, không trùng/unknown.
   Baseline light/scanner/image-box bắt buộc; emitter và anchor tùy chọn.
   Capture stabilize cần anchor; start/adjust/seal cần emitter. Loadout được
   giữ xuyên reconnect. Đây là kit miễn phí cho board, chưa nối stock/economy,
   vật thể inventory/Rapier hoặc item-use của các lab. Các thiết bị chưa có
   adapter mission không xuất hiện trong preparation.
5. Settlement do server tự commit một lần theo manifest authority. Results
   giữ 120 giây; host có thể đóng sớm. Phòng idle lobby 900 giây sẽ đóng.
   Mọi phòng có hard lifetime 2 giờ để giới hạn tài nguyên.

## Authentication và HTTP API

| Endpoint                    | Input / output                                                                      |
| --------------------------- | ----------------------------------------------------------------------------------- |
| POST `/multiplayer/session` | `{protocolVersion, multiplayerVersion, name, token?}` → `{id,name,token,expiresAt}` |
| GET `/multiplayer/rooms`    | `{rooms: PublicRoom[]}`; tối đa 100 phòng public còn chỗ và editable                |
| POST `/multiplayer/join`    | `{token,code}` → `{roomId}` khi invite còn nhận người                               |

SDK create/join gửi `{protocolVersion,multiplayerVersion,token,code?,visibility?,capacity?}`.
Join private **luôn kiểm mã tại WebSocket onAuth**, kể cả biết roomId qua nguồn
khác. Creator được vào phòng của mình; biết mã không thay thế session token.
Name 1–24 ký tự chữ/số/dấu cách/`_.-`, render plain text. Session TTL 24 giờ.
Client không tự chọn UUID; gửi token sai/hết hạn không tạo guest mới tại server.
Client có thể yêu cầu guest mới khi không còn credential hợp lệ.

Token là bearer capability: dùng HTTPS/WSS khi triển khai. Guest/session/code
directory và secret nằm trong RAM một process, mất sau restart. Chưa có password,
OAuth, account recovery, logout revocation, IP rate limit hoặc Redis multi-process
discovery. Endpoint session này độc lập với PostgreSQL economy guest token;
nightshift rewards chưa lưu PostgreSQL và không nhập vào local/durable wallet.

## Drop, reconnect và cleanup

Unexpected drop gọi `allowReconnection` trong onDrop; SDK tự retry hoặc reload
dùng reconnectionToken lưu sessionStorage. Token được lưu lại sau mỗi reconnect
theo [Colyseus reconnection contract](https://docs.colyseus.io/room/reconnection).
Trong grace 30 giây giữ cùng sessionId/entity/kit/cooldown/custody; avatar và
world tiếp tục theo MissionSystem. Drop hủy channel, hạ cargo tại node hiện tại,
không reset pin/token/vị trí hoặc cấp lại reward. Reconnect không mở late join.

Host drop/leave chuyển cho connected member sớm nhất theo roster. Host trở lại
không lấy lại quyền tự động. Hết grace nhả identity và seat; trong trận actor
Abandoned không được vào lại mission. Khi toàn đội mất mạng, simulation vẫn tick;
sau abandoned-room grace 35 giây phòng đóng. Khi mọi người Leave có chủ đích,
đóng ngay và hủy reconnect reservations. onDispose xóa directory, bindings,
simulation, validator state; Colyseus hủy room clock/simulation interval/socket.
SIGINT/SIGTERM dùng graceful shutdown hiện có. Process crash không có recovery
journal cho room mới này; không tuyên bố durable co-op persistence.

## Kiểm chứng

- `MultiplayerRoom.test.ts`: HTTP + WebSocket clients thật cho auth, private code,
  public listing, concurrent capacity, ready/countdown/locked roster, forged
  messages, host transfer, leave, trước/sau reconnect grace, all-drop resume,
  loading abort và toàn lifecycle/settlement/cleanup.
- `multiplayer.spec.ts`: hai browser invite/start/reload reconnect, public list,
  graceful leave và Chromium touch emulation 390×844, VI/EN.
- `content:multiplayer:check`: so khớp runtime tuning, design JSON/schema.

- `tests/network/synchronization.test.ts`: transport-free nhưng ghép server controller,
  replication stream và client predictor thật; bốn peers, seeded RTT 0/100/200/400 ms,
  jitter 0/20/50/100 ms, loss 0/2/2/10%, duplicate 0/2/5/10% hai chiều. Kiểm hội tụ,
  queue bounds, resync khi mất delta, custody race, stale/epoch/version, AI/Anomaly,
  full capture→extraction→immutable settlement và patch round-trip.
- `multiplayer.spec.ts` thêm movement xuyên hai browser, RTT overlay, door replication;
  socket integration thêm movement/rotation/duplicate/forgery/resync.

Chạy `pnpm test`, `pnpm test:network`, `pnpm exec playwright test tests/e2e/multiplayer.spec.ts`.
Loss simulator cố ý drop/reorder **application messages** để stress recovery; WebSocket/TCP
thực retransmit và gây head-of-line delay. Không suy ra chất lượng WAN từ stress test.
Baseline chưa playtest balance; chưa test nhiều process hoặc thiết bị thật.

Kiểm tra ngày 11/12/2026: `pnpm check` thành công — 398 tests pass,
7 PostgreSQL tests skip vì không có database test. Bộ network mới có 12 tests,
bao gồm bốn profile/4 peers và race door/travel; room integration có 13 tests.
`pnpm exec playwright test tests/e2e/multiplayer.spec.ts`: 3/3 pass; đã xem ảnh
world/overlay desktop. Build còn cảnh báo chunk lớn và annotation Zod hiện có.

Lịch sử kiểm tra trước thay đổi synchronization, ngày 10/12/2026: `pnpm check` thành công (385 tests pass,
7 PostgreSQL tests skip vì không có database test); 12 integration tests room
mới và 2 tests SessionManager nằm trong tổng này. Nhóm Playwright multiplayer,
design-system, mission-system và foundation: 20/20 pass, gồm 3 test Lobby mới.
Sau sửa điều hướng solo, lint/build và nhóm 20 browser tests đã chạy lại thành
công. Đã xem screenshot desktop và viewport touch 390px. Build còn cảnh báo
chunk lớn và annotation từ Zod; không chặn build.
