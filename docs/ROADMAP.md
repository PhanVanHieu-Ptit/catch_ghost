# Lộ trình và hiện trạng

**Web Lite 17/12/2026:** [Profile solo](LITE_GAMEPLAY.md) có đường triển khai
chuẩn bị → khám phá map 3D → thu thập/túi → tránh linh thể/nấp → rút lui → kết
quả/replay. Gate LITE-01…08 tách khỏi M1 proposal có capture và M2 co-op. Bước
tiếp theo là playtest balance, benchmark whole-run và QA thiết bị thật; chưa
gọi là release mobile hoặc game co-op hoàn chỉnh.

**Security 16/12/2026:** [Audit và remediation](SECURITY_REMEDIATION_REPORT.md),
[threat model](SECURITY_THREAT_MODEL.md), [checklist](SECURITY_CHECKLIST.md) và
[privacy/retention](SECURITY_PRIVACY.md) bổ sung protocol v4, server mute/block,
report giới hạn, lobby moderation, default communication off, nickname opt-in,
account deletion và hardening authority/settlement. Capture/Inventory/Diagnostics
và standalone `mission` chỉ đăng ký development/test; `nightshift` vẫn settlement
trong bộ nhớ. Chưa nghiệm thu public production, durable co-op hoặc M1/M2/M3.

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

**06/12/2026 — module Resonance Capture:** bảy bước, năm mini-game, dữ liệu
độ khó, UI/feedback/accessibility và Colyseus room 1–4 người đã có trong
[capture lab](RESONANCE_CAPTURE_SYSTEM.md). Core/shared/protocol, capsule atomic,
timeout/cancel/retry/disconnect, room thật và browser flows có tests. Đây chưa
là full M1/M2: map/AI/equipment mission/extraction/settlement/persistence chưa
nối; không đánh dấu gate P0/P1 hoàn thành. Các ghi chú ngày trước dưới đây là
hiện trạng lịch sử theo từng sandbox.

Ngày ghi nhận brief: **29/11/2026** (Asia/Ho_Chi_Minh).

## Hiện trạng đã kiểm tra

- Repository ban đầu chỉ có `README.md` và Git metadata.
- Đã ghi nhận brief, quy ước phát triển, kiến trúc mục tiêu, lộ trình và yêu
  cầu provenance tài sản.
- Đã soạn [GDD v0.1](game-design-document.md), [hồ sơ hệ thống](design/README.md),
  balance/content JSON, schema và acceptance matrix. Đây là thiết kế đề xuất,
  chưa có gameplay hoặc kết quả playtest.
- Đã thiết lập pnpm workspace, React/Vite client, Colyseus host cho health và
  diagnostic protocol, shared/game-core/protocol/content/ui, TypeScript strict,
  lint/format, Vitest, Playwright, hooks, GitHub CI và Docker development.
- Đã triển khai Design System với tokens, 15 component tái sử dụng và 10 màn hình
  UI prototype; settings VI/EN/accessibility lưu cục bộ, input menu keyboard/touch/
  standard gamepad. Xem [phạm vi và giới hạn](DESIGN_SYSTEM.md).
- Đã có [sandbox engine M0](ENGINE_FOUNDATION.md), cảnh phòng/hành lang,
  capsule Rapier, cửa/công tắc/pickup/end, input desktop/touch, preload/fallback,
  debug metrics và lifecycle cleanup. Chưa có database hoặc production deployment.
- Đã có sandbox 3D chơi thử; chưa có vòng nhiệm vụ hoặc milestone gameplay M1 hoàn thành.

Lộ trình dưới đây thể hiện thứ tự dự kiến, không phải cam kết thời gian.
Mỗi nhiệm vụ cụ thể cần kiểm tra lại codebase và nêu implementation plan.
Scope chi tiết theo [MVP/priority matrix](design/mvp-and-roadmap.md): P0 solo
vertical slice, P1 co-op MVP, P2 mở rộng. Milestone IDs đồng bộ với GDD v0.1;
gate D0 chỉ hoàn thành tài liệu, không hoàn thành M0 hoặc M1.

## M0 — Nền tảng kỹ thuật

**Trạng thái: đang triển khai — đã có workspace/tooling và host nền tảng.**
Cảnh 3D, nhân vật có va chạm và gameplay input đã có trong sandbox M0.
Có controls, quality, master volume/cue chữ riêng cho sandbox; chưa QA thiết bị
thật hoặc đo performance budget. Gate tổng thể chưa tự coi là hoàn thành từ UI.
Settings giao diện và input menu vẫn độc lập.
Diagnostic room không hoàn thành milestone multiplayer.

- React + TypeScript strict + Vite; R3F/Drei/Three.js, Rapier, Zustand.
- Ranh giới domain/simulation/runtime/rendering/UI và dữ liệu balance ban đầu.
- Design tokens, cấu trúc i18n vi/en, settings và input actions dùng chung.
- Thiết lập lint, typecheck, Vitest, Playwright, production build và hướng dẫn chạy.
- Cảnh 3D tối thiểu, nhân vật có va chạm và lifecycle cleanup.

**Nghiệm thu:** cài đặt và chạy được từ checkout sạch; các lệnh kiểm tra đã
cấu hình chạy thành công; điều khiển nhân vật trong cảnh có va chạm; lỗi load
WebGL/assets có phản hồi phù hợp; chưa tuyên bố hỗ trợ multiplayer.

## M1 — Prototype single-player có vòng chơi khép kín

**Trạng thái: chưa triển khai. Phụ thuộc M0.**

- Một nhiệm vụ và địa điểm hư cấu nguyên bản, đủ lối đi để khám phá và rút lui.
- Preparation → exploration → collect → encounter → capture → extraction
  → kết quả → quay về trạm.
- Theo budget GDD v0.1: ba loại cổ vật có hành vi riêng, hai loài lựa chọn có
  dấu hiệu nhận diện và cộng hưởng có thể thành công/thất bại; một ghost active
  mỗi mission; một location kit modular cùng tutorial/recovery contract.
- Dị biến phản ứng với hành động và tạo ít nhất một thay đổi môi trường.
- Kết quả phân biệt hoàn thành, thất bại và rút lui sớm; rewards/research cơ bản.
- UI/điều khiển desktop và touch, vi/en và accessibility settings cơ bản.
- Dùng hình học/asset tự tạo hoặc tài sản có giấy phép được ghi nhận đầy đủ.

**Nghiệm thu:** chơi trọn vòng mà không dùng console hoặc debug shortcut;
test luật capture/extraction/rewards; E2E luồng thành công và thất bại;
chạy lại nhiệm vụ không nhân đôi phần thưởng hoặc giữ trạng thái trận cũ.

## M2 — Co-op authoritative 1–4 người

**Trạng thái: chưa triển khai. Phụ thuộc M1.**

- Node.js/Colyseus/WebSocket, lobby/room và server-owned simulation.
- Đồng bộ vị trí, tương tác, cổ vật đang mang, linh thể, dị biến và extraction.
- Xác thực command, xử lý join/leave/reconnect và tranh chấp tương tác.
- Cơ chế phối hợp có tác dụng thực tế, nhưng vẫn cho phép solo.

**Nghiệm thu:** nhiều client chạy nhiệm vụ cùng nhau; server từ chối input
không hợp lệ; không thể tự cấp rewards bằng client; test reconnect và hai
người tương tác cùng vật; đo độ trễ và chi phí đồng bộ trong điều kiện xác định.

## M3 — Tiến trình, căn cứ và nghiên cứu

**Trạng thái: chưa triển khai. Phụ thuộc M2.**

- PostgreSQL, migrations, hồ sơ người chơi và lưu tiến trình.
- Inventory, upgrades nhân vật/thiết bị/căn cứ, research unlocks.
- Collection/chăm sóc linh thể và tiến trình cốt truyện qua nhiệm vụ.
- Content budget P1: tổng hai location kits, bốn loài, sáu loại cổ vật, bốn
  nghề, contract địa điểm kế tiếp và chương truyện đầu; tất cả chưa triển khai.
- Settlement có transaction/idempotency; Redis phục vụ session/coordination
  theo nhu cầu thực tế.

**Nghiệm thu:** dữ liệu tồn tại sau khi khởi động lại; retry không nhân đôi
rewards; không mua khi thiếu tài nguyên; nghiên cứu/mở khóa khớp dữ liệu;
migration và quy trình phục hồi được kiểm tra.

## M4 — Release candidate: chất lượng và vận hành

**Trạng thái: chưa triển khai. Phụ thuộc các hệ thống cần mở rộng.**

- Hoàn tất nội dung P0/P1 và hồ sơ truyện nguyên bản theo budget GDD.
- Tinh chỉnh nhịp kinh dị/hài hước, feedback cộng hưởng và cân bằng solo/co-op.
- Âm thanh, VFX, animation, ánh sáng; manifest giấy phép và hồ sơ thiết kế.
- QA desktop/tablet/mobile; hoàn thiện vi/en, accessibility và performance tiers.
- Docker/Nginx, WebSocket routing, cấu hình dịch vụ, secrets, CI, healthchecks,
  logging, backup/restore và deployment/rollback.
- Kiểm thử hồi quy, nhiều phòng, mất kết nối/lỗi dịch vụ; tài liệu vận hành
  và known issues được ghi nhận trung thực.

**Nghiệm thu:** nội dung không có tham chiếu thiếu; playtest các cấp độ khó;
kiểm tra từng thiết bị/browser đã công bố hỗ trợ; không có tài sản chưa rõ quyền
sử dụng; acceptance P0/P1 và phục hồi/rollback thực tế đạt bằng chứng.

## M5 — Expansion sau MVP

**Trạng thái: chưa triển khai. P2, phụ thuộc M0–M4.**

- Biome/địa điểm và chương truyện mở rộng, investigation/transport templates.
- Decor, layout tự do hoặc voice tùy chọn chỉ sau khi có spec/QA riêng.
- Public matching hoặc nhiều ghost active cần bổ sung authority, safety và
  moderation/UX phù hợp trước triển khai.

**Nghiệm thu:** nội dung được chọn có spec và acceptance riêng, không phá
invariant/baseline solo viability hoặc làm hỏng các gate MVP đã đạt.

## Nguyên tắc cập nhật

### Map System — 03/12/2026

Đã triển khai [Ga tàu số 0](MAP_SYSTEM.md), kit đầu tiên theo yêu cầu mới:
chín khu vực, seeded modular generation, geometric/navigation/spawn validator,
fallback có validation, static Rapier adapter và debug viewer 2D/3D với seed
link/JSON export. Có seed suite và test Rapier; chưa có vòng nhiệm vụ, AI,
event playback, mission quota/evidence validator hoặc multiplayer. M1 chưa hoàn tất.

Chỉ đánh dấu hoàn thành khi tính năng đã tồn tại và có bằng chứng kiểm tra.
Ghi rõ lệnh đã chạy, lỗi môi trường và giới hạn kiểm chứng trong báo cáo nhiệm vụ.
Không lấy tài liệu kiến trúc hoặc UI mô phỏng làm bằng chứng hệ thống hoạt động.

## Cập nhật controller M0 — 01/12/2026

Đã triển khai [Player Controller](PLAYER_CONTROLLER.md) với walk/sprint/crouch/
jump, stamina, 10 state, remap/hold-toggle, joystick, touch look, camera 1st/3rd
person, KCC slope/stair/clearance và animation/audio blockout. Carrying hiện
được nối cờ nhặt mẫu; Capturing/Incapacitated nhận activity context, chưa có
capture/damage/revive gameplay. M1 và multiplayer M2 vẫn chưa hoàn thành.

## Cập nhật kỹ thuật — 02/12/2026

Sandbox có [interaction/cargo vật lý](INTERACTION_SYSTEM.md): nhặt, mang,
thả/đặt/xoay, cửa/công tắc/máy đo/hồ sơ, tải và stamina, durability/recovery.
Domain pair-carry/race/disconnect có test nhiều actor, chưa có client co-op
hoặc authoritative gameplay room. M1/P0/P1 toàn bộ chưa được coi là hoàn tất.

## Tiến độ Artifact System — 04/12/2026

Đã có [runtime artifact lab](ARTIFACT_SYSTEM.md): 30 definition/6 rarity,
registry/factory/weighted loot/value, 9 behavior, Codex local, artifact escrow
và manifest extraction. Chưa hoàn thành milestone M1: còn tích hợp nhiệm vụ,
map gameplay/AI, capture và rewards. Stimulus attraction có contract nhưng chưa
AI consumer; P1 authority/persistence chưa được triển khai bởi thay đổi này.

## Tiến độ Ghost AI — 05/12/2026

Đã có [Ghost AI System](GHOST_AI_SYSTEM.md): 11-state FSM + Utility AI, sáu loài,
perception bảy khía cạnh, authored safe spawner, dynamic navigation checks,
distance/activity scheduling và GhostDebugPanel. Solo lab có scan/counterplay/
channel/seal transaction, VI/EN và 2D/3D. Chưa tích hợp map mission, extraction,
rewards, full resonance locking/pulses/helpers hoặc gameplay authoritative room;
M1/P0/P1 vẫn chưa hoàn tất. GAI tests xác nhận module/lab, chưa đo tải nhiều AI
hoặc kiểm tra trên mobile/tablet thật.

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

## Cập nhật visual kit — 14/12/2026

[Shared visual direction](VISUAL_DIRECTION.md) và xưởng `/#visuals` đã triển khai
presentation procedural trên các module hiện có: character/ghost rig, môi
trường/thiết bị/cổ vật, animation/VFX, fog, bloom có chọn lọc, contact shadows,
presets, accessibility và pipeline GLB/glTF/KTX2/LOD/instancing. Asset status
phân biệt placeholder và decoder phần mềm. Chưa nghiệm thu art production cho
mọi loài/map, baked GI toàn cảnh, texture authoring/compression batch hoặc QA
GPU/thiết bị thật. Không đánh dấu milestone gameplay/co-op hoàn tất vì nâng
cấp presentation này.

## Performance audit — 15/12/2026

[Performance audit](PERFORMANCE_AUDIT.md) bổ sung baseline và số đo sau từng nhóm
render/quality, presets Low/Medium/High/Ultra và adaptive DPR tùy chọn.
Có số đo Chromium SwiftShader và native Metal trên Apple M4; touch là emulation, chưa nghiệm thu
60 FPS GPU desktop / 30 FPS thiết bị mobile thật hoặc memory plateau qua mission đầy đủ.
Raw số đo và cách tái hiện ở `docs/performance/`; không thay gameplay/authority.
