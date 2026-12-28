# Design contract — luật dùng chung

## Xác minh và chạy thoát 2D — 28/12/2026

[Contract mini2d-2](../MINI_GAME_2D_PRESSURE.md) ưu tiên hơn luật cargo-only mini2d-1 bên dưới. Entry mặc định cần ba món/bằng chứng → channel tại điểm hồ sơ → thoát trong min(hạn ca, cửa sổ 35–45s). Movement/damage hủy channel; alarm báo trước 2,5s và chỉ cấp vị trí nguồn phát. Đủ túi nhưng chưa xác minh vẫn phải xác nhận Withdrawn, không mở hồ sơ. Damage/deadline trước commit, pause/replay bao gồm trạng thái operation. Save truyện v1 giữ tương thích.

## Cốt truyện Ga tàu số 0 — 27/12/2026

[Luật đầy đủ](../MINI_GAME_2D_STORY.md): một dấu nhớ/loại cổ vật/hồ sơ khi nhặt thật; radio theo simulation time/alert/hide; nhật ký pause có thể bỏ đọc. Thành công với ba món và loại bằng chứng bắt buộc, sau đó chọn debrief mới mở hồ sơ kế; rút sớm/thất bại không mở. Quan sát lưu cuối ca dù thất bại, cargo vẫn theo extraction. Ba kết cục theo 18 manh mối/quyết định cuối. Local save riêng, lỗi storage giữ tiến độ trong phiên và bảo toàn bản không đọc được; không tạo reward online.

## Mini-game 2D — 27/12/2026

[Contract đầy đủ](../MINI_GAME_2D.md#luật-mini2d-1) là nguồn luật cho entry mặc định: 180 giây, ba HP/ô túi, ba loại cổ vật có hiệu ứng riêng, AI có telegraph/LOS/hearing, trốn hữu hạn, cửa rút 1,4 giây có hủy/xác nhận rút sớm. Deadline/damage trước extraction, kết quả đóng một lần; không ghi economy/save cũ. Config và schema có gate drift, simulation độc lập renderer. Contract Lite 3D cũ chỉ áp dụng `/#lite3d`.

## Nightshift art slice — 26/12/2026

[Đặc tả presentation](../NIGHTSHIFT_ART_SLICE.md): Mai Khuê trong preparation,
Ma Chuông/tủ vé trong Lite có GLB/Low và fallback. Camera/góc/pose/expression
portrait không ghi world, kit, evidence, story, reward hoặc save. Field preview
dùng ánh sáng nền/key và preset Low như Lite; portrait thêm một fill light.
Overlay bám solid fixtures hiện có, không tạo lối đi/interaction mới.
Không đổi gameplay rules hoặc tuning/schema; skeleton/mixer/GPU cleanup thuộc
model owner. Chưa nghiệm thu art production, full campaign hoặc co-op cùng map.

## Cải tổ module — 19/12/2026

Luật Lite và seed `lite-1` giữ nguyên. [Kiến trúc](../ARCHITECTURE.md) chuẩn hóa
clock/event/cleanup, UI command/read contracts và layout/fixtures dùng chung.
Config `lite.runtime`/`lite.world` chỉ đặt tên cho giá trị hard-code trước đây,
có schema default cho config cũ; mirror/schema cập nhật cùng nguồn runtime.
Event trình bày không có quyền ghi custody/reward; local bus không thay protocol
server. Menu/Lite chia sẻ lựa chọn mute; pause/visibility không bật lại âm thanh.

## Web Lite — contract 17/12/2026

Profile riêng tại `/#lite`: [đặc tả](../LITE_GAMEPLAY.md), tuning/schema
`config/lite.*`, nguồn `packages/content/src/lite.default.json`.

Presentation 22/12/2026: `/` và `/#lite` mở chuẩn bị thám hiểm, `/#station` mở
bàn trực. Deep link khác giữ nguyên. Scene chuẩn bị tĩnh không sở hữu simulation; surface
dressing/đèn cầm tay không thêm collider hoặc thay LOS. HUD mục tiêu lấy túi
thật; đạt quota chỉ đổi hướng dẫn, không phát thưởng. LITE-10 kiểm VI/EN,
kit và giao diện hẹp; luật/version/tuning phía dưới không đổi.

- Một LiteRun sở hữu HP, clock, custody, extraction và result. Không ghép hai
  terminal của Prototype/Mission/Artifact Lab; không cấp progression online.
- Runtime ID cổ vật/quái phải có trong catalog nội bộ. Seed + version tái tạo
  placement/door/spawn; không dùng clock/Math.random cho gameplay.
- Player, AI segment, LOS, pickup/drop và cửa dùng cùng world Rapier. Cửa
  không đóng vào player/quái. Không target/pickup/AI sight xuyên cover.
- `world → bag → extracted/lost`; bag slot/kg kiểm lại tại commit. Drop bị
  chặn không thay custody. Result detached/frozen, tạo một lần.
- Nấp chỉ khi không bị thấy, giữ nguyên vị trí, TTL hữu hạn; không cấp trạng
  thái vô địch khi đang bị nhìn thấy. Crouch sau cover thật cắt LOS.
- Deadline và damage trước pickup/extraction commit; death/timeout không cấp
  Success. Exit không khóa bởi quota/pin; dưới quota cần xác nhận rút sớm.
- Fixed 30 Hz, HUD 10 Hz, render refs; pause/blur không catch-up. Restart/exit
  hủy input/listeners/audio/physics/registry. LITE-01…08 là gate riêng;
  không đánh dấu hoàn tất full P0/P1 hoặc co-op từ phiên solo này.

**Security 16/12/2026:** [Audit và remediation](../SECURITY_REMEDIATION_REPORT.md),
[threat model](../SECURITY_THREAT_MODEL.md), [checklist](../SECURITY_CHECKLIST.md) và
[privacy/retention](../SECURITY_PRIVACY.md) bổ sung protocol v4, server mute/block,
report giới hạn, lobby moderation, default communication off, nickname opt-in,
account deletion và hardening authority/settlement. Capture/Inventory/Diagnostics
và standalone `mission` chỉ đăng ký development/test; `nightshift` vẫn settlement
trong bộ nhớ. Chưa nghiệm thu public production, durable co-op hoặc M1/M2/M3.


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


**Inventory runtime 07/12/2026:** [Inventory System](../INVENTORY_SYSTEM.md)
là ledger workbench solo/server độc lập: 8 backpack + 4 từ bag, 4 quick
references, body/hand/utility/anchor/drone/bag, hard cap 28 kg. Tám thiết bị mới
đọc catalog/schema `config/inventory.*`; `cfg.inventory` aggregate đồng bộ.
Mọi intent qua validated command, clone/validate/commit atomic, revision và
per-actor sequence; transfer đổi custody, giữ origin/resources/cooldown.
Expanded slots phải rỗng trước khi tháo túi; deployed neo/drone giữ slot dù
hết pin, capture lock chặn recall. Bench dùng actor/session IDs, chưa account
authentication, persistence, mission cargo/capsule/capture integration.
Các rule kit/capsule/escrow v0.1 dưới đây vẫn là proposal cho mission.

**Bổ sung runtime 06/12/2026:** [Capture lab](../RESONANCE_CAPTURE_SYSTEM.md)
theo yêu cầu mới chạy solo/Colyseus 1–4 người, chưa là mission settlement.
Bảy bước: detect → scan → identify → stabilize → tune → năm challenge → seal.
Mỗi khóa xong cộng 20% coherence; invalid không gain, partial lock decay sau
grace, notebook/khóa xong giữ lại. Một primary/ghost/box reservation; seal
atomic duy nhất. Cancel/timeout/error budget/conditions/primary disconnect
release hộp, không spawn lại ghost và không reward; retry sau cooldown giữ
notebook, reset khóa và attempt để từ chối lệnh cũ. Helper leave giảm bonus,
không hạ difficulty đã chốt hoặc reset phiên. Reward luôn pending-extraction,
không đủ predicate mission Success/unlock. Pulse/locking recipe của proposal
v0.1 chưa triển khai; Ghost Lab gate cũ vẫn độc lập. Khi nối world, facts/custody
phải lấy từ authority, không dùng fixture stationary của lab cho mission.

**Ưu tiên:** P0; các nhánh authority/reconnect thuộc P1. **Trạng thái:** đề xuất v0.1.
Tham số lấy từ [balance](config/balance.default.json), tiền tố `cfg`;
content từ [catalog](config/content.catalog.json), tiền tố `content`.

## Invariants

**Cập nhật địa điểm 03/12/2026:** theo yêu cầu trực tiếp, kit đầu tiên là
**Ga tàu số 0**, thay Bến Sương trong proposal cũ. Runtime map contract xem
[Map System](../MAP_SYSTEM.md): cùng seed + algorithm/kit version tái tạo cùng
output; chỉ trả candidate sau validate rooms/doors, connectivity, cargo route
hình học, navigation và spawn safety. Retry/fallback đều bounded và validated;
fallback lỗi chặn tạo session. Seed debug không cấp quyền authority/rewards.
Loot/ghost/events hiện là placement fixtures, chưa đáp ứng mission quota/evidence.

- Một session có một `missionInstanceId`, seed, `contentVersion`, `balanceVersion`
  và roster đã chốt khi Deploy. Cấu hình không đổi giữa trận.
- Solo có một người; co-op tối đa `cfg.session.maxPlayers`. Không có luật mục
  tiêu bắt buộc cần nhiều người. Nghề nghiệp không phải chìa khóa cứng.
- Đơn vị: mét, giây simulation, kg quy ước, credits nguyên; tỉ lệ được ghi rõ.
- Mỗi world item có một instance ID và đúng một custody state. Chuyển custody
  là atomic. Không có item vừa nằm trong tay vừa nằm trong cargo escrow.
- Chỉ hành động hợp lệ của người đang `Active` được tạo tiến độ tương tác;
  `Downed` chỉ crawl, ping và dùng self-revive theo điều kiện.
- Quota, độ khó và party profile được snapshot theo roster lúc Deploy.
  Disconnect, gục hoặc rút lui không giảm quota. Không có late join mới sau Deploy.
- Không tự sinh lại cổ vật/linh thể chỉ vì rời rồi vào lại phòng. Recovery chỉ
  dịch chuyển cùng instance, không sinh bản sao hoặc reset integrity.
- Nội dung bắt buộc có đường đi, evidence và thiết bị baseline miễn phí.
- Không có friendly-fire, body-block cố ý, PvP, mua sức mạnh bằng tiền thật,
  âm thanh microphone bắt buộc hoặc mất tài sản bền vững khi thất bại.
- Kết quả trận được đóng băng đúng một lần; settlement chỉ ghi đúng một lần
  cho mỗi cặp `(missionInstanceId, playerId)`.

## State machine nhiệm vụ

Theo yêu cầu mới, runtime dùng
`Created → Preparing → Loading → Exploring → Extraction → Completed/Failed → Settlement`.
`Extraction → Exploring` khi cancel hoặc operator mất điều kiện. Manifest freeze
quyết định Completed/Failed; Settlement chỉ xử lý cùng kết quả đã đóng băng.
Loading chưa chạy deadline; pre-load timeout hữu hạn. Xem [runtime](../MISSION_SYSTEM.md).

Đối chiếu các thuật ngữ proposal cũ dưới đây: Lobby≈Created,
Preparation≈Preparing, Deploying≈Loading, Active≈Exploring, Boarding≈Extraction,
Resolving≈Completed/Failed, Debrief≈Settlement. Chúng không phải tên enum runtime.

| Trạng thái | Điều kiện vào/ra và thao tác hợp lệ |
| --- | --- |
| Lobby | Chọn solo hoặc phòng; chưa có timer nhiệm vụ. |
| Preparation | Chọn nghề, kit, độ khó, xem quota; ready của mọi người đang kết nối. Đổi cấu hình xóa ready. |
| Deploying | Chốt roster/config; sinh và validate map. Timer chưa chạy. Lỗi generation/load chuyển SystemAbort. |
| Active | Bắt đầu timer khi mọi người đã load hoặc hủy deploy nếu có lỗi không phục hồi được. Khám phá/capture/cargo. |
| Boarding | Một Active ở bảng rút lui xác nhận launch; timer nhiệm vụ vẫn chạy, countdown có thể bị hủy. |
| Resolving | Commit một manifest và outcome; mọi command gameplay tiếp theo bị từ chối. |
| Debrief | Hiển thị cá nhân/đội, settlement status và lý do; retry DB không chơi lại simulation. |

`Boarding → Active` nếu launch bị hủy, không còn người Active trong zone hoặc
operator disconnect trước khi kết thúc. Countdown không tự đặt lại mission timer.
Active/Boarding có thể đi thẳng Resolving vì deadline, wipe, kết thúc chu kỳ dị biến hoặc abort.

## Trạng thái người chơi

`Active → Downed → Active | Lost`; `Active | Downed → Extracted` khi manifest
rút lui được commit; Active ngoài vùng khi tàu rời trở thành `LeftBehind`.

- HP xuống đáy là Downed, không chết ngay. Thời gian bleedout dùng
  `cfg.player.downedBleedoutSec`, tiếp tục chạy trong co-op khi mở menu/disconnect.
- Mỗi người có `cfg.player.reviveTokensPerMission`, được tiêu thụ **ở người nhận**
  khi revive hoàn tất, dù tự cứu hay được hỗ trợ. Không hoàn tiền sau revive.
- Self/assisted revive dùng các duration tương ứng; cùng người nhận chỉ có một
  channel được giữ lock. Bị hit hoặc mất điều kiện channel thì reset tiến độ,
  chưa tiêu token. Bleedout về hạn trước khi channel hoàn tất thì Lost.
- Người Downed hết token vẫn có thể được kéo/crawl vào extraction; không thể
  hồi sinh tại chỗ. Người Lost chỉ theo dõi, không phát hiện evidence mới.
- Wipe khi không còn Active và không có Downed còn token, còn thời gian đủ
  hoàn tất self-revive. Không chờ reconnect để trì hoãn một wipe đã chắc chắn.
- Solo dùng cùng luật token; không có chế độ bất tử hoặc mất inventory dài hạn.

## Kết quả trận và cá nhân

Đặt `V` là tổng giá trị integrity-adjusted của cổ vật đã escrow; `Q` là
`ceil(cfg.missions.baseArtifactQuotaCredits × party.quotaMultiplier)`.
Đặt `C` là số seal hợp lệ đã escrow và `R` là required capture count của mission.

| Outcome | Predicate tại thời điểm commit | Hệ quả |
| --- | --- | --- |
| Success | Launch hoàn tất đúng hạn; số Active boarded ≥ `cfg.extraction.minimumActiveBoarded`; `V ≥ Q` và `C ≥ R` | Credits loot + contract + optional hợp lệ; research; story flags. |
| Withdrawn | Launch hợp lệ, có Active boarded, thiếu một hay nhiều primary predicates | Credits loot thực có, research thực có; không contract/optional bonus, không story success. |
| Lost | Không launch thành công trước deadline, wipe hoặc dị biến đạt 100 | Không credits/capture reward; chỉ evidence research đã xác nhận có cap. |
| Abandoned | Người chơi chọn rời; hoặc room hết thời gian chờ khi không còn kết nối | Không credits; evidence đã xác nhận có cap; baseline được cấp lại lần sau. |
| SystemAbort | Generation/load/server infrastructure thất bại có bằng chứng | Không phạt; hoàn lại consumable đã commit khi Deploy; không tạo loot, research hay story progress. |

Outcome đội và kết quả cá nhân tách biệt: đội Success không biến người
LeftBehind/Lost/Abandoned thành Extracted. Chỉ người Extracted nhận credits,
capture unlock và story success; người khác áp dụng evidence cap của failure.
Downed trong zone được rescue nếu còn đủ Active để launch; được coi là Extracted.

## Thứ tự giải quyết trong một simulation tick

1. Nhận command theo sequence; loại lệnh hết hạn, lặp, từ session cũ.
2. Di chuyển/physics, cập nhật zone, LOS và custody rơi vật.
3. Cập nhật hazard/AI; áp damage, Downed, bleedout, cancel channel không hợp lệ.
4. Tick anomaly/director sau hazard; nếu meter đạt 100 thì chốt Lost và bỏ
   mọi completion/launch còn lại trong tick. Nếu chưa terminal, hoàn tất revive
   còn hợp lệ; sau đó evidence, capture, deposit và launch. Source phát sinh
   từ completion cũng phải kiểm tra terminal trước mọi commit launch.
   Trong cùng pha, giải quyết custody lock bằng server sequence rồi actor ID.
5. Nếu countdown launch đã đủ, commit manifest **sau** damage/cargo của tick.
   Chỉ commit khi `simulationTime ≤ deadline` và vẫn có Active boarded.
6. Nếu chưa commit: tại `simulationTime ≥ deadline` chốt Lost; rồi xét wipe.
7. Sinh event trình diễn và snapshot. Không xử lý lần hai khi đã Resolving.

Deadline được clamp thành một tick boundary thống nhất. Ví dụ hoàn tất launch
đúng deadline được chấp nhận, còn capture sau deadline không cứu được trận.
Nếu hit làm operator Downed cùng tick launch hoàn tất và không còn Active trong
zone, launch không hợp lệ. Capture/deposit cùng tick có thể được tính nếu channel
đã hoàn tất đúng thứ tự và không cần một tương tác mới ngoài thời gian cho phép.

## Pause, thoát và lỗi

- P0 solo: menu pause dừng toàn bộ simulation, timer và audio loop gameplay.
  Không chạy simulation khi tab bị ẩn. Không có offline farming.
- P1 co-op: menu/tab ẩn không pause server; có cảnh báo và release held input.
- Không có mid-mission save/resume trong P0/P1. Reload solo là Abandoned;
  lưu tiến trình chỉ ở debrief/căn cứ, không có rewards cho trận chưa settlement.
- P1 server lỗi: trận chưa settlement chuyển SystemAbort theo journal, không
  suy diễn thắng từ snapshot client. Trận đã settlement chỉ phát lại kết quả.
- Config/content không hợp lệ: chặn Deploy, báo lỗi hữu ích; không tự bỏ qua
  objective hoặc giảm quota trong một trận đang chạy.

## Acceptance criteria

- **DC-01:** cùng mission ID không thể có hai outcome cuối; gửi launch/deposit/
  settle lặp không nhân đôi instance hoặc rewards.
- **DC-02:** chạy roster cùng config rồi disconnect một người: quota và capture
  không đổi; người reconnect khôi phục đúng entity/custody, không thêm token.
- **DC-03:** kiểm tra ma trận deadline trước/đúng/sau tick boundary và hit/revive/
  deposit đồng tick; kết quả tuân đúng thứ tự trên.
- **DC-04:** solo có thể hoàn thành mọi primary bằng baseline kit, không cần
  nghề khác hoặc nâng cấp. Một lần gục có cơ hội tự cứu nếu còn đủ thời gian.
- **DC-05:** SystemAbort không trừ bền vững, không cấp rewards; failure thông
  thường không làm mất nâng cấp hoặc gây số dư âm.


## Bổ sung hiện trạng M0 — 01/12/2026

Sandbox kỹ thuật M0 hiện thực theo [engine contract](../ENGINE_FOUNDATION.md),
không dùng state machine nhiệm vụ, custody cargo hoặc settlement. Mẫu kiểm định
nhặt tức thời và cờ hoàn tất chỉ là kiểm tra tương tác; không cấp reward/progress.
Luật P0/P1 ở trên giữ trạng thái đề xuất, chưa được sandbox nghiệm thu.

## Contract motor M0 mở rộng

[Player Controller](../PLAYER_CONTROLLER.md) là contract của movement kỹ thuật,
tách biệt Active/Downed/Lost ở trên. State ưu tiên Incapacitated, airborne,
Interacting, Capturing, Carrying rồi stance/locomotion. Activity nhận từ gameplay,
không từ raw input. Cúi kiểm tra headroom; jump chỉ từ grounded; sprint/crouch
loại trừ; stamina theo simulation time, pause không hồi/drain. Tuning runtime
`prototype.json.controller` đồng bộ [baseline motor](config/player-controller.default.json)
và [schema](config/player-controller.schema.json). Nhảy và camera thứ ba là tùy
chọn theo yêu cầu mới, không tạo yêu cầu platforming cho primary objectives.

Rà soát 22/12/2026: activity bổ sung Hiding/Captured và interaction channel.
Captured ưu tiên Hiding rồi Incapacitated và các state cũ; hai state mới chặn
di chuyển ngang, jump/sprint và beginInteraction, vẫn chịu gravity. Hiding tự
cúi; gameplay quản lý lệnh ra chỗ nấp. Lite ánh xạ hidden → Hiding, channel
pickup/extraction → Interacting và kết quả Dead → Captured. Các lab cũ giữ
Capturing/Incapacitated; không tạo death/capture mechanic hoặc authority mới.
Camera giới hạn ngang theo AABB geometry tĩnh, trừ cameraRadius, trước sphere
sweep; collider vẫn bảo vệ tường/góc ở trong footprint. Prompt/notice đổi phát
snapshot ngay, HUD liên tục giữ cadence cấu hình. Joystick reset cả owner/núm
khi blur/tab ẩn/resize/disable/unmount; keyboard repeat sau reset không tái kích
hoạt input. Timestep và toàn bộ số tuning trong JSON/schema motor/Lite giữ nguyên.

## Contract tương tác/cargo M0 — 02/12/2026

[Interaction System](../INTERACTION_SYSTEM.md) là nguồn contract runtime hiện tại.
Vật có một instance/body, ownership atomic; một actor một slot, mass pair chia
đủ 50/50, hai người mới nâng. Disconnect/drop mất một grip giải phóng cả cặp.
Đặt tính pose bằng query authority, không nhận pose UI. Recovery cùng ID/độ bền
về socket gốc, không hoàn thành đích hoặc sửa durability. Heavy movement drain
0.2 stamina/kg/s, chỉ khi đang đi có tải. Damage là max normal impact mỗi
vật/tick, cooldown 0.4 s. Đây là bổ sung kỹ thuật, không đổi state machine
mission, settlement hay xác nhận network authority đã tồn tại.

## Artifact runtime contract — 04/12/2026

[Artifact System](../ARTIFACT_SYSTEM.md) bổ sung catalog 30 mẫu, simulation 9
behavior và Codex knowledge tách recovered loot. ID instance/cooldown gắn mission,
không reset bằng đổi owner; behavior không tác động escrow/extracted/lost.
Ảnh giả không là evidence/entity/cargo. Teleport phải qua sweep/clearance/support,
không qua khóa hoặc vào extraction. Chỉ manifest đã commit mới tăng recovered
Codex; pickup/deposit/đứng trong zone không đủ. Withdraw/deposit đổi ledger
hủy countdown; damage/wipe trước commit; deadline boundary và idempotency như
contract ở trên. Lab kiểm artifact quota, chưa xác nhận capture/story/credits
hay triển khai mission Success/P1 authority. Tuning runtime và mirror schema
ở `config/artifacts.*`; runtime JSON là nguồn duy nhất cho artifact.

## Ghost AI runtime contract — 05/12/2026

Yêu cầu mới chọn sáu loài đầu và 11 state theo [Ghost AI System](../GHOST_AI_SYSTEM.md),
thay cho danh sách/state AI proposal v0.1 trong **runtime solo lab**. FSM dùng
Utility AI, perception chỉ nhớ facts đã cảm nhận; LOS/protection chặn hit, authored
safe spawn có cảnh báo, không teleport để chữa path. Windup revalidate range/LOS
và chốt target; một event một hit. Effects/decoy không tạo true evidence hoặc
cargo, không thay đổi topology chặn extraction.

Capture gate dùng ≥2 evidence type của loài thật, hypothesis/recipe/frequency
đúng, Active/free hands/battery/capsule và anchor/range/LOS cùng condition riêng.
Channel tăng coherence chỉ khi valid; Weakened 40, Capturable 80, seal 100 atomic,
fail giữ world custody, Captured terminal. Không gain trong invalid grace; mất
valid kéo dài release reservation/decay. Lab chưa hiện thực locking/pulse/helpers
của full Resonance proposal, không cấp rewards hoặc giả co-op authority.
Tuning nguồn `content/src/ghosts.default.json`, mirror/schema `config/ghosts.*`.

## Anomaly runtime — 07/12/2026

[Anomaly contract](../ANOMALY_SYSTEM.md) quy định meter 0–100 và bands đúng
25/50/75/100; 100 kết thúc chu kỳ một lần, ưu tiên terminal trước launch/reward
trong cùng tick. Thay proposal saturation/quiet/hysteresis trước đây. Event
không được cắt đường mục tiêu/extraction, kẹp actor/cargo, sửa evidence thật,
hủy artifact hoặc respawn ghost captured. Telegraph + commit revalidation,
budget/cooldown/concurrency và seeded RNG bắt buộc, kể cả cấp cao nhất.
Pickup/wake/capture/neo chỉ ghi source sau authoritative commit và một lần
mỗi instance/socket. Negative relief không nhân độ khó. Baseline/schema
`config/anomaly.*` đồng bộ từ runtime, bao gồm `balance.anomaly`.
Graph lab và meter integration hiện có chưa chứng nhận full mission/co-op 3D.

## Network synchronization runtime — 11/12/2026

Trong phạm vi buồng multiplayer, [contract mạng](../MULTIPLAYER_SYSTEM.md) và
`config/multiplayer.*` sở hữu movement/rates/sequence/epoch/interest/recovery.
Pickup/revive/station kiểm reach 2.5 m, cửa versioned kiểm occupancy, board travel
kiểm link/cửa và chốt pose epoch; client chỉ khai intent. GhostSystem và Anomaly
ở server; CaptureSession/MissionSystem chốt capture/cargo/extraction/rewards.
Anomaly 0–100 chuyển /100 vào capture 0–1, terminal trước reward. Remote visuals
interpolate, client prediction không thay quyền authority. Kit/cargo inventory
trong room độc lập với workbench/persistent economy. Chamber geometry/motor không
thay contract Ga tàu số 0/Rapier/solo motor và chưa là full 3D mission gate.

## Expansion content contract — 12/12/2026

[Content packs](../CONTENT_PACKS.md) là catalog versioned opt in, không ghi đè
`*.default.json` đang chạy. `runtimeId` liên kết danh tính; không chứng nhận
hành vi hoặc readiness giống runtime cũ. Pack sau chỉ tham chiếu dependency
closure đã load; lỗi schema/ID/ref/asset/config chặn toàn catalog.
Facts phải do authority lấy từ world/equipment/notebook; thiếu fact không mở
capture hoặc extraction riêng. Required objectives luôn một người thực hiện
được; mỗi map có extraction fallback vô điều kiện. Event phải báo trước,
có cooldown, số cơ hội hữu hạn và lease TTL; dispose hủy warning/lease.
Decoy/echo/waypoint không cấp evidence, reward, custody hoặc sửa collision.
100 cổ vật/20 thiết bị/50 trang trí là tổng định nghĩa bao gồm identity cũ;
không đếm thêm pin dự phòng hoặc tutorial vào mục tiêu sản phẩm.

## Story/mode invariants — 13/12/2026

- Chapter progression chỉ từ settled Story Success + cá nhân Extracted + primary
  Committed + đủ prefix mission; không queue success vượt prerequisite.
- Dialogue skip/read/replay không phải objective, không unlock/reward chương.
- Mode snapshot không đổi giữa run; custom không chuyển thành rewarded mode.
- Economy, character và base đều kiểm reward policy. Custom/Training/Relaxed
  không cấp bất kỳ progression hoặc salvage bền vững nào.
- Endless cần ổn định trong đợt và sống qua hết đợt; idle không có wave reward.
  Tiền wave chỉ trả khi Success/Extracted, cap theo contract runtime.
- Story save solo không trở thành input progression authoritative cho server.


## Session lifecycle — 20/12/2026

Trong Web Lite và sandbox/tutorial dùng `SceneManager`, áp dụng
[contract lifecycle runtime](../SESSION_LIFECYCLE.md): một session đang tải hoặc
đang sống; transition hợp lệ; pause solo giữ clock/phase; replay hủy owner cũ rồi
khởi tạo toàn bộ world mới. Session không chứa hoặc reset persistent player
profile. `LiteRun` vẫn là authority cho mission/custody/result; state machine chỉ
điều phối lifecycle, không cấp reward hoặc thay luật extraction. Không đổi tuning,
JSON schema hay balance. Các lab/controller khác và `LobbyConnection` giữ lifecycle
riêng; mất mạng không tự pause authoritative server.
