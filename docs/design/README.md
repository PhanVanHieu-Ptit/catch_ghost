# Hồ sơ thiết kế chuyên sâu

**Truyện 2D — 27/12/2026:** [Contract sáu hồ sơ](../MINI_GAME_2D_STORY.md), catalog/save schema `config/mini2d-story*`, gate chung `content:mini2d:check`. Bộ truyện này dùng progress riêng, không phải campaign sáu map trong GDD.

**Mini-game 2D — 27/12/2026:** [Đặc tả runtime](../MINI_GAME_2D.md), config/schema `config/mini2d.*.json`, gate `content:mini2d:check`. Đây là luật riêng của entry mặc định; không áp dụng balance 3D/Lite cũ cho map 2D.

**Triển khai 26/12/2026:** [Nightshift art slice](../NIGHTSHIFT_ART_SLICE.md)
đưa model/rig/clip Mai Khuê và model Ma Chuông/tủ vé có Low vào Lite.
Contract/matrix NS-ART và [báo cáo kiểm chứng](../testing/2026-12-26/nightshift-slice.md)
giữ phạm vi presentation; chưa đóng gate thẩm mỹ hoặc DH26-C–G.

**Đề xuất 26/12/2026:** [Kế hoạch phác thảo toàn bộ trải nghiệm](../plans/2026-12-26/README.md),
[nhân vật và cốt truyện](../plans/2026-12-26/characters-and-story.md),
[storyboard](../plans/2026-12-26/visual-storyboard.md) đáp ứng yêu cầu về hình
ảnh, nhân vật, kinh dị/hài, co-op và truyện. Đây là tiền sản xuất, chưa chốt
canon, sửa gameplay/config hoặc nghiệm thu acceptance runtime. Khi triển khai
luật mới phải cập nhật contract, đặc tả, tuning/schema và matrix cùng patch.

**Web Lite 17/12/2026:** [Thiết kế và module gameplay](../LITE_GAMEPLAY.md)
định nghĩa profile solo mới `/#lite`: preparation, map 3D liên tục, cổ vật/túi,
AI cùng collision/LOS, hiding và extraction/results. Tuning/schema tại
`config/lite.*`; gate LITE-01…08. Không thay authority hoặc luật các lab/co-op
cũ, không tự nghiệm thu full P0/P1. Balance và thiết bị thật còn cần playtest.

**Security 16/12/2026:** [Audit và remediation](../SECURITY_REMEDIATION_REPORT.md),
[threat model](../SECURITY_THREAT_MODEL.md), [checklist](../SECURITY_CHECKLIST.md) và
[privacy/retention](../SECURITY_PRIVACY.md) bổ sung protocol v4, server mute/block,
report giới hạn, lobby moderation, default communication off, nickname opt-in,
account deletion và hardening authority/settlement. Capture/Inventory/Diagnostics
và standalone `mission` chỉ đăng ký development/test; `nightshift` vẫn settlement
trong bộ nhớ. Chưa nghiệm thu public production, durable co-op hoặc M1/M2/M3.


**Runtime 15/12/2026 — UX & tutorial:** [Rà soát 12 màn và user journeys](../UX_REVIEW.md)
ghi tutorial tương tác tám bài có skip/replay/checkpoint, điều khiển lưu, Settings
trong phiên, VI/EN và cải thiện mobile/recovery. Kiểm chứng bằng automation và
ảnh Chromium; chưa thay playtest người dùng/thiết bị thật hoặc nghiệm thu P0/P1.

**Runtime 14/12/2026 — Audio System:** [Contract](../AUDIO_SYSTEM.md) bổ sung Web Audio
buses, motif/ambience original, spatial/occlusion và cues theo sự kiện thật trong
sandbox/labs/mission/chambers/base; volume lưu, autoplay opt-in, chỉ báo/phụ đề
VI/EN và resource budgets. Không đổi balance/authority, chưa voice chat hoặc
mix production/QA thiết bị thật, không hoàn tất gate M1/M2/M3.

**Runtime 13/12/2026 — Story & Game Modes:** [Contract](../STORY_GAME_MODES_SYSTEM.md)
triển khai sáu chương/12 mission, 36 hồ sơ và 18 câu thoại VI/EN; skip/replay,
archive search và save/cursor solo có version. `GameModeRegistry` snapshot bảy
mode với gameplay/reward gates riêng; sáu mode ngoài Story hỗ trợ room
`mission` Colyseus 1–4 người, gồm Custom Room thật. Gameplay dùng map node;
chưa campaign sáu map 3D hoặc Story account/co-op persistence. Không nghiệm thu
M1/M2/M3. Tuning runtime `story.default.json`, gate `content:story:check`.


**Content 12/12/2026:** [Catalog sáu pack](../CONTENT_PACKS.md) đã có đúng 6 map,
24 linh thể, 100 cổ vật, 20 thiết bị, 4 nghề, 40 nhiệm vụ thường, 12 story,
30 event và 50 trang trí ở mức dữ liệu/rule simulation/map blockout.
Export opt in `@da-hanh/content/packs`; có gate duplicate/ref/asset/config,
schema snapshot và kiểm thử từng pack. Chưa promote vào mission world 3D,
lab/room/save hiện tại hoặc nghiệm thu bản game hoàn chỉnh.

**Runtime 12/12/2026 — Cooperative gameplay:** [Contract](../COOPERATIVE_GAMEPLAY_SYSTEM.md)
đã nối ping/quick chat ưu tiên, shared objectives, mang đôi có lời mời, cộng
hưởng/cứu hộ, shared extraction, HUD đội, spectator, bốn kỹ năng hỗ trợ và
hiệu ứng hài có TTL vào room `nightshift` 1–4 người. Có AFK/disconnect và luật
chống cản trở; không voice hoặc giả giọng người chơi. Protocol v3, tuning
`multiplayer.cooperation`. Phạm vi buồng 3D theo node; chưa full map Rapier,
durable account settlement hoặc nghiệm thu M1/M2/M3.

**Runtime 11/12/2026 — Network synchronization:** [Contract](../MULTIPLAYER_SYSTEM.md)
bổ sung movement/rotation/animation trong buồng 3D theo node nhiệm vụ, Ghost AI,
Anomaly và world replication authoritative. Có prediction/reconciliation, input sequence
và pose epoch, delta/keyframe/resync, interpolation, interest radius và Debug Overlay.
Kiểm thử mạng seeded với 4 peers, RTT tới 400 ms và application loss tới 10%.
Chưa ghép map Ga tàu số 0/Rapier sandbox hoặc durable settlement; không hoàn tất
M1/M2/M3. Các ghi chú runtime cũ bên dưới là lịch sử trước bổ sung này.

**Runtime 10/12/2026 — Multiplayer rooms:** [Contract triển khai](../MULTIPLAYER_SYSTEM.md)
đã có guest authentication, room/session 1–4 người, public/private, mã mời,
ready/role/equipment, countdown, reconnect và lifecycle Waiting → Preparing →
Loading → Playing → Extracting → Results → Closed. UI `/#lobby` dùng server
Colyseus thật và MissionSystem trên bản đồ node. Tuning `multiplayerRuntime`
thay proposal lobby/network trong phạm vi này; chưa mission 3D/Rapier co-op,
account login, Redis multi-process hoặc durable settlement cho room mới.
Không đánh dấu M1/M2/M3 hoàn tất.

**Runtime 10/12/2026 — Economy & Persistence:** [Contract triển khai](../ECONOMY_PERSISTENCE_SYSTEM.md)
có bốn resource balances, Artifact Collections, Shop/Crafting/Upgrade/Collection UI,
ledger idempotent, IndexedDB solo với migration/backup/recovery và PostgreSQL
server-side tùy chọn qua DATABASE_URL. Guest capability do server cấp; settlement
roster atomic, journal/retry và row locking. Tuning `economy.default.json` thay
proposal economy trong phạm vi kho tiếp vận. Ngân sách Character/Base và loadout
cũ vẫn độc lập; chưa persistent XP/skills online hoặc hoàn tất M3. Các ghi chú
runtime cũ bên dưới mô tả hiện trạng tại ngày viết và được cập nhật bởi mục này.

**Runtime 09/12/2026 — Base Hub:** [Trạm Điều Tra Số 13](../BASE_HUB_SYSTEM.md) có tám khu vực 3D solo, quầy tương tác dùng motor hiện có, nghiên cứu/chăm sóc không phạt offline, chế tạo/kho căn cứ, nâng cấp, trang trí và save versioned. Phòng điều hành nối nhiệm vụ và lời mời Colyseus thật. Tuning `cfg.baseRuntime` thay proposal base cũ trong phạm vi hub; chưa shared online base, ví hợp nhất, transfer loadout hoặc DB. Chưa hoàn tất gate Persistent MVP.

**Runtime 09/12/2026:** [Character & Progression System](../CHARACTER_PROGRESSION_SYSTEM.md)
đã nối Mission Operations: Trinh sát, Kỹ thuật viên, Nhà nghiên cứu, Người vận
chuyển; XP/level, research rank, mastery, achievement, unlock, skill upgrade và
respec, UI VI/EN, save solo có version và server-owned room-session profiles.
Tuning `cfg.charactersRuntime` / `config/characters.*` là nguồn runtime. Nghề,
skill và công thức progression của proposal cũ bên dưới được lưu làm lịch sử,
không ghi đè runtime này. Chưa account/DB hoặc nối mission 3D; chưa playtest balance.


**Runtime 08/12/2026:** [Mission & Extraction System](../MISSION_SYSTEM.md) có
board nhiệm vụ chơi được, tám loại contract + training, lifecycle theo yêu cầu
mới, required/optional/hidden/timed/cooperative objectives, capture-to-cargo,
partial extraction/rescue/reconnect và settlement idempotent trong bộ nhớ.
Tuning `cfg.missionsRuntime` / `config/missions.*` được snapshot riêng. Chưa
nối mission 3D, physics/inventory labs, tài khoản hoặc PostgreSQL. Phần proposal
v0.1 bên dưới vẫn được giữ; khác biệt runtime theo tài liệu mới.


[Resonance Capture runtime](../RESONANCE_CAPTURE_SYSTEM.md) đã có bảy bước,
năm mini-game, UI Việt/Anh/accessibility và room Colyseus 1–4 người trong buồng
kiểm định độc lập. `config/capture.*` được sinh từ runtime tuning; proposal
`cfg.capture` không được load. Chưa nối mission map/AI/extraction/persistence.

Phiên bản **0.1.0 — design proposal**, ngày **29/11/2026**.
Điểm vào: [Game Design Document](../game-design-document.md).
Đây là thiết kế, không phải mô tả tính năng đã được triển khai hay đã playtest.

| Tài liệu | Chủ đề |
| --- | --- |
| [Design contract](design-contract.md) | Invariants, state machine, kết quả trận, thứ tự giải quyết sự kiện |
| [World & narrative](world-and-narrative.md) | Thế giới, timeline, nhân vật truyện, cấu trúc hồ sơ |
| [Characters & skills](characters-and-skills.md) | Nghề nghiệp, vai trò, sống/gục, kỹ năng |
| [Controls & interaction](controls-and-interaction.md) | Input, tương tác và xử lý tranh chấp |
| [Physics & artifacts](physics-and-artifacts.md) | Carry, integrity, hành vi cổ vật, cứu vật mắc kẹt |
| [Ghost AI](ghost-ai.md) | Senses, state machine, evidence và điều kiện công bằng |
| [Resonance capture](resonance-capture.md) | Nhận diện, công thức cộng hưởng và ngắt luồng |
| [Anomaly](anomaly-system.md) | Áp lực dị biến, event director và môi trường động |
| [Procedural maps](procedural-map-generation.md) | Sinh graph, xác thực khả năng hoàn thành, fallback |
| [Extraction](extraction-system.md) | Cargo escrow, boarding, deadline và outcome |
| [Inventory & equipment](inventory-and-equipment.md) | Slots, pin, supplies và kit tối thiểu |
| [Quests & missions](quests-and-missions.md) | Objective predicates, mission states và story flags |
| [Progression & economy](progression-and-economy.md) | Settlement, rewards, sinks và chống nhân đôi |
| [Base & ghost care](base-building-and-ghost-care.md) | Căn cứ, collection, comfort và nghiên cứu |
| [Multiplayer](multiplayer-gameplay.md) | Authority, reconnect, consensus và phối hợp |
| [UI/UX & accessibility](ui-ux-accessibility-localization.md) | Screens, touch, localization, settings |
| [Design System đã triển khai](../DESIGN_SYSTEM.md) | Tokens, component contracts, 10 màn UI prototype và giới hạn kiểm tra |
| [Art & sound](art-and-sound-direction.md) | Ngôn ngữ tạo hình, âm thanh và asset provenance |
| [Balance & configuration](balance-and-configuration.md) | Đơn vị, công thức, giới hạn và validation |
| [MVP & roadmap](mvp-and-roadmap.md) | P0/P1/P2, milestone gates và rủi ro |
| [Acceptance matrix](acceptance-matrix.md) | Scenario nghiệm thu liên hệ xuyên hệ thống |
| [Balance JSON](config/balance.default.json) | Thông số tuning được tách khỏi prose và mã gameplay |
| [Balance schema](config/balance.schema.json) | Kiểu, bounds và các field khóa theo design invariant |
| [Content catalog JSON](config/content.catalog.json) | Content ID, thông số riêng cho từng loại, đề xuất P0/P1 |

Thứ tự đọc: GDD → design contract → tài liệu hệ thống liên quan → configuration
→ acceptance matrix. Các file JSON là dữ liệu thiết kế, chưa được ứng dụng load.

Quy tắc ưu tiên: brief gốc và yêu cầu trực tiếp của người dùng → design contract
cho invariants/kết quả trận → tài liệu hệ thống cho thuật toán → JSON cho giá trị
tuning. Nếu prose và JSON lệch giá trị, dùng JSON và cập nhật prose; không dùng
config để vô hiệu hóa invariant. Thay đổi luật cần sửa contract và acceptance.

[Nền tảng engine M0 đã triển khai](../ENGINE_FOUNDATION.md) mô tả sandbox kỹ thuật,
tách khỏi nghiệm thu vòng chơi P0 và co-op P1.

[Player Controller M0 mở rộng](../PLAYER_CONTROLLER.md) có
[tuning riêng](config/player-controller.default.json) và
[schema](config/player-controller.schema.json); không thay full mission balance loader.

Runtime sandbox: [Interaction và Physics Objects](../INTERACTION_SYSTEM.md),
baseline `config/interaction-objects.default.json` và schema tương ứng. Đây là
loader kỹ thuật cùng prototype, chưa là full mission design-config loader.

[Map System — Ga tàu số 0](../MAP_SYSTEM.md) có generator/validator và debug
viewer 2D/3D đã triển khai. Yêu cầu mới 03/12/2026 chọn Ga tàu số 0 làm kit đầu
tiên; Bến Sương/Kênh Vắng trong proposal cũ chưa là runtime content. Kit runtime
`packages/content/src/station-zero.json`; baseline kỹ thuật tại
`config/map-generation.default.json`, schema tại `config/map-kit.schema.json`.

[Artifact System — runtime](../ARTIFACT_SYSTEM.md) có catalog 30 mẫu, 9 behavior,
escrow/manifest và Codex trong solo lab. Baseline/schema `config/artifacts.*`
được sinh từ runtime content; `content.catalog.json` trước đây vẫn là proposal,
không phải loader hoặc tuning runtime của hệ này.

[Ghost AI System — runtime](../GHOST_AI_SYSTEM.md) có sáu loài theo yêu cầu mới
05/12/2026, FSM + Utility AI, perception/navigation/spawn/capture gate và lab
2D/3D. `config/ghosts.default.json`/`ghosts.schema.json` sinh từ runtime catalog;
khác `cfg.ghost`/`content.spirits` proposal cũ. Chưa là full mission/co-op.

## Anomaly runtime — 07/12/2026

[Anomaly System](../ANOMALY_SYSTEM.md) triển khai meter 0–100, terminal cycle,
seeded director, tám event, budget/cooldown/concurrency, safety graph và HUD
VI/EN. Lab `/#anomaly` cho kiểm thử topology solo; Artifact/Ghost Lab có meter
và nguồn commit thật. Cấu hình baseline/schema đồng bộ runtime qua
`content:anomaly:sync/check`. Chưa nối corridor collider Ga tàu số 0, full
mission authority hoặc room anomaly online; không đánh dấu M1/M2 hoàn thành.

## Inventory runtime — 07/12/2026

[Inventory System](../INVENTORY_SYSTEM.md) bổ sung shared contracts, JSON/Zod content, pure
transaction ledger, strict protocol, client Zustand/keyboard/touch/drag-drop UI
và Colyseus room thật 1–4 client. Sequence/revision + draft validation bảo vệ
stack, weight, capacity và custody; resources không reset khi transfer/drop.
`content:inventory:sync/check` đồng bộ catalog/schema/aggregate design tuning.
Workbench độc lập, chưa nối mission world/capture/cargo/extraction hoặc account
persistence/reconnect. Không đánh dấu M1/M2/M3 hoàn thành.
