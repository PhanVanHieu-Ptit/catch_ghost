# DA HANH – NIGHTSHIFT ANOMALY

**Ưu tiên 27/12/2026 — mini-game 2D:** [Contract hiện hành](MINI_GAME_2D.md) thay presentation và vòng chơi mặc định bằng ca solo 180 giây. Không xem đây là triển khai đủ bốn nhân vật/sáu chương hoặc nghiệm thu P1. Các hệ thống 3D bên dưới giữ phạm vi lịch sử và route riêng.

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


**Runtime 06/12/2026:** [Resonance Capture](RESONANCE_CAPTURE_SYSTEM.md) có bảy
bước, năm mini-game và solo/Colyseus lab 1–4 người theo yêu cầu mới. Luật khóa
20%/partial lock decay và tuning riêng thay proposal capture trong buồng thử;
chưa nối mission AI/map/extraction/settlement, chưa full P0/P1.

**Runtime cập nhật 05/12/2026:** yêu cầu mới dùng sáu loài và FSM 11 state
theo [Ghost AI System](GHOST_AI_SYSTEM.md). Tên/state/tuning AI proposal v0.1
bên dưới không là catalog runtime. Lab chỉ có AI/capture gate, chưa full P0/P1.

## Game Design Document — Dạ Hành – Hồ sơ dị giới

**Phiên bản:** 0.1.0. **Ngày:** 29/11/2026, Asia/Ho_Chi_Minh.
**Trạng thái:** thiết kế đề xuất để triển khai/playtest; chưa có mã gameplay.
**Nguồn yêu cầu:** [Master brief](PRODUCT_BRIEF.md), [quy ước dự án](../AGENTS.md).

Các tên, địa điểm, nhân vật và luật chi tiết mới trong GDD là đề xuất nguyên
bản v0.1; chưa coi là canon được người dùng phê duyệt. Mọi số tuning trong
[balance JSON](design/config/balance.default.json) và [content catalog](design/config/content.catalog.json)
là baseline giả thuyết, chưa phải kết quả cân bằng thực nghiệm.

## Cách dùng và phạm vi ưu tiên

- **P0:** bắt buộc để nghiệm thu vertical slice solo có vòng chơi khép kín.
- **P1:** bắt buộc cho MVP co-op có tiến trình, căn cứ và chăm sóc linh thể.
- **P2:** mở rộng sau MVP; không dùng để che thiếu sót P0/P1.
- Thứ tự phát triển: P0 solo trước, rồi P1 authoritative co-op. Không quảng bá
  P0 là bản multiplayer hoặc là sản phẩm hoàn chỉnh theo Master Prompt.
- Luật liên hệ xuyên hệ thống theo [design contract](design/design-contract.md).
  Chỉ số theo JSON; thuật toán và edge cases theo từng tài liệu chuyên sâu.

| Mục | Đặc tả liên quan |
| --- | --- |
| Luật chung và win/lose | [Design contract](design/design-contract.md) |
| Thế giới và truyện | [World & narrative](design/world-and-narrative.md) |
| Nhân vật, nghề, kỹ năng | [Characters & skills](design/characters-and-skills.md) |
| Điều khiển | [Controls & interaction](design/controls-and-interaction.md) |
| Vật lý và cổ vật | [Physics & artifacts](design/physics-and-artifacts.md) |
| Linh thể | [Ghost AI](design/ghost-ai.md) |
| Thu phục | [Resonance capture](design/resonance-capture.md) |
| Dị biến | [Anomaly](design/anomaly-system.md) |
| Bản đồ | [Procedural maps](design/procedural-map-generation.md) |
| Rút lui | [Extraction](design/extraction-system.md) |
| Hành trang | [Inventory & equipment](design/inventory-and-equipment.md) |
| Nhiệm vụ | [Quests & missions](design/quests-and-missions.md) |
| Tiến trình | [Progression & economy](design/progression-and-economy.md) |
| Căn cứ | [Base & ghost care](design/base-building-and-ghost-care.md) |
| Co-op | [Multiplayer](design/multiplayer-gameplay.md) |
| Giao diện và tiếp cận | [UI/UX](design/ui-ux-accessibility-localization.md) |
| Hình ảnh/âm thanh | [Art & sound](design/art-and-sound-direction.md) |
| Tuning | [Balance & configuration](design/balance-and-configuration.md) |
| Sản xuất | [MVP & roadmap](design/mvp-and-roadmap.md) |
| Kiểm chứng | [Acceptance matrix](design/acceptance-matrix.md) |

## 1. Product vision, target audience và USP

**Fantasy:** bạn là nhân viên ca đêm của một trạm điều tra dị giới: cố làm
đúng quy trình trong khi cổ vật và không gian liên tục làm công việc trở nên
vô lý. Chiến thắng đến từ quan sát, phối hợp và biết khi nào nên rút lui.

**Thể loại:** 3D first-person co-op horror extraction trên web, solo hoặc
nhóm bạn 1–4 người. Không tập trung vào bắn súng hoặc phản xạ thi đấu.

**Đối tượng thiết kế:** người chơi từ khoảng 16 tuổi trở lên thích mystery,
co-op và các tình huống vật lý hài hước; người có phiên chơi ngắn và thiết bị
khác nhau. Đây là định hướng nội dung, không phải phân loại độ tuổi chính thức
hoặc kết luận nghiên cứu thị trường. Không thiết kế gore, tra tấn, jumpscare
toàn màn hình hoặc xúc phạm tín ngưỡng thực.

**Pillars:** đọc dấu hiệu trước khi hành động; đồ vật tạo câu chuyện; đồng đội
có ích nhưng solo khả thi; thất bại tạo tri thức; bản sắc Việt Nam hư cấu.

| USP | Quyết định gameplay | Dấu hiệu kiểm chứng |
| --- | --- | --- |
| Anomaly System | Hành động tạo áp lực, yên lặng/calibration giảm áp lực | Người chơi truy ngược được nguyên nhân qua event log/HUD. |
| Living Artifacts | Chuông phát tiếng khi chạy; hộp kéo ngược; khung tạm khuất hình | Mang vật tạo quyết định về tuyến đường và tốc độ. |
| Resonance Capture | Evidence → chọn nhịp → chỉnh tần số → giữ ổn định | Hiểu đúng giúp thu phục, không chỉ giữ nút vào mục tiêu. |
| Dynamic Environment | Ánh sáng trôi pha, cửa vọng, hành lang gấp trên topology an toàn | Môi trường gây bất ngờ nhưng không khóa primary. |
| Cooperative Interaction | Chia việc scan/neo/ổn định/mang đồ và cứu đồng đội | Co-op có lựa chọn vai trò; không cần class bắt buộc. |
| Research Progression | Khám phá mở hồ sơ, nghiên cứu và liên kết chăm sóc | Tiến trình đưa ra thông tin/lựa chọn, không bán lời giải bắt buộc. |

Không đặt monetization hoặc doanh thu làm điều kiện gameplay trong v0.1.
Không microtransaction, loot box, trade hoặc daily penalty trong MVP.

## 2. Core loop và secondary loops

**Core:** Lobby → Preparation → Exploration → Artifact Collection → Ghost
Encounter → Resonance Capture → Extraction → Rewards → Base Upgrade.

Các bước exploration/collect/encounter lặp xen kẽ, không là sequence cứng.
Người chơi có thể chọn rút lui trước khi đủ mục tiêu để bảo toàn loot đang có.

**Moment-to-moment:** nghe/nhìn dấu hiệu → đánh giá nguy cơ → scan hoặc tương
tác → di chuyển vật → kiểm tra áp lực, pin, đường thoát → quyết định tiếp tục.

**Secondary:**

- Kinh tế: thu hồi → credits → tiện ích/nâng cấp nhỏ → thử tuyến vận chuyển khác.
- Tri thức: evidence → hồ sơ loài → giả thuyết → capture → nghiên cứu chuyên sâu.
- Chăm sóc: liên kết loài → tạo comfort → phiên nghiên cứu hữu hạn → mở lore.
- Cốt truyện: nhiệm vụ thành công → hồ sơ ký ức → node truyện → nhiệm vụ tiếp.
- Đội nhóm: phân vai → ping/chia vật → cứu người → debrief và điều chỉnh kit.

**Nghiệm thu:** vòng P0 phải hoàn tất không qua debug menu, có kết quả riêng
cho Success, Withdrawn và Lost; retry tạo mission ID mới.

## 3. World building, timeline và cốt truyện

Năm 2042, **Đêm Lệch Pha** làm các địa điểm lưu giữ ký ức vật chất bị nối với
**Miền Vọng**. Linh thể không đồng nghĩa với người chết hoặc cái ác; chúng là
các nhịp ký ức đang tìm cách tự hoàn chỉnh. Trạm Điều Tra Số 13 có nhiệm vụ
đưa vật nguy hiểm ra khỏi cộng đồng và thu phục bằng ổn định cộng hưởng.

Địa bàn đề xuất là thị trấn hư cấu **Vân Triều**. Theo yêu cầu mới 03/12/2026,
**Ga tàu số 0** là map đầu tiên, thay **Nhà Chuyển Thư Bến Sương** của proposal cũ.
[Map blockout](MAP_SYSTEM.md) đã có generator/validator/viewer; nhiệm vụ và
nội dung truyện vẫn chưa triển khai. Bến Sương giữ vai trò địa điểm đề xuất về sau. Đề xuất P1:
**Khu Lưu Trữ Kênh Vắng**, nối hồ sơ hạ tầng và ký ức cư dân.

| Mốc truyện | Sự kiện đề xuất |
| --- | --- |
| 2036 | Các trạm hạ tầng ghi nhận đồng hồ lệch nhịp nhưng chưa có hiện hình. |
| 2039 | Hệ đo cộng hưởng dân dụng phát hiện vật lưu giữ âm vọng lặp. |
| 2041 | Một ca trực mất liên lạc ở Vân Triều, để lại sổ giao nhận không khớp thời gian. |
| 2042 — Đêm Lệch Pha | Không gian chồng pha xuất hiện; Trạm 13 được tái lập để điều tra. |
| 2042 — ca trực của người chơi | Thu hồi thư chưa gửi, nhận ra nhật ký trạm cũng đang thay đổi. |

Truyện phân thành hồ sơ có prerequisites và flags, không yêu cầu đọc lore để
thao tác thiết bị. P0 có mở đầu và một hồ sơ kết; P1 có chương truyện đầu tiên;
P2 có nhánh điều tra. Thua không xóa node đã mở hoặc chặn replay.

## 4. Nhân vật, nghề nghiệp và kỹ năng

Người chơi là điều tra viên tự đặt tên; ngoại hình không ảnh hưởng hitbox.
Mọi nghề đều có baseline kit, scan/carry/capture/revive/extract.

| Nghề | Phạm vi | Passive / active |
| --- | --- | --- |
| Điều tra viên | P0 | Scan nhanh hơn / đánh dấu đường dấu vết đã phát hiện. |
| Kỹ thuật viên | P1 | Emitter tiết kiệm pin / cấp một phần pin dự trữ. |
| Vận tải viên | P1 | Giảm penalty mang nặng / ghì ổn định cổ vật. |
| Hộ lý linh thể | P1 | Hỗ trợ revive nhanh hơn / làm dịu một pulse gián đoạn capture. |

Không chọn class giữa trận; trùng nghề hợp lệ. Active có cooldown bằng
simulation time, không gây sát thương linh thể và không thay evidence.
P0 nghề không khóa bằng grind. P1 mở các nghề cơ bản qua hướng dẫn miễn phí.

NPC gốc đề xuất: **Trưởng trạm Lâm An** giao nhiệm vụ; **kỹ sư Đỗ Nghi** giữ
thiết bị; **nghiên cứu viên Vũ Mộc** diễn giải hồ sơ và chăm sóc linh thể.

## 5. Điều khiển và tương tác

Góc nhìn thứ nhất, đi/chạy/cúi; jump và góc nhìn thứ ba là tùy chọn theo yêu cầu
controller mới. Không jump/platforming bắt buộc. Xem [controller M0](PLAYER_CONTROLLER.md). Chuột để nhìn,
WASD hoặc mũi tên di chuyển; thao tác có remap, hold/toggle; cảm ứng có joystick, kéo nhìn
và action button theo ngữ cảnh. Đèn đeo người hoạt động khi đang dùng hai tay.

Tương tác yêu cầu khoảng cách, line-of-sight, trạng thái actor và custody
lock hợp lệ. HUD nêu verb cùng lý do bị chặn. Không click xuyên tường hoặc
chỉ dựa vào icon đang hiện từ snapshot cũ. Hai lệnh nhặt cùng vật: chỉ một thắng.

## 6. Vật lý, thu thập và vận chuyển cổ vật

Rapier là physics layer; đồ vật carry dùng spring có giới hạn lực, không weld
vào camera. Khối lượng tính vào tải; vượt hard cap không nhặt, giữa soft/hard
cap giảm tốc và cấm sprint. Cổ vật hai tay khóa scanner/emitter cầm tay.

P0 có Chuông Lệch, Hộp Thư Ngược, Khung Mưa, mỗi loại có hành vi riêng trong
catalog. Integrity giảm do impact hợp lệ nhưng giá trị có sàn; không có hủy
vật bắt buộc ngẫu nhiên. P1 cho hai người cùng mang, chia tải và hạ an toàn khi
một người buông. Người chơi không ném vật gây damage/friendly-fire.

Recovery đưa vật ra khỏi bounds/geometry về điểm hợp lệ gần nhất đã ghi nhận,
giữ ID/integrity và tăng dị biến. Không teleport vật về extraction, không dùng
recovery để xuyên khóa. Kiểm chứng collider và đường đi với kích thước cargo.

## 7. Ghost AI và hành vi linh thể

AI dùng state machine: Dormant → Roam → Investigate → Manifest → Pursue →
Windup → Attack → Recover; thêm Contested trong cộng hưởng và Sealed khi capture.
Perception dựa trên LOS, âm thanh simulation và tương tác đồ vật, không đọc
vị trí xuyên tường. Target scoring có hysteresis để tránh đổi mục tiêu liên tục.

P0 có **Bóng Khâu Giờ** theo hành động lặp và **Người Gấp Lối** chú ý cổ vật
bị di chuyển. Mỗi trận chọn một loài; evidence có chữ ký phân biệt. AI phải
telegraph trước hit; không hit khi đang loading, revive grace hoặc trong
vùng spawn ban đầu chưa rời. Sau capture không spawn lại cùng ghost.

## 8. Resonance Capture System

Thu được evidence từ các kênh khác nhau → đối chiếu hồ sơ → chọn loài/nhịp →
đặt neo trên mặt phẳng hợp lệ → dẫn linh thể vào phạm vi → chỉnh frequency →
giữ coherence đến ngưỡng → seal vào capsule còn trống.

Một neo tự triển khai vòng cộng hưởng đủ cho solo; đồng đội tăng ổn định hoặc
làm nhiệm vụ khác. Không yêu cầu người chơi hát, dùng microphone hoặc bấm theo
nhịp chính xác. Tuning có slider, phím bước và touch tương đương.

Capture progress chỉ tăng khi recipe, evidence, phạm vi, LOS, pin và trạng thái
hợp lệ. Mất điều kiện làm decay/cancel theo grace; sai recipe liên tục tạo áp
lực có cooldown, không gây damage tức thời. Hoàn tất chuyển duy nhất ghost
instance vào duy nhất capsule đã reserve. Seal cũng là hàng phải đưa đi.

## 9. Anomaly System

Theo yêu cầu 07/12/2026, meter chung 0–100 có các cấp 0–24 Ổn định,
25–49 Nhiễu động, 50–74 Dị thường, 75–99 Hỗn loạn, 100 Kết thúc chu kỳ
không gian (terminal một lần). Time/pickup/wake/environment tăng; seal capture
và neo đã commit giảm. Không hysteresis làm lệch nhãn cấp; thay quy tắc cũ
meter max chỉ bão hòa. Cảnh báo Hỗn loạn nêu rõ mốc kết thúc.

[Runtime Anomaly System](ANOMALY_SYSTEM.md) có director seeded RNG, cooldown,
budget và concurrency; tám event gồm mất điện, cửa đóng, corridor shift,
nhiễu thiết bị, ánh sáng giả, cổ vật thức tỉnh, hành vi linh thể, mở khu bí mật.
Safety kiểm tra lại trước commit, giữ route/evidence/cargo và deferred restore.
Lab graph và meter trong Artifact/Ghost Lab đã có; chưa là mission 3D/co-op.

## 10. Procedural Map Generation

Sinh modular graph có critical path, vòng kết nối, spawn, extraction, ghost
zone, evidence sockets, supply và cargo sockets. Cùng seed + content/config
version phải tạo cùng layout; không hứa physics replay bit-identical.

P0 chỉ biến thể graph/phòng trong một bộ Ga tàu số 0; không hứa sinh mesh vô hạn.
Validator kiểm tra connectivity, clearances, minimum loot value ở worst-case
integrity, evidence đủ phân biệt, supply và mọi primary có thể hoàn thành solo.
Thất bại nhiều lần dùng map fallback đã duyệt; fallback cũng phải đạt cùng quota
và vật lý. Không đạt thì SystemAbort trước khi tiêu consumable/start timer.

## 11. Extraction System

Vùng neo rút lui có bảng điều khiển và thùng cargo. Deposit chuyển custody
sang escrow, chưa cấp rewards. Có thể lấy lại trước commit. Người Active tại
bảng giữ Launch; cảnh báo nếu thiếu primary hoặc có người ở ngoài; người dùng
xác nhận rút sớm. Countdown vẫn có nguy hiểm và vẫn bị mission deadline chi phối.

Khi commit, ít nhất một Active phải boarded; Downed trong zone được rescue;
người ngoài bị LeftBehind. Success cần quota cổ vật và capture mục tiêu,
Withdrawn là rút hợp lệ nhưng thiếu mục tiêu. Không có success chỉ bằng đứng
trong vùng, không auto-save loot từ cargo khi wipe. Cụ thể theo design contract.

## 12. Inventory và Equipment System

**Runtime 07/12/2026:** [Inventory System](INVENTORY_SYSTEM.md) có backpack,
equipment, quick slots, resource/stack/weight và transfer transaction thật
trong workbench solo/Colyseus. Tám thiết bị theo yêu cầu mới dùng runtime
catalog `config/inventory.*`. Đoạn dưới vẫn là proposal mission, chưa nối
workbench vào cargo/capture/extraction/account persistence.

Slots tách tool, consumable, anchor, capsule và carry. Body-mounted light
không cần một tay nhưng vẫn tốn slot/pin. Starter kit miễn phí đủ để hoàn
thành cả mission; pin scanner thụ động không hao, emitter và light dùng pin.
Supply có recharge theo thời gian, không vô hạn tức thì và không là vùng bất tử.

Thiết bị đổi ở preparation; chỉ vật/drop hợp lệ mới chuyển owner trong trận.
Pin, stack, weight và charge do simulation/server quyết định. Hết pin không
soft-lock: quay về supply hoặc đổi cell. Capsule đầy không thể capture thêm;
không xóa linh thể cũ để lấy slot. Consumable tùy chọn không phải chìa khóa primary.

## 13. Quest và Mission System

P0 gồm hướng dẫn không farm reward và contract recovery-and-capture. Primary
predicates đọc ledger thực, không nhận client báo đã hoàn thành. Optional có
giới hạn và không làm đổi Success. P1 thêm contract địa điểm kế tiếp và story
quests; P2 mở template điều tra/vận chuyển, vẫn dùng objective definitions
thay logic hardcode theo map.

Evidence là shared notebook trong trận; progress truyện/care là cá nhân khi
settle. Party có tiến trình khác nhau vẫn chơi mission đã được chủ phòng mở,
không nhảy bỏ prerequisites cốt truyện của khách.

## 14. Progression và Economy System

Credits mua tiện ích/nâng cấp; research mở hiểu biết và rank, không mua bằng
credits. Extracted nhận loot thực có; contract/optional chỉ khi Success. Lost
chỉ nhận research evidence có cap; không capture unlock từ ghost còn ở map.

Rewards cá nhân dùng cùng tổng manifest, không chia loot gây tranh chấp.
Đây là grant theo hợp đồng cho từng thành viên, không nhân bản world item.
Không trade hoặc chuyển credits. Khó khăn tài chính không khóa baseline kit.

Nâng cấp có cap nhỏ, không bán capture tự động hoặc immunity. Giai đoạn P0
save local có version và reset rõ ràng; P1 PostgreSQL authoritative, không
import số dư local như dữ liệu đáng tin. Settlement có transaction/idempotency.

## 15. Base Building và Ghost Care

P0 có trạm menu/debrief và một nâng cấp đơn giản. P1 có các module đặt vào
socket: Research Desk, Habitat, Workbench; chưa free-form construction.
Build hoàn tất tức thì ngoài trận, không time gate hoặc mất vật khi tháo.

Linh thể đã rút lui được Trạm 13 lưu trú; mỗi người nhận **liên kết loài** để
chăm sóc và nghiên cứu, không tạo bản sao vật thể để bán. Comfort là quan hệ
cá nhân, giảm theo chuyến đi thay vì đồng hồ offline; chăm sóc miễn phí,
không có chết đói, mất loài hay phạt không đăng nhập. Collection đầy cho chọn
loài đang active; loài đã mở vẫn trong archive, không hủy capture reward.

## 16. Multiplayer gameplay

P1 authoritative Node.js/Colyseus/WebSocket, 1–4 người. Host là quyền quản lý
lobby, không là server simulation; host rời thì chuyển quyền cho người kế tiếp.
Không client nào quyết định HP, custody, capture, quota hoặc rewards.

Phối hợp: người scan, người thu hút chú ý, người chỉnh cộng hưởng, người mang
đồ; nghề không ép team composition. Đồng đội không va chạm cơ thể với nhau.
Ping và text đủ dùng; voice tùy chọn P2, không có gameplay nghe microphone.

Disconnect giữ entity trong grace, release input và hạ vật an toàn; entity
có thể bị nguy hiểm sau grace bảo vệ ngắn. Reconnect không reset HP, pin,
token hoặc timer. Room hết kết nối được giữ đến grace hữu hạn, rồi Abandoned.

## 17. UI/UX, accessibility và localization

Luồng màn hình: entry/settings → trạm/lobby → briefing/loadout → HUD/notebook
→ extraction confirmation → debrief → research/care/upgrades.
HUD ưu tiên HP/downed, carry/tool/pin, anomaly, primary checklist và deadline.

Mọi tín hiệu gameplay có ít nhất hai cách biểu đạt: âm thanh + caption/icon,
màu + hình/chữ. Settings có subtitles mặc định, giảm chuyển động, tắt flash,
tắt camera shake, sensitivity/FOV, UI scale, remap và hold/toggle. Cấm phụ thuộc
âm thanh stereo hoặc phân biệt màu để giải capture.

vi/en có cùng content IDs, plural/interpolation; đổi ngôn ngữ không reload
mission. Hồ sơ dài cuộn được; touch không dùng hover/right-click bắt buộc.
Loading/WebGL/context-loss/network lỗi có hướng xử lý rõ, không fake progress.

## 18. Art direction và sound direction

**Visual thesis:** hạ tầng Việt Nam hư cấu năm 2042, biển sơn men và bảng chữ
thực dụng, mái tôn, cửa chớp, kênh nước; công nghệ sửa chữa dùng lại với vòng
cộng hưởng sáng dịu. Silhouette rõ, chi tiết tập trung vào vật tương tác.
Không đồng nhất yếu tố tín ngưỡng thực với quái vật.

Palette đêm xanh mực, tín hiệu đồng ấm, cộng hưởng xanh ngọc; nguy hiểm luôn
kèm shape/pattern. Linh thể cấu thành từ nếp giấy, đường chỉ thời gian và
phản chiếu thiếu nhịp; không dùng thiết kế nhân vật nhận diện của IP khác.

Âm thanh có ambience kiến trúc, Foley carry, chữ ký nhịp của từng loài và
motif Trạm 13; nhạc giảm khi cần nghe evidence. Hài đến từ đồ vật và lời nhận
xét nghề nghiệp, không từ chế nhạo nạn nhân hoặc mất kiểm soát âm lượng.
Tài sản gốc/ngoài phải có provenance trước khi nhập; không cần asset ở bước GDD.

## 19. Game balancing

Nguồn tuning duy nhất là JSON. Các công thức tải, artifact value, quota,
coherence, anomaly và reward được mô tả trong đặc tả; không dùng số nằm trong
React components. Session snapshot config version, thay đổi chỉ áp trận mới.

Tuning nhằm: solo hoàn thành được; biết quan sát an toàn hơn brute force;
co-op thuận tiện hơn nhưng không xóa nguy hiểm; economy không phá sản và
không bắt grind mới được chơi primary. Guided là lựa chọn dễ tiếp cận, không
giảm reward để phạt accessibility. Unstable có tăng rewards minh bạch.

Playtest theo seed/roster/difficulty/config; ghi thời gian tìm evidence,
capture interruptions, tỷ lệ Withdrawn/Lost, lý do gục, pin khi quay về,
credits/mission, upgrade pacing và stuck recovery. Không coi mục tiêu tuning
là kết quả đo. Balance checklist và thử nghiệm A/B theo tài liệu configuration.

## 20. MVP scope và development roadmap

| Mốc | Ưu tiên/phạm vi | Gate nghiệm thu |
| --- | --- | --- |
| D0 — Design | GDD, đặc tả, config và acceptance | Tài liệu nhất quán; link/data hợp lệ; chưa code gameplay. |
| M0 — Foundation | P0 stack và module boundaries | Lint/typecheck/test/build thật; cảnh/physics/input hoạt động. |
| M1 — Solo slice | P0 một location modular, hai loài lựa chọn, ba loại cổ vật, một contract và tutorial | Full loop, success/withdraw/lost, i18n/touch/settings; không debug shortcut. |
| M2 — Co-op | P1 authoritative 1–4, reconnect, shared custody | Chơi đa client; chống duplicate/invalid command; target budgets đo thực tế. |
| M3 — Persistent MVP | P1 economy, research, nghề, base/care, chương truyện và nội dung location kế tiếp | Save/retry/migration đúng; hỗ trợ thiết bị được QA; asset manifest đầy đủ. |
| M4 — Release candidate | Hoàn thiện P0/P1, Docker/Nginx, service operations | Acceptance/regression, recovery, backup và launch checklist pass. |
| M5 — Expansion | P2 nhiều biome, story branches, decor, voice tùy chọn | Không làm hỏng invariant hoặc trì hoãn blocker MVP. |

P0 chưa gồm co-op, PostgreSQL/Redis, construction tự do hay voice. MVP sản
phẩm chỉ được công bố sau các gate P1 và release candidate; tất cả hiện chưa
được triển khai. Thời gian/nhân lực và danh sách thiết bị thương mại được
chốt sau benchmark, không suy đoán trong GDD.

## Win/lose, edge cases và acceptance tổng

- **Thắng đầy đủ:** launch hợp lệ đúng hạn, có người Active onboard, cargo
  đạt quota và đủ seal mục tiêu; chỉ manifest đã commit được tính.
- **Rút lui:** launch hợp lệ nhưng thiếu primary, giữ rewards thực đã đưa ra;
  không contract bonus hoặc story success.
- **Thua:** wipe không thể cứu, deadline hoặc chu kỳ dị biến đạt 100; không tự tính cargo escrow là an toàn.
- **Hủy kỹ thuật:** SystemAbort có journal, hoàn consumable đã commit, không
  tạo rewards. Quit/disconnect thông thường không được giả thành lỗi kỹ thuật.
- **Edge cases bắt buộc:** cùng vật hai người nhặt, heavy carry mất người,
  vật ngoài bounds, hết pin, capsule đầy, thiếu evidence, AI không tới được,
  seed không giải được, capture hit cùng tick, deadline launch cùng tick,
  cả đội gục, leader rời, toàn đội disconnect, DB retry và care collection đầy.

Tiêu chí theo ID có trong từng đặc tả và [acceptance matrix](design/acceptance-matrix.md).
Không đánh dấu test pass ở giai đoạn thiết kế; matrix là kế hoạch kiểm chứng.

## Cập nhật runtime Artifact System — 04/12/2026

Theo yêu cầu mới, [Artifact System](ARTIFACT_SYSTEM.md) mở catalog từ sáu mẫu
proposal thành 30 mẫu với 6 rarity và 9 behavior, có lab solo và Codex. Công
thức integrity value có `valueFloor` cùng multiplier rarity cấu hình độc lập.
Catalog JSON mới là nguồn runtime; catalog proposal cũ không điều khiển hệ này.
Artifact-only extraction đã có escrow/channel/countdown/deadline/manifest, chưa
là capture/mission Success/economy hoàn chỉnh. Không suy diễn M1/P1 hoàn thành.
