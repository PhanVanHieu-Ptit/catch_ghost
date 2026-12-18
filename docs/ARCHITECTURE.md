# Kiến trúc mục tiêu

**Web Lite 17/12/2026:** [Contract](LITE_GAMEPLAY.md) bổ sung `LiteRun` thuần
TypeScript, layout seeded, một result/custody authority; `LiteSession` nối motor,
GhostSystem, input/audio và cùng world Rapier. Renderer chỉ đọc refs, HUD snapshot
10 Hz, simulation 30 Hz. UI vào bằng `/#lite`, có preparation/recovery/results.
Profile solo độc lập, không ghi account/economy và không là server authority.

**Runtime 14/12/2026 — Audio System:** [Contract](AUDIO_SYSTEM.md) bổ sung Web Audio
buses, motif/ambience original, spatial/occlusion và cues theo sự kiện thật trong
sandbox/labs/mission/chambers/base; volume lưu, autoplay opt-in, chỉ báo/phụ đề
VI/EN và resource budgets. Không đổi balance/authority, chưa voice chat hoặc
mix production/QA thiết bị thật, không hoàn tất gate M1/M2/M3.

**Runtime 13/12/2026 — Story & Game Modes:** [Contract](STORY_GAME_MODES_SYSTEM.md)
triển khai sáu chương/12 mission, 36 hồ sơ và 18 câu thoại VI/EN; skip/replay,
archive search và save/cursor solo có version. `GameModeRegistry` snapshot bảy
mode với gameplay/reward gates riêng; sáu mode ngoài Story hỗ trợ room
`mission` Colyseus 1–4 người, gồm Custom Room thật. Gameplay dùng map node;
chưa campaign sáu map 3D hoặc Story account/co-op persistence. Không nghiệm thu
M1/M2/M3. Tuning runtime `story.default.json`, gate `content:story:check`.

**Content 12/12/2026:** [Catalog sáu pack](CONTENT_PACKS.md) đã có đúng 6 map,
24 linh thể, 100 cổ vật, 20 thiết bị, 4 nghề, 40 nhiệm vụ thường, 12 story,
30 event và 50 trang trí ở mức dữ liệu/rule simulation/map blockout.
Export opt in `@da-hanh/content/packs`; có gate duplicate/ref/asset/config,
schema snapshot và kiểm thử từng pack. Chưa promote vào mission world 3D,
lab/room/save hiện tại hoặc nghiệm thu bản game hoàn chỉnh.

**Runtime 12/12/2026 — Cooperative gameplay:** [Contract](COOPERATIVE_GAMEPLAY_SYSTEM.md)
đã nối ping/quick chat ưu tiên, shared objectives, mang đôi có lời mời, cộng
hưởng/cứu hộ, shared extraction, HUD đội, spectator, bốn kỹ năng hỗ trợ và
hiệu ứng hài có TTL vào room `nightshift` 1–4 người. Có AFK/disconnect và luật
chống cản trở; không voice hoặc giả giọng người chơi. Protocol v3, tuning
`multiplayer.cooperation`. Phạm vi buồng 3D theo node; chưa full map Rapier,
durable account settlement hoặc nghiệm thu M1/M2/M3.

**Runtime 11/12/2026 — Network synchronization:** [Contract](MULTIPLAYER_SYSTEM.md)
bổ sung movement/rotation/animation trong buồng 3D theo node nhiệm vụ, Ghost AI,
Anomaly và world replication authoritative. Có prediction/reconciliation, input sequence
và pose epoch, delta/keyframe/resync, interpolation, interest radius và Debug Overlay.
Kiểm thử mạng seeded với 4 peers, RTT tới 400 ms và application loss tới 10%.
Chưa ghép map Ga tàu số 0/Rapier sandbox hoặc durable settlement; không hoàn tất
M1/M2/M3. Các ghi chú runtime cũ bên dưới là lịch sử trước bổ sung này.

**Runtime 10/12/2026 — Multiplayer rooms:** [Contract triển khai](MULTIPLAYER_SYSTEM.md)
đã có guest authentication, room/session 1–4 người, public/private, mã mời,
ready/role/equipment, countdown, reconnect và lifecycle Waiting → Preparing →
Loading → Playing → Extracting → Results → Closed. UI `/#lobby` dùng server
Colyseus thật và MissionSystem trên bản đồ node. Tuning `multiplayerRuntime`
thay proposal lobby/network trong phạm vi này; chưa mission 3D/Rapier co-op,
account login, Redis multi-process hoặc durable settlement cho room mới.
Không đánh dấu M1/M2/M3 hoàn tất.

**Runtime 10/12/2026 — Economy & Persistence:** [Contract triển khai](ECONOMY_PERSISTENCE_SYSTEM.md)
có bốn resource balances, Artifact Collections, Shop/Crafting/Upgrade/Collection UI,
ledger idempotent, IndexedDB solo với migration/backup/recovery và PostgreSQL
server-side tùy chọn qua DATABASE_URL. Guest capability do server cấp; settlement
roster atomic, journal/retry và row locking. Tuning `economy.default.json` thay
proposal economy trong phạm vi kho tiếp vận. Ngân sách Character/Base và loadout
cũ vẫn độc lập; chưa persistent XP/skills online hoặc hoàn tất M3. Các ghi chú
runtime cũ bên dưới mô tả hiện trạng tại ngày viết và được cập nhật bởi mục này.

**Runtime 09/12/2026 — Base Hub:** [Trạm Điều Tra Số 13](BASE_HUB_SYSTEM.md) có tám khu vực 3D solo, quầy tương tác dùng motor hiện có, nghiên cứu/chăm sóc không phạt offline, chế tạo/kho căn cứ, nâng cấp, trang trí và save versioned. Phòng điều hành nối nhiệm vụ và lời mời Colyseus thật. Tuning `cfg.baseRuntime` thay proposal base cũ trong phạm vi hub; chưa shared online base, ví hợp nhất, transfer loadout hoặc DB. Chưa hoàn tất gate Persistent MVP.

**Runtime 09/12/2026:** [Character & Progression System](CHARACTER_PROGRESSION_SYSTEM.md)
đã nối Mission Operations: Trinh sát, Kỹ thuật viên, Nhà nghiên cứu, Người vận
chuyển; XP/level, research rank, mastery, achievement, unlock, skill upgrade và
respec, UI VI/EN, save solo có version và server-owned room-session profiles.
Tuning `cfg.charactersRuntime` / `config/characters.*` là nguồn runtime. Nghề,
skill và công thức progression của proposal cũ bên dưới được lưu làm lịch sử,
không ghi đè runtime này. Chưa account/DB hoặc nối mission 3D; chưa playtest balance.

**Cập nhật 08/12/2026:** [Mission & Extraction runtime](MISSION_SYSTEM.md) đã có
board chơi được tại `/#missions`, tám loại nhiệm vụ, năm dạng objective,
extraction/rescue/reconnect, UI VI/EN và settlement idempotent trong bộ nhớ.
Solo và Colyseus dùng cùng core; chưa nối thế giới 3D/physics/inventory labs
hoặc tài khoản/DB bền vững. Đây chưa là gate hoàn tất M1/M2/M3.

**Cập nhật 06/12/2026:** [Resonance Capture](RESONANCE_CAPTURE_SYSTEM.md) bổ
sung authoritative room thật cho capture lab 1–4 người. `CaptureSession` thuần
game-core dùng `CaptureWorld` facts/custody port; `CaptureBench` là stationary
fixture, không phải adapter mission. `CaptureRoom` tick 30 Hz/snapshot 10 Hz,
strict intent/sequence/attempt, roster/custody do server quản lý. Client runtime
chọn solo hoặc SDK, nhận snapshots qua Zustand và dispose socket/timer/frame.
Server thêm workspace dependencies game-core/content; SDK client dùng cùng
phiên bản 0.18.10 đã dùng cho test server. Các đoạn lịch sử M0 nói chưa có room
gameplay nay chỉ còn đúng với movement/map/mission; chưa có persistence,
reconciliation hoặc full mission co-op.

**Trạng thái:** Monorepo nền tảng đã triển khai theo cấu trúc dưới đây. Runtime
hiện có fixed-step runner, contracts, env/schema validation, logging, UI health
probe và Colyseus diagnostics; UI có [Design System](DESIGN_SYSTEM.md), 10 màn
hình prototype, preferences lưu cục bộ và menu input. Đã có [sandbox engine M0](ENGINE_FOUNDATION.md) với R3F/Three/Drei, Rapier adapter,
input gameplay, runtime session và tương tác kỹ thuật. Chưa có vòng nhiệm vụ.
Các hệ thống nhiệm vụ, persistence và co-op toàn nhiệm vụ vẫn là kiến trúc mục tiêu.
Đã có [Map System](MAP_SYSTEM.md): shared map contracts, validated location kit
trong content, generator/validator/navigation thuần game-core và debug viewer
2D/3D ở client. Chưa tích hợp map vào mission session hay gameplay server.
Stack tuân theo yêu cầu sản phẩm.
Luật gameplay chi tiết theo [GDD v0.1](game-design-document.md) và
[design contract](design/design-contract.md); baseline tuning theo
[cấu hình thiết kế](design/config/balance.default.json), chưa được playtest.

## Ranh giới module

| Vùng                 | Trách nhiệm                                                                      | Không phụ thuộc vào                  |
| -------------------- | -------------------------------------------------------------------------------- | ------------------------------------ |
| Shared domain        | Kiểu dữ liệu, định nghĩa nội dung, command/event và schema xác thực              | React, DOM, renderer, database       |
| Simulation           | Luật nhiệm vụ, dị biến, hành vi cổ vật/linh thể, cộng hưởng, extraction, rewards | React, DOM, GPU, transport           |
| Physics adapter      | Kết nối Rapier với world state; raycast, collider, query, timestep               | UI                                   |
| Client runtime       | Input, vòng lặp simulation solo, interpolation, lifecycle phiên chơi             | Chi tiết lưu PostgreSQL              |
| Rendering            | R3F/Three.js/Drei, cảnh, ánh sáng, animation, VFX, audio presentation            | Quyền quyết định rewards/progression |
| UI                   | Lobby, HUD, preparation, kết quả, căn cứ, settings, i18n                         | Logic simulation theo frame          |
| Networking           | Colyseus client, WebSocket, command/snapshot, reconnect                          | React components                     |
| Authoritative server | Colyseus room, simulation, kiểm tra lệnh, trạng thái người chơi, kết thúc trận   | Renderer/browser                     |
| Persistence          | PostgreSQL cho dữ liệu bền vững; Redis cho dữ liệu tạm và điều phối khi cần      | Game presentation                    |

Simulation nhận cấu hình, clock/timestep, random source và physics queries
qua interface để kiểm thử được. Không giả định physics giữa client và server
luôn deterministic. Trong co-op, trạng thái server là nguồn sự thật.

## Workspace và chiều phụ thuộc

| Package     | Trách nhiệm hiện tại                                        | Workspace dependency cho phép                      |
| ----------- | ----------------------------------------------------------- | -------------------------------------------------- |
| `shared`    | Types, constants, errors, logger qua injected sink          | Không                                              |
| `game-core` | Fixed timestep, input intent và physics port                | `shared`                                           |
| `protocol`  | Versioned health/ping/pong/error schemas                    | `shared`                                           |
| `content`   | JSON technical defaults và validation                       | `shared`                                           |
| `ui`        | Presentation và local interaction; app truyền chuỗi đã dịch | Không; React peer                                  |
| `client`    | Bootstrap, health transport, vi/en, Zustand UI events       | `shared`, `game-core`, `protocol`, `content`, `ui` |
| `server`    | Colyseus host, health, diagnostic room trong dev/test       | `shared`, `game-core`, `protocol`, `content`       |

Dependency thực tế chỉ khai báo khi có code dùng. Đồ thị này là allowlist,
được kiểm tra bởi `tools/check-boundaries.mjs` trong lint/CI; import chéo tương
đối và import sâu qua public exports đều bị chặn. Bốn package thuần domain chỉ
cho phép Zod ngoài workspace; `game-core` không có dependency Zod hoặc transport.
TypeScript base không nạp DOM/Node ambient types. App browser/UI hoặc server
chủ động bật lib/types cần thiết; project references giữ build theo thứ tự.

```text
apps/client/src/
  app/                 # composition root, UI orchestration, error boundary
  config/              # public environment validation
  networking/          # health transport; Colyseus gameplay adapter chưa có
  i18n/                # vi/en keys
  ui/                  # design tokens, Zustand discrete UI state
apps/server/src/
  config/              # private runtime environment validation
  rooms/               # DiagnosticsRoom, không chứa gameplay
  server.ts            # host factory, HTTP health, explicit lifecycle
  index.ts             # bootstrap, logging, signals và fatal errors
packages/
  game-core/src/       # FixedStepRunner, GameLoop, EntityRegistry, sandbox simulation
  shared/src/          # types/constants/errors/logger
  protocol/src/        # versioned schemas và DTO
  content/src/         # validated runtime.default.json và prototype.json
  ui/src/              # StatusPanel, không gọi networking/simulation
assets/licenses.json
docs/
tests/e2e/
tools/                 # architecture checks, clean, Docker dev, asset policy
```

Các layer sau đã có adapter sandbox M0; networking gameplay/persistence vẫn chưa có:

- `input/`: keyboard/mouse/touch → intentions, dispose listeners; không gọi physics,
  rendering, transport hoặc UI. Runtime chọn đích local/server cho intentions.
- `physics/`: Rapier adapter thực thi `PhysicsPort`, quản lý/free world; không
  gọi rendering/input/networking/UI. Adapter Rapier KCC/raycast/fixed world đã có trong sandbox.
- `rendering/`: R3F/Three.js/Drei đọc snapshot/ref do runtime truyền, sở hữu GPU
  lifecycle; không import physics/input/networking/UI hoặc quyết định gameplay.
- `runtime/`: composition của input, simulation, physics và session; sở hữu clock,
  fixed-step loop và cleanup. Truyền read-only snapshot cho rendering và sự kiện
  có chọn lọc cho UI. Loop sandbox điều khiển movement/door/pickup/end; không chạy simulation rỗng.
- `networking/`: encode/validate DTO, kết nối/reconnect và dispose socket; không
  import UI/rendering/physics/input. Composition root chuyển kết quả vào UI/runtime.
- `ui/`: presentation/settings/view state; không import các layer vận hành hoặc
  game-core. Shared components trong `packages/ui` không đọc Zustand của app.
- `persistence/` trên server: repository/transactions được thêm cùng tính năng;
  simulation không biết PostgreSQL/Redis, React hoặc Colyseus room.

Layer imports nói trên được kiểm tra tự động khi file xuất hiện. Composition
root `app/`/`runtime/` là nơi nối các adapter. `PhysicsPort` và `InputIntent` hiện
là contracts mở rộng, chưa là movement/authority implementation. Thay đổi domain
vẫn cần đồng bộ design contract, tuning và acceptance khi bắt đầu có gameplay.

Technical defaults 30 Hz / 5 catch-up steps tại `packages/content` lấy từ đề
xuất GDD. Chưa có loader cho toàn bộ `docs/design/config`; không sao chép toàn
bộ catalog thiết kế thành content production chưa được kiểm chứng.

## Tooling, environment và lifecycle

- Workspace dùng pnpm 10.33.0, ESM và TypeScript strict cùng
  `noUncheckedIndexedAccess`/`exactOptionalPropertyTypes`; aliases trong app dùng
  `@/`, packages dùng exports `@da-hanh/*` để Node chạy được output không rewrite.
- `pnpm dev` build runtime rồi watch bằng TypeScript, Vite và Node. UI nhận
  event trạng thái health, không có React state theo frame.
- Zod kiểm tra cấu hình trước bootstrap. Vite chỉ nhận biến công khai `VITE_*`;
  dotenv server không tham gia bundle browser. Xem `.env.example` ở từng app.
- Shared logger nhận sink; client console và server stdout xuất JSON. Không log
  raw payload hoặc stack/cause/secrets. AppError có code ổn định và cause nội bộ.
- Client có bootstrap fallback, error boundary, fetch abort/timeout/unmount cleanup.
  Server đóng rooms/transport/presence khi SIGINT/SIGTERM hoặc lỗi fatal; có
  deadline 10 giây. Diagnostic handler chỉ echo DTO đã validate, giới hạn 10
  messages/giây/client và 4 KiB payload; không đăng ký ở production.
- CI thực hiện format/lint/boundaries/typecheck/unit + HTTP/WS integration/build,
  Chromium E2E và Docker dev smoke. Hooks hỗ trợ local nhưng CI là gate chính.
- Docker dev chỉ có một process group client/server, không giả lập database.
  Chưa có deployment Nginx/TLS hoặc multiplayer gameplay được nghiệm thu.

## Luồng dữ liệu và frame loop

1. Input adapter biến phím/chuột/cảm ứng thành command có cấu trúc.
2. Solo session chuyển command cho local simulation. Co-op session gửi
   command đến server để xác thực và thực thi.
3. Simulation tiến theo fixed timestep; giới hạn thời gian catch-up để tránh
   treo sau khi tab bị background. Không gắn luật game vào render framerate.
4. Renderer đọc runtime state hoặc interpolated snapshot qua refs/runtime
   objects. Không gọi React state setter để cập nhật vị trí mỗi frame.
5. UI nhận các trường trạng thái cần thiết qua Zustand selectors và sự kiện
   gameplay; không subscribe toàn bộ world mỗi frame.
6. Audio/VFX phản ứng với event; event trình diễn không tự thay đổi luật game.

Cấu hình GDD có target simulation/snapshot ban đầu; chưa chốt bằng benchmark.
Đo trên thiết bị mục tiêu trước khi xác nhận; lưu giá trị trong cấu hình có
tên và giữ physics/network target nhất quán.

## Thiết kế data-driven

- Content definitions có ID ổn định: mission, artifact, spirit, equipment,
  research, upgrade, environment event.
- Dữ liệu balance tách khỏi React và thuật toán: tốc độ, khoảng tương tác,
  ngưỡng dị biến, thông số cộng hưởng, reward table, upgrade costs.
- Xác thực dữ liệu khi load; phát hiện ID trùng, tham chiếu thiếu, số không
  hợp lệ và đường đi progression bị khóa.
- Randomness được truyền vào simulation; dùng seed cho test và tái hiện lỗi.
- Save data và protocol cần version khi bắt đầu có persistence/networking.

## Multiplayer và dữ liệu bền vững

Chỉ bắt đầu co-op sau khi vòng chơi solo đã được kiểm chứng.

- Colyseus room sở hữu world state và lifecycle của nhiệm vụ, giới hạn 1–4 người.
- Client gửi ý định; server kiểm tra schema, tần suất, quyền sở hữu, trạng thái,
  khoảng cách, cooldown và điều kiện tương tác.
- Server kiểm tra di chuyển và va chạm; không tin tọa độ do client tự khai báo.
- Capture, cổ vật, sát thương, extraction, phần thưởng và research do server quyết định.
- Reconnect và rời phòng phải xử lý vật đang mang, người đã rút lui và nhiệm vụ
  đang kết thúc; xác định rõ chính sách trước khi triển khai.
- PostgreSQL lưu hồ sơ, inventory, research, upgrades, spirit collection và
  kết quả nhiệm vụ. Schema/migration xuất hiện cùng tính năng dùng chúng.
- Settlement cần transaction và khóa idempotency theo mission/player để không
  nhân đôi rewards khi retry, reconnect hoặc server lỗi.
- Redis dùng cho presence, session tạm hoặc room coordination khi thực sự cần;
  không dùng làm nguồn duy nhất cho tiến trình bền vững.
- Không đưa thông tin kết nối dịch vụ hoặc secrets vào bundle client.

## Thiết bị, accessibility và lifecycle

- Input actions dùng chung cho keyboard/mouse và touch; UI responsive, vùng
  chạm phù hợp và không phụ thuộc hover.
- Chuỗi hiển thị qua i18n key; dùng chung ID nội dung giữa vi/en.
- Settings lưu riêng với dữ liệu nhiệm vụ: âm lượng theo nhóm, độ nhạy,
  chất lượng hình ảnh, giảm chuyển động, giảm chớp sáng và tín hiệu thay thế âm thanh.
- Cấu hình chất lượng điều khiển pixel ratio, bóng, hậu kỳ và số hiệu ứng;
  chỉ tuyên bố hiệu năng sau khi đo trên thiết bị/browser xác định.
- Session dispose phải dừng loop, giải phóng world Rapier, socket, audio nodes,
  subscriptions, listeners và timers.
- Có ownership rõ cho geometry, material, texture và asset cache dùng chung;
  tránh vừa leak vừa dispose nhầm tài nguyên còn được sử dụng.

## Kiểm chứng

- Vitest: state transitions, balance/content validation, capture, extraction,
  reward/research rules, persistence và authority khi các module đó tồn tại.
- Playwright: luồng người dùng từ preparation đến kết quả; i18n/settings,
  input, viewport; multiplayer nhiều browser context khi đã triển khai.
- Browser QA thực tế cho rendering, audio, WebGL, touch và hiệu năng.
- Lint, TypeScript strict và production build là kiểm tra bắt buộc cho thay đổi
  mã liên quan khi pipeline đã được thiết lập.
- Docker/Nginx triển khai client, route WebSocket và healthchecks; cấu hình
  PostgreSQL/Redis cùng hướng dẫn backup/migration khi có backend.

Phiên bản dependency đã khóa tại `pnpm-lock.yaml`; asset pipeline xử lý media, thiết bị tối thiểu và hosting chưa chốt.
GDD/roadmap có target FPS và content budget đề xuất, chưa phải số đã đo hoặc
asset đã có. Chốt production decisions bằng kiểm tra và ADR tại gate tương ứng.

## Engine sandbox M0 hiện có

Xem [module, clock, preload/disposal và giới hạn kiểm chứng](ENGINE_FOUNDATION.md).
`runtime/SceneManager` nối `input/`, `physics/` và `rendering/`; core simulation
không biết Rapier/React/Three. Zustand vanilla store xuất snapshot 4 Hz cho UI.
Sandbox không dùng server, không cấp rewards hoặc tuyên bố authority multiplayer.

## Player motor hiện có

[Player Controller M0](PLAYER_CONTROLLER.md) tách pure motor/state/stamina trong
`game-core/player` khỏi device mapping, Rapier contacts và camera/animation/audio.
Fixed tick nhận intent; rendering đọc state và UI lấy snapshot 4 Hz. Activity
context là dữ liệu do gameplay/authority cung cấp, không là action tùy ý từ input.
Chưa có server movement hoặc prediction/reconciliation.

## Interaction/cargo runtime — 02/12/2026

[Interaction System](INTERACTION_SYSTEM.md) bổ sung domain registry/detector,
PhysicsObjectSystem nhiều actor và ObjectPhysics port trong game-core; client
Rapier adapter sở hữu dynamic cargo, CCD/queries/impact queue. SceneManager
nối motor/input/snapshot/renderer và dispose domain trước physics. Domain
không import platform; chưa kết nối Colyseus gameplay hoặc persistence.

## Artifact runtime — 04/12/2026

[Artifact System](ARTIFACT_SYSTEM.md): shared contracts → content Zod/JSON →
game-core registry/factory/loot/rarity/behavior/extraction/Codex. Core nhận
physics/authority ports, không import renderer/platform; client ArtifactSession
nối Rapier/audio và local knowledge persistence, UI vẫn nhận clock snapshot.
Effects có expiry/dispose; echo visuals không tạo entity/evidence/loot. Chưa
nối map debug fixtures, ghost AI, mission/capture/economy hoặc P1 gameplay.

## Ghost AI runtime — 05/12/2026

[Ghost AI System](GHOST_AI_SYSTEM.md) bổ sung shared ghost contracts, immutable
validated content, FSM/Utility/perception/navigation/spawn/capture gate trong
`game-core/src/ghosts`. `GhostWorld` inject physics/topology/light/stimuli và
trusted equipment/notebook/capsule transaction; không phụ thuộc renderer hoặc
transport. `GhostSession` là solo authority adapter cho arena lab, fixed clock
và Zustand snapshot 10 Hz. `GhostDebugPanel` chỉ đọc snapshot, R3F dùng ref để
vẽ pose. Chưa có authoritative gameplay room, mission/map session integration
hay persistence. Không đổi dependency graph hoặc thêm dependency.

## Anomaly runtime — 07/12/2026

[Anomaly System](ANOMALY_SYSTEM.md) triển khai meter 0–100, terminal cycle,
seeded director, tám event, budget/cooldown/concurrency, safety graph và HUD
VI/EN. Lab `/#anomaly` cho kiểm thử topology solo; Artifact/Ghost Lab có meter
và nguồn commit thật. Cấu hình baseline/schema đồng bộ runtime qua
`content:anomaly:sync/check`. Chưa nối corridor collider Ga tàu số 0, full
mission authority hoặc room anomaly online; không đánh dấu M1/M2 hoàn thành.

## Inventory runtime — 07/12/2026

[Inventory System](INVENTORY_SYSTEM.md) bổ sung shared contracts, JSON/Zod content, pure
transaction ledger, strict protocol, client Zustand/keyboard/touch/drag-drop UI
và Colyseus room thật 1–4 client. Sequence/revision + draft validation bảo vệ
stack, weight, capacity và custody; resources không reset khi transfer/drop.
`content:inventory:sync/check` đồng bộ catalog/schema/aggregate design tuning.
Workbench độc lập, chưa nối mission world/capture/cargo/extraction hoặc account
persistence/reconnect. Không đánh dấu M1/M2/M3 hoàn thành.

## Shared visual presentation — 14/12/2026

[Visual direction & pipeline](VISUAL_DIRECTION.md) bổ sung `rendering/visual`,
`config/visual.ts` và `app/VisualPreferences`: app nối Zustand/OS vào context,
renderer chỉ đọc preferences, runtime refs/snapshots và sở hữu GPU resources.
Năm entry point R3F hiện có dùng `ArtCanvas`; hub/sandbox/co-op chia sẻ rig,
material/fog và budgets. GLB/glTF loader có KTX2/Meshopt, local decoder, LOD,
instancing và baked vertex lighting trên mẫu đèn nội bộ. `/#visuals` là art
review bench. Không đổi simulation/network authority hoặc thêm dependency;
chưa full-map baked GI/production rig/full content pack art.

## Security boundaries — 16/12/2026

`apps/server/src/security/HttpBoundary.ts` kiểm soát request/upgrade trước
Colyseus body pre-reader; payload/rate/origin limits không dựa vào header IP từ
client. `SafetyService` giữ guest preferences/report có TTL và lọc social signals
trước per-client replication. Identity/expiry/permission ở room adapter, luật
movement/custody/capture/extraction ở simulation, atomic settlement/delete ở DB.

[Threat model](SECURITY_THREAT_MODEL.md) và [remediation](SECURITY_REMEDIATION_REPORT.md)
ghi các trust boundaries/rủi ro còn mở. `nightshift` chưa gắn durable economy;
standalone mission/labs được giới hạn development/test. Không thêm Redis, TLS proxy
hoặc moderation service giả. Safety JSON/schema được đồng bộ bởi gate multiplayer.
