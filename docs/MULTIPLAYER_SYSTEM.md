# Multiplayer rooms — 10/12/2026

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
- `MessageValidator`: Zod strict, sequence tăng riêng lobby/match theo actor,
  không nhận actorId/position/reward do client khai. 30 messages/s/connection,
  WebSocket max payload 4096 byte. Lệnh cũ/lặp bị reject, không replay mutation.
- `MatchSimulation`: adapter `MissionSystem` đã có; 30 Hz fixed step, snapshot
  10 Hz. Node travel, hazard, task, custody, capture, extraction và settlement
  được quyết định trên server. Mission revisions và lobby revisions độc lập.
- `PlayerState`, `EntityState`, `MatchState`: shared contracts. Protocol có typed
  client/server message maps và phiên bản riêng `MULTIPLAYER_VERSION = 1`.
- `LobbyConnection`: sở hữu SDK, sessionStorage theo tab/endpoint, reconnect
  token, request cancellation, pending timeout, listeners và cleanup; Zustand
  cung cấp snapshot cho React. VI/EN, keyboard/touch, status bằng chữ.

Room mới không thay `mission`, `resonance-capture`, `inventory` hoặc economy rooms.
Đây là co-op trên **bản đồ node**, chưa phải mission 3D/Rapier, interpolation,
client prediction hoặc world replication của sandbox 3D. Chưa hoàn tất M1/M2.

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

Các tests này không đo WAN/RTT/jitter/loss, tải nhiều process hoặc thiết bị
tablet/mobile thật. Baseline chưa playtest balance.

Kết quả kiểm tra ngày 10/12/2026: `pnpm check` thành công (385 tests pass,
7 PostgreSQL tests skip vì không có database test); 12 integration tests room
mới và 2 tests SessionManager nằm trong tổng này. Nhóm Playwright multiplayer,
design-system, mission-system và foundation: 20/20 pass, gồm 3 test Lobby mới.
Sau sửa điều hướng solo, lint/build và nhóm 20 browser tests đã chạy lại thành
công. Đã xem screenshot desktop và viewport touch 390px. Build còn cảnh báo
chunk lớn và annotation từ Zod; không chặn build.
