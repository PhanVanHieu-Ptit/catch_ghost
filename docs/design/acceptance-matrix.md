# Acceptance matrix và kế hoạch kiểm chứng

## Xác minh và chạy thoát 2D — 28/12/2026

[Contract](../MINI_GAME_2D_PRESSURE.md) thay điều kiện cargo-only tại MINI2D-05 bên dưới.

| ID | Điều kiện đạt | Kiểm chứng |
| --- | --- | --- |
| PRESSURE-01 | Sáu điểm tới được, có đường về trong hạn; config VI/EN hợp lệ | mini2d-pressure + story tests, drift gate |
| PRESSURE-02 | Thiếu cargo/evidence không mở dây; đi/trúng đòn ngắt channel; không thả giữa channel | core pressure tests |
| PRESSURE-03 | Alarm có cảnh báo; clock không reset do tương tác; deadline ưu tiên trước exit | core pressure tests |
| PRESSURE-04 | Rút túi đầy khi chưa xác minh cần xác nhận, giữ đồ nhưng không mở hồ sơ | core pressure/story tests |
| PRESSURE-05 | Chơi thật tới link/escape/success ở hồ sơ đầu và cuối; replay sạch, mobile/VI/EN/pause | Playwright mini2d suite |
| PRESSURE-06 | Căng thẳng nhưng công bằng, đủ khác biệt để chơi lại | Chờ playtest người thật; chưa nghiệm thu |

## Truyện 2D — Ga tàu số 0

Contract: [Truyện 2D](../MINI_GAME_2D_STORY.md), bằng chứng [báo cáo](../testing/2026-12-27/mini2d-story.md).

| ID | Điều kiện đạt | Kiểm chứng |
| --- | --- | --- |
| STORY2D-01 | 6 hồ sơ, 18 clue/radio, 12 lựa chọn, 3 kết cục VI/EN; schema/ref hợp lệ | Content/core story tests; drift gate |
| STORY2D-02 | Nhặt thật mở clue, thả/nhặt lại không lặp; time/alert/hide radio một lần | MiniStoryRun tests; E2E pickup/journal |
| STORY2D-03 | Loss/early/thiếu bằng chứng/invalid choice/locked chapter không mở tiến độ | Core tests |
| STORY2D-04 | Sáu ca simulation tới kết quả thật, mở tuần tự và ba ending đúng | Core story integration; final-shift E2E |
| STORY2D-05 | Nhớ clue kể cả mất đồ; reload/local save riêng, invalid/quota không phá game hoặc save cũ | Store tests; archive E2E |
| STORY2D-06 | Reader pause, VI/EN, file lock, journal/clue/choice đọc lại | Browser tests, ảnh runtime |

## Mini-game 2D — 27/12/2026

Contract: [Mini-game 2D](../MINI_GAME_2D.md). Bằng chứng: [báo cáo](../testing/2026-12-27/mini2d.md).

| ID | Điều kiện đạt | Kiểm chứng |
| --- | --- | --- |
| MINI2D-01 | Default 2D dùng art thật, không load GLB; lỗi art có retry | Playwright mini2d smoke/load failure |
| MINI2D-02 | Đi, chạy, stamina, va chạm và mọi loot/route ma/cửa đều tới được | core/config/physics tests |
| MINI2D-03 | Túi đúng custody, hiệu ứng đồ, thả và nhặt lại ở cửa | core tests; E2E ba món |
| MINI2D-04 | AI cảnh báo, damage/grace, trốn hữu hạn; deadline trước extraction | core tests |
| MINI2D-05 | Đủ ba món rút thật, score 105; early confirm/cancel, result đóng một lần, replay sạch | core + E2E |
| MINI2D-06 | Pause dừng thời gian, settings không reset; VI/EN, viewport hẹp | Playwright mini2d |
| MINI2D-07 | Asset có nguồn/checksum, runtime/config/schema đồng bộ | assets + content:mini2d:check |
| MINI2D-08 | QA cảm giác chơi/art và thiết bị di động thật | Chờ người dùng review và QA thiết bị; chưa nghiệm thu |

## Nightshift art slice — 26/12/2026

Contract: [Nightshift art slice](../NIGHTSHIFT_ART_SLICE.md).
Bằng chứng/kết quả: [báo cáo](../testing/2026-12-26/nightshift-slice.md).
Đây là gate presentation; không đóng DH26-A/B thẩm mỹ hoặc full P0/P1.

| ID | Điều kiện đạt | Kiểm chứng |
| --- | --- | --- |
| NS-ART-01 | GLB parse thật, skin weights hợp lệ, clip làm biến dạng vertex; Low ít đỉnh hơn, transform hữu hạn, tủ vừa collider cũ | `tools/nightshift-assets.test.mjs`; generator byte parity |
| NS-ART-02 | Pause không đổi animation/mặt; reduced motion lấy pose tĩnh; thay model hủy binding cũ; skin/bone texture giải phóng một lần | InvestigatorPresentation/ModelPipeline tests |
| NS-ART-03 | Front/side/back/face, pose/expression/field light hoạt động, kit không đổi danh tính, VI/EN và bàn phím hẹp | `tests/lite/nightshift-art.spec.ts`; ảnh Chromium |
| NS-ART-04 | Thiếu GLB vẫn dùng fallback và vào solo thật; model ma/tủ Low tải trong scene | `tests/lite/nightshift-art.spec.ts`; gameplay regression Lite |

## Web Lite — 17/12/2026

Contract: [Lite gameplay](../LITE_GAMEPLAY.md), JSON/schema `config/lite.*`.

| ID | Điều kiện đạt | Kiểm chứng |
| --- | --- | --- |
| LITE-01 | Preparing → 3D → pickup → extraction → Success/Withdrawn → replay; result chỉ một lần, chỉ bag được rút | LiteRun tests; Lite browser north-map Success + early-extraction/replay |
| LITE-02 | Reach/LOS/aim/movement/capacity recheck; không pickup trùng/xuyên tường; drop bị chặn giữ custody, drop hợp lệ phục hồi collider | LiteRun + LiteSession Rapier tests |
| LITE-03 | Cùng wall/low cover/door chặn movement và AI; cửa từ chối đóng trên actor; graph nối các socket, spawn ngoài LOS/safety | LiteSession/LiteRun tests; shared GhostSystem tests |
| LITE-04 | FSM warning → chase → attack, đòn kiểm lại LOS; hide bị từ chối khi seen, lease hết tự ra, không drop/collect khi hidden | LiteRun tests và GhostSystem regression |
| LITE-05 | Movement/hit ngắt extraction; damage/deadline trước commit; Death/Timeout/Abandoned không thu đồ | LiteRun tests; browser abandon |
| LITE-06 | Cùng seed tái lập, khác seed đổi content; 6 instance/2 mỗi loại; mọi kit có cách đạt quota | layout/content tests + content:lite:check |
| LITE-07 | Touch joystick/look độc lập, cancel nhả; VI/EN; controls trong 390 portrait/844 landscape/768 tablet; pause/recovery/replay thật | lite-game.spec.ts + ảnh Chromium; chưa thiết bị thật |
| LITE-08 | Scene/input/audio/physics cleanup, abort load và bỏ lượt khi chunk scene còn tải; không sửa ví/profile cũ; new art/copy có manifest | LiteSession/LiteRun tests, E2E, asset/provenance gate |
| LITE-09 | Interacting theo channel; Hiding khóa move/jump; Dead → Captured; prompt đổi phát ngay, idle HUD theo cadence cấu hình | LiteSession.test.ts; player.test.ts |
| LITE-10 | Chuẩn bị VI/EN chọn kit thật, mã trắng không bắt đầu; HUD đổi hướng dẫn khi đủ quota; preview/scene cleanup; form và controls trong viewport hẹp | lite-game.spec.ts: quiet kit EN, mobile lobby, quota/extraction/replay; ảnh Chromium, chưa thiết bị thật |

Chưa nghiệm thu cân bằng người thật, benchmark whole-run/mobile GPU hoặc co-op.

## Security & fairness runtime — 16/12/2026

Contract: [audit](../SECURITY_REMEDIATION_REPORT.md), [privacy](../SECURITY_PRIVACY.md).
Safety tuning: `config/multiplayer.default.json` / `multiplayer.schema.json`, sync
`content:multiplayer:check`. Không đổi reward formula hoặc completion milestone.

| ID | Hành vi | Bằng chứng |
| --- | --- | --- |
| SEC-01 | Forged/expired session không auth, live socket/reconnect bị chấm dứt khi TTL hết | SessionManager, SessionExpiry, MultiplayerRoom tests |
| SEC-02 | HTTP/WS Origin, body/byte/rate bounds; forwarded spoof không tăng quota | HttpBoundary.test.ts |
| SEC-03 | Movement không nhận client pose/delta; một input/tick; NaN/epoch/replay/ownership/seal giả không grant | CooperativeInteractions + network + room tests |
| SEC-04 | Reward chỉ authoritative registered roster; manifest/recipient mismatch reject; SQL race/rollback/retry một lần | PostgresEconomy.test.ts |
| SEC-05 | Communication off/nickname private mặc định; mute/block lọc server; report private với TTL/quota | SafetyService + MultiplayerRoom + security-safety browser tests |
| SEC-06 | Host kick chỉ lobby; bị kick không reconnect/rejoin cùng identity; block có thể xóa | Room + browser tests |
| SEC-07 | Xóa economy account cần capability/confirmation; active/pending giữ nguyên; purge và token revocation; solo không mất | PostgreSQL + security-safety.spec.ts |
| SEC-08 | Public VITE canary bị từ chối, không echo value; advisory/license/asset evidence | ../security/evidence + CI audit/license gates |


## Network synchronization runtime — 11/12/2026

| ID | Hành vi | Bằng chứng |
| --- | --- | --- |
| NS-01 | Pose/yaw/pitch/input/animation server-owned, bounded speed, duplicate/future/expired input reject | `synchronization.test.ts`, `MultiplayerRoom.test.ts` |
| NS-02 | Prediction + ack replay, correction smoothing/count, interpolate shortest yaw, epoch clear | Network harness 4 peers/profile + browser movement |
| NS-03 | Keyframe/delta đúng baseline, stale bỏ, gap resync, interest remove/enter, patch an toàn | Network harness |
| NS-04 | Cargo một owner/version, drop pose và reconnect giữ kit/custody, cửa stale/duplicate/sweep | Network harness + real socket/browser doors |
| NS-05 | Server AI/Anomaly, capture thật → cargo → escrow → extraction → immutable rewards | Network harness, MissionSystem/room tests |
| NS-06 | RTT/jitter/loss/duplicates hai chiều, hội tụ và input queue hữu hạn | 0/100/200/400 ms RTT; jitter tới 100 ms, application loss tới 10% |
| NS-07 | Debug RTT/message rate/estimated bandwidth/reconciliation, keyboard/pointer và cleanup | Network metrics + multiplayer browser tests |

Phạm vi là buồng 3D + board hiện có, không chứng nhận Ga tàu số 0/Rapier world,
WAN, durable economy, nhiều process hoặc thiết bị thật. [Contract](../MULTIPLAYER_SYSTEM.md).

## Multiplayer rooms runtime — 10/12/2026

Contract: [Multiplayer System](../MULTIPLAYER_SYSTEM.md),
[tuning](config/multiplayer.default.json), [schema](config/multiplayer.schema.json).
Phạm vi là room `nightshift` + MissionSystem node-map, không thay MP-01–06 full
3D/network fault/persistent settlement proposal phía dưới.

| ID | Acceptance runtime | Bằng chứng |
| --- | --- | --- |
| NR-01 | Server-issued guest token, tamper/expiry/version reject, duplicate identity không chiếm hai ghế | SessionManager.test.ts, MultiplayerRoom.test.ts |
| NR-02 | Public listing không lộ private/code; join private bằng roomId vẫn cần mã | MultiplayerRoom.test.ts, multiplayer.spec.ts |
| NR-03 | Concurrent reservations không vượt 4 hoặc capacity 1; roster khóa sau Loading | MultiplayerRoom.test.ts |
| NR-04 | Host-only start/config; mọi người connected + ready; edit/drop/leave hủy countdown | MultiplayerRoom.test.ts |
| NR-05 | Role/kit có validation, không giả actor/transform/reward, sequence lặp không mutate | MultiplayerRoom.test.ts |
| NR-06 | Grace giữ entity/slot/kit, host chuyển, expiry nhả identity; all-drop vẫn resume cùng state | MultiplayerRoom.test.ts, multiplayer.spec.ts |
| NR-07 | Full lifecycle, server settlement một lần; stuck loading abort; last leave/results/idle cleanup | MultiplayerRoom.test.ts |
| NR-08 | VI/EN, readiness/connection bằng chữ, public browser/invite, reload, touch viewport | multiplayer.spec.ts |


## Economy & Persistence runtime — 10/12/2026

Contract: [Economy & Persistence](../ECONOMY_PERSISTENCE_SYSTEM.md).
Tuning: [economy.default.json](config/economy.default.json).

| ID | Acceptance runtime | Bằng chứng |
| --- | --- | --- |
| EP-01 | Reward theo manifest/rules authority; training/abort zero; paid evidence không lặp | EconomySystem.test.ts, MissionSystem.test.ts |
| EP-02 | Buy/craft/upgrade thiếu currency/ingredient, invalid quantity/ID, cap và max cấp reject nguyên transaction | EconomySystem.test.ts |
| EP-03 | Cùng transaction ID retry không grant/debit lại; ID khác với revision cũ reject | EconomySystem.test.ts, PostgresEconomy.test.ts |
| EP-04 | Whole roster rollback khi một ví không thể nhận; SQL receipt lỗi rollback cả stock/wallet | PostgresEconomy.test.ts, cần ECONOMY_TEST_DATABASE_URL |
| EP-05 | Schema v1→v2 giữ backup; strict validation; corruption recovery/quarantine; không reset khi cả hai lỗi | EconomySystem.test.ts, economy-system.spec.ts |
| EP-06 | IndexedDB serialize tab; storage failure không publish saved; Settlement chờ commit | EconomySystem.test.ts, economy-system.spec.ts |
| EP-07 | PostgreSQL row locking + unique receipt; journal retry/restart; recover latest committed state | PostgresEconomy.test.ts |
| EP-08 | Client không gửi amount/accountId/save online; guest token được kiểm; WebSocket mission settlement bền vững | PostgresEconomy.test.ts, economy-system.spec.ts |
| EP-09 | Shop/Craft/Collection VI/EN, ownership/display/cabinet upgrades, stock thật, reload/import/export | economy-system.spec.ts |
| EP-10 | Giá cố định, không paid loot box/login streak/offline decay; baseline mission vẫn free | Economy contract + catalog review |
| EP-11 | Unknown schema/content version không bị xem là corruption: reject, giữ nguyên main/backup/quarantine và SQL state, không rollback về bản cũ | SaveGameService.test.ts, persistence-safety.spec.ts, PostgresEconomy.test.ts |

Test viewport 390px chỉ chứng minh browser layout; chưa QA thiết bị thật/WAN.
Chưa hợp nhất ví Character/Base hoặc chuyển supply stock vào mission loadout;
không đánh dấu PE-03/04 toàn bộ escrow/story/persistence proposal hay M3 hoàn tất.


## Mission & Extraction board — 08/12/2026

| ID | Invariant runtime | Kiểm chứng |
| --- | --- | --- |
| MS-01 | Lifecycle đúng, ready reset, load gate không tính timer, roster đóng sau Deploy | `MissionSystem.test.ts`, `MissionRoom.test.ts` |
| MS-02 | Tám loại contract, training, predicates từ sự kiện thật; hidden/timed/cooperative | `MissionSystem.test.ts`, content/protocol tests |
| MS-03 | Escrow chưa an toàn; withdraw đảo ngược, carried capsule không tính; freeze một manifest | `MissionSystem.test.ts` |
| MS-04 | Exact deadline hợp lệ; sau deadline/wipe/anomaly mất escrow; operator gục hủy | `MissionSystem.test.ts` |
| MS-05 | Partial extraction, Downed rescue, LeftBehind, reconnect cùng entity, hết grace | `MissionSystem.test.ts`, `MissionRoom.test.ts` |
| MS-06 | Sáu yếu tố reward, chỉ manifest authority; retry cùng key không grant lại; lỗi repository retry | `MissionSystem.test.ts`, `MissionRoom.test.ts` |
| MS-07 | Briefing/tracker/extraction/results VI/EN, narrow viewport, hai browser | `mission-system.spec.ts` |

Phạm vi [runtime](../MISSION_SYSTEM.md) là board spatial simulation và
settlement trong bộ nhớ một process. Không thay gate full 3D M1, account/DB M3
hoặc durable settlement PE-03/04. Balance chưa playtest; thiết bị thật chưa QA.


## Resonance Capture lab — 06/12/2026

| ID | Scenario và invariant runtime | Kiểm chứng |
| --- | --- | --- |
| RCS-01 | Sáu loài, bảy bước và năm khóa, baseline solo ở 30/60/120 render Hz | `ResonanceSystem.test.ts` |
| RCS-02 | Thiếu scan/identity/điều kiện; tolerance inclusive, waveform sai; invalid grace không gain, partial lock decay | `ResonanceSystem.test.ts` |
| RCS-03 | Symbol có hình/tên; rhythm timed đếm lỗi, assisted không đòi reflex/audio; VI/EN/reduced motion/touch | `ResonanceSystem.test.ts`, `capture-system.spec.ts` |
| RCS-04 | Species/rarity/anomaly/equipment/party/state đều ảnh hưởng difficulty; helper bonus cap, disconnect không hạ difficulty | `ResonanceSystem.test.ts` |
| RCS-05 | Cancel khi invalid, timeout, error budget, custody fail; cooldown retry giữ notebook, reset attempt, lệnh cũ reject | `ResonanceSystem.test.ts`, protocol tests |
| RCS-06 | WebSocket thật: hai client hoàn thành, bốn client join, forged reward/helper seal reject; một result/box | `CaptureRoom.test.ts` |
| RCS-07 | Helper barrier cần từng emitter đúng; helper leave tiếp tục; primary disconnect release và người khác retry | `ResonanceSystem.test.ts`, `CaptureRoom.test.ts`, `capture-system.spec.ts` |
| RCS-08 | UI solo/co-op/touch 390 px, pause/cancel/retry; pending-extraction không cộng tài khoản | `capture-system.spec.ts` và screenshot artifacts |

Phạm vi [runtime capture](../RESONANCE_CAPTURE_SYSTEM.md) là stationary lab,
chưa nghiệm thu RC-01…05 xuyên mission AI/map/extraction/deadline hoặc
settlement/P0/P1. WAN/thiết bị thật/screen reader/performance còn cần QA.

**Trạng thái:** chưa nghiệm thu vòng gameplay P0/P1. Các scenario mission trong
ma trận xuyên hệ thống là tiêu chí cho implementation tương lai; phần MS bên
dưới ghi riêng phạm vi map blockout đã triển khai và bộ kiểm thử tương ứng.
Chi tiết từng ID ở tài liệu hệ thống trong [index](README.md).

## Map blockout đã triển khai — 03/12/2026

| ID | Hành vi kỹ thuật | Kiểm chứng |
| --- | --- | --- |
| MS-01 | Cùng seed/algorithm/kit version → cùng graph, placement/hash; stream ambient độc lập | `MapSystem.test.ts`, `navigation.test.ts` |
| MS-02 | 1.000 seed → đủ chín khu vực, connected, cửa/geometry/nav và spawn safety hợp lệ | `MapSystem.test.ts` |
| MS-03 | Candidate fail tới cap → validated fallback; fallback fail → MapGenerationError trước trả map | `MapSystem.test.ts` |
| MS-04 | Sweep player/cargo qua mọi nav edge và spawn; chặn tường/props, dispose world | `MapCollisionWorld.test.ts`, 30 seed Rapier |
| MS-05 | Nhập seed, reload link/version, chọn phòng/layer, export, 2D/3D, VI/EN, touch viewport | `map-system.spec.ts` |
| MS-06 | Kit school với area/template IDs khác → generate/validate không sửa core | `MapSystem.test.ts` |

Đây là acceptance kỹ thuật [Ga tàu số 0](../MAP_SYSTEM.md), không đánh dấu
PM-02/03 đầy đủ, roster quota/evidence/capture, gameplay mission hoặc P0 hoàn thành.

## Ma trận xuyên hệ thống

| ID / priority | Given → When | Then bắt buộc | Kiểm chứng dự kiến |
| --- | --- | --- | --- |
| DC-01 / P0 | Mission đã Resolving → gửi launch/deposit/settle lặp | Một outcome, một manifest, không item/reward lặp | Domain + integration. |
| DC-02 / P1 | Roster đã Deploy → một người rời/reconnect | Quota/profile giữ nguyên, đúng entity/token | Multi-context. |
| DC-03 / P0 | Launch/capture/hit sát deadline → chạy trước/đúng/sau boundary | Đúng event ordering của contract | Simulation table-driven. |
| DC-04 / P0 | Baseline solo không upgrade → chơi mỗi loài/map P0 | Có đường hoàn thành toàn bộ primary | E2E + playtest. |
| DC-05 / P1 | Technical failure có journal → abort/retry | Không reward, refund paid consumables đúng một lần | Persistence integration. |
| WN-01/02 / P0 | Bỏ qua lore; đổi seed cùng node → chơi/read briefing | Hiểu objective; canon không mâu thuẫn | Content + UX review. |
| WN-03/04 / P1 | Khách thiếu prerequisite → thắng cùng host, replay sau | Không skip node, replay unlock đúng, vi/en refs đủ | Domain/content. |
| CS-01/02 / P0 | Cùng movement log → đổi FPS/pause | Walk/sprint/stamina theo simulation, solo khả thi | Runtime + playtest. |
| CS-03 / P0 | Down có token → self/assisted revive; down lần nữa | Token người nhận tiêu một, hết token chỉ rescue | Domain/E2E. |
| CS-04/05 / P1 | Trùng nghề/skill spam/passive+upgrade → dùng/reconnect | Cooldown đúng, invalid không tiêu, reduction capped | Domain + multi-client. |
| CI-01/02 / P0 | Touch/keyboard, toggle/hold → core actions, blur input | Tương đương gameplay, không input stuck | Browser + thiết bị thật. |
| CI-03/04 / P0/P1 | Tường/ngoài reach hoặc hai người pickup → interact | Invalid reject, một custody transition | Physics integration/network. |
| CI-05 / P0 | Actor mắc geometry → unstuck nhiều lần | Safe reachable point, không shortcut cargo, cooldown/cost đúng | Geometry fixtures. |
| PA-01/02 / P0 | Heaviest cargo/full kit/impact contacts → carry và va chạm | Dưới hard cap, route clear, damage đúng một lần, no friendly fire | Physics/gameplay. |
| PA-03 / P0 | Cargo ra ngoài bounds → recovery | Cùng ID/integrity, safe point, không auto-extract | Integration. |
| PA-04 / P1 | Pair carry → disconnect/drop một người | Takeover hợp lệ hoặc hạ, không nhân vật/lực vô hạn | Multi-context/physics. |
| PA-05 / P0 | Mỗi artifact archetype → kích hoạt/counterplay | Cue/behavior/cooldown riêng không soft-lock solo | Content/playtest. |
| GA-01/02 / P0 | Target sau tường hoặc né windup → AI tấn công | Không omniscience/hit xuyên tường, có telegraph | Domain + spatial. |
| GA-03/04 / P0 | Scan đúng vùng, nav target invalid → chờ guarantee/timeout | Đủ evidence, không teleport/chặn primary | AI/world fixtures. |
| GA-05 / P1 | Ghost đã seal → reconnect client | Không respawn/attack hoặc paid evidence lặp | Network. |
| RC-01/02 / P0 | Mỗi loài; thiếu evidence/pin/LOS/recipe → channel | Baseline đúng thì capture; sai thì không gain, reason rõ | Simulation/E2E. |
| RC-03 / P0 | Invalid dt ngắn/dài, pulse → channel | Grace không gain miễn phí, decay/lock đúng FPS-independent | Domain timing. |
| RC-04/05 / P1 | Hai primaries/helpers hoặc capsule đầy → seal; deadline | Một seal, cap helpers, không thưởng nếu chưa extracted | Race + boundary tests. |
| AN-01/02 / P0 | Seed/action/time log, spam pickup/wake/neo, capture relief, mốc 100 | Exact bands, dedup/cooldown, terminal một lần; 30/60/120 FPS | `anomaly.test.ts`, `AnomalySession.test.ts`, Ghost/Artifact integration tests. |
| AN-03/04 / P0/P1 | Telegraph → actor/cargo vào vùng swap; expiry khi occupied | Cancel/defer restore, giữ route/evidence; secret latch; 8 effect leases | `AnomalySession.test.ts` (graph); collider mission 3D còn cần integration. |
| AN-05 / P0 | Difficulty/roster/progress, budget cạn, pool rỗng, UI VI/EN/touch | Không vượt cap/cooldown/budget, không ép event, HUD/cảnh báo rõ | `anomaly.test.ts`, `anomaly-system.spec.ts`. |
| PM-01/02 / P0 | Seed suite, mọi roster profile → generate/validate | Graph/hash ổn định, clearance/evidence/worst-value đủ | Seed/property cases + geometry. |
| PM-03/04 / P0/P1 | Candidate/fallback fail, stale topology intent | Fallback hợp lệ hoặc SystemAbort; stale mutation reject | Generation/replication. |
| EX-01/02 / P0 | Đủ/thiếu quota, seal chưa deposit, escrow rồi wipe | Success/Withdrawn/Lost đúng; không auto-credit escrow | Domain/E2E. |
| EX-03 / P0 | Operator bị hit tại tick launch/deadline | Damage trước commit; equality deadline hợp lệ nếu vẫn đủ Active | Boundary fixture. |
| EX-04/05 / P1 | Downed trong zone, người ngoài, disconnect/cancel | Rescue đúng, LeftBehind đúng, consent version/cancel đúng | Multi-context. |
| IE-01/02 / P0 | Credits đáy/hết pin → supply/scan/capture | Không soft-lock hoặc buộc paid cell; slots/load đúng | E2E. |
| IE-03/04 / P1 | Full pin/stack/load, consume retry, transfer race | Reject không mất đồ; commit một lần, không số âm | Domain/network. |
| QM-01/02 / P0 | Rút cargo hoặc optional fail/tutorial lặp | Primary cập nhật; optional không chặn; tutorial không grants | Domain/E2E. |
| QM-03/04 / P1 | Party lệch progression hoặc invalid mission refs | Không skip story; invalid chặn trước timer/consume | Content/party integration. |
| PE-01/02 / P0 | Mỗi outcome, first/known evidence, rounding | Grant đúng, no code farm, không bankrupt baseline | Data-driven domain. |
| PE-03/04 / P1 | Retry/concurrent purchase/DB mất sau commit | Một grant, transaction atomic, pending/resume đúng | DB fault integration. |
| PE-05 / P0/P1 | Mua thiếu tiền/level max; stack upgrades | Không trừ sai, power cap, primary không yêu cầu nâng cấp | Domain/UX. |
| BC-01/02 / P1 | Guest build, collection đầy/loài trùng → grant/build | Permission đúng, archive không mất loài, no duplicate ghost cargo | Base integration. |
| BC-03/04 / P1 | Logout/reload care/research → trở lại/retry | Không offline penalty, care counter đúng, first-session grant một | Clock/persistence fixtures. |
| BC-05 / P0 | P1 feature chưa có → mở trạm | Hub/Harness chơi được, không CTA giả | UX review/E2E. |
| MP-01/02 / P1 | Bốn client tranh item; host rời | Một custody, authority không reset, transfer lobby quyền đúng | Multi-context. |
| MP-03 / P1 | Reconnect trước/sau grace; all-disconnect; resolved | Đúng avatar/outcome/eligibility, không free kit/token | Time/network faults. |
| MP-04/05 / P1 | Forged/rate flood + RTT/loss profiles | Server reject, không dupe/soft-lock, báo quality limits | Protocol/network integration. |
| MP-06 / P1 | Crash trước/sau manifest/DB commit | Journal dẫn tới abort hoặc replay đã commit, không cả hai | Service restart/fault injection. |
| UX-01/03/05 / P0 | vi/en/text scale/portrait/keyboard/touch | Critical actions/text/focus đúng, no input bleed/injection | E2E + manual devices. |
| UX-02 / P0 | Mute/grayscale/reduced-motion/flash | Đủ evidence/cue và cùng timing, không cần microphone | Accessibility playtest. |
| UX-04 / P1 | Pending save/reconnect/LeftBehind | Trạng thái cá nhân rõ, không thông báo grant giả | Network/UX review. |
| AS-01 / P0 | Low/reduced quality → xem/nghe cues | Silhouette/readability/meaning giữ nguyên | Art/audio review. |
| AS-02/03 / P1 | Lặp enter/exit và audit shipped assets | Resource counts bounded, provenance/credits đầy đủ | Profiling + license audit. |
| BCF-01/02/04 / P0 | Config valid/invalid/changed → preflight/new mission | Fail đúng path hoặc tuning mới; examples đúng phép tính | Documentation/data checks, sau này domain tests. |
| BCF-03 / P1 | Config publish giữa trận/settle retry | Trận giữ version snapshot, không tính reward theo config mới | Server/persistence integration. |

## Seed suite và coverage bắt buộc

P0 dự kiến suite tự động seed 0–199 cho mỗi roster profile và từng ghost P0;
suite này kiểm tra generation/preflight toán khi module có, không tuyên bố
đã chơi hết seed. Thêm fixtures: room-min/max, corridor hẹp nhất, heavy cargo,
artifact budget đúng sát ngưỡng, evidence thiếu, maximum generation attempts,
fallback invalid và region mutation vừa bị occupied.

P1 thêm mỗi location/difficulty/ghost và party sizes theo config, cùng malformed
content cases. QA thủ công chọn seeds thất bại từng có và seeds có route dài,
không chỉ happy path. Roster profile test ở P0 có thể là generator data test,
không đồng nghĩa đã có multiplayer client.

Boundary cases dùng thời gian `deadline − tick`, `deadline`, `deadline + tick`;
revive bleedout tương tự. Kiểm capsule reserve/full, load đúng soft/hard cap,
frequency đúng/ngoài tolerance một epsilon, upgrade đúng giá/max level,
meter ngay dưới/đúng/trên 25/50/75/100 (không làm tròn sớm) và duplicate request ID.

## Bằng chứng nghiệm thu sau này

Mỗi run lưu commit/config/content version, seed/profile, command/test IDs,
result thật, logs/screenshot khi cần và limitations. Test simulation pass
không thay cho WebGL/audio/touch QA. Viewport emulation không thay cho thiết
bị thật. Lint/typecheck/build pass không chứng minh game balance hoặc license.
Blocker P0/P1 chưa đạt phải giữ gate chưa hoàn thành.

Ở bước GDD chỉ kiểm tra: file/link/JSON/schema subset, references, toán cấu
hình và tính nhất quán nội dung. Chưa có nguồn để chạy Vitest/Playwright,
lint/typecheck/build hoặc đo FPS; không ghi chúng là đã đạt.


## Bổ sung hiện trạng M0 — 01/12/2026

Các kiểm tra kỹ thuật có thể chạy trong [engine sandbox](../ENGINE_FOUNDATION.md):
clock 30 Hz/5 catch-up, 30/60/144 render FPS invariance, collider floor/wall/door,
nearest-hit/reach, pickup một lần, end predicate, pause, restart, lỗi asset/context
và touch emulation. Scene/tuning nằm ở `packages/content/src/prototype.json`, được
validate; không sửa baseline `docs/design/config` hoặc tuyên bố DC/PA/CI mission
acceptance hoàn thành. Chưa có full P0 loop hoặc kiểm chứng trên thiết bị thật.

## Nghiệm thu player motor M0

| ID | Scenario | Kết quả yêu cầu | Bằng chứng trong repo |
| --- | --- | --- | --- |
| PC-01 | Analog/diagonal/yaw, 15/30/60/144 FPS, frame không đều và pause | Không tăng tốc chéo; distance/stamina/collision cùng fixed tick; pause đóng băng | `player.test.ts`, `PlayerMotor.test.ts`, `PhysicsWorld.test.ts` |
| PC-02 | Sprint cạn, giữ nút, chờ và hồi | Clamp 0/max; regen delay; hồi ngưỡng rồi chạy lại | `player.test.ts` |
| PC-03 | Idle/walk/run/crouch/jump/fall, interaction/carry/capture/incapacitation/hide/captured | Guard và ưu tiên state; activity không bỏ qua movement restrictions; Lite channel/hide/Dead đồng bộ motor | `player.test.ts`, `LiteSession.test.ts` |
| PC-04 | Floor, wall, low beam, stair, high step, slope và ceiling | Không xuyên; headroom guard; tiếp đất; bậc thấp/dốc hợp lệ đi được | `PlayerMotor.test.ts`, `PhysicsWorld.test.ts` dùng Rapier thật |
| PC-05 | Camera 1st/3rd, tường/góc, map footprint, bobbing off, nhiều FPS | Volume sweep sau smoothing; không vượt footprint ngang kể cả trên tường; không bob khi tắt | `CameraController.test.ts`, `PlayerMotor.test.ts`, E2E options |
| PC-06 | WASD/arrows, remap, toggle, joystick + look/buttons, lock fallback/blur/menu/resize | Pointer độc lập; nhả input/núm; không gửi movement từ settings; repeat/ngón cũ không tự resume | `InputManager.test.ts`, `engine.spec.ts`, `lite-game.spec.ts` |
| PC-07 | Đổi pose carry → idle và footsteps | Cross-fade; reset pose; bước chỉ theo travel trên ground | `AnimationManager.test.ts`, `player.test.ts` |

PC-03 kiểm chứng Capturing/Incapacitated qua motor context; chưa nghiệm thu
capture/damage nhiệm vụ hoặc server authority. Browser touch emulation chưa
là QA tablet/mobile thật. Chi tiết: [Player Controller](../PLAYER_CONTROLLER.md).

## Nghiệm thu interaction/cargo sandbox M0 — 02/12/2026

| ID | Scenario | Yêu cầu | Bằng chứng |
| --- | --- | --- | --- |
| IO-01 | Ray, priority, stale target/permission | Không xuyên occluder, không commit target hủy | `interaction.test.ts`, `PhysicsWorld.test.ts` |
| IO-02 | Nhặt/thả/xoay/đặt | Một collider/ID, placement support/clearance, load giải phóng | `Objects.test.ts`, browser route |
| IO-03 | Heavy carry / overweight | Chặn quá hard cap, giảm tốc, chặn sprint/jump hai tay, drain/hồi stamina | `Objects.test.ts`, `player.test.ts` |
| IO-04 | Hai actor tranh vật / pair mất owner | Một owner solo, chờ đủ pair, chia đủ mass, hạ khi rời hoặc quá xa | `Objects.test.ts` (domain nhiều actor, chưa network) |
| IO-05 | Wall/blocked/bounds/penetration | Không kéo xuyên, timeout hạ, recovery giữ ID/integrity | `Objects.test.ts` Rapier |
| IO-06 | Impact / rest / máy đo | Damage khi vượt ngưỡng, không drain lúc nằm yên; pin/counters/readings thật | `Objects.test.ts` |

Chi tiết và giới hạn: [Interaction System](../INTERACTION_SYSTEM.md). Các IO
không thay thế CI/PA/MP nghiệm thu nhiệm vụ, network hoặc thiết bị thật.

## Artifact runtime — 04/12/2026

| ID | Hành vi kỹ thuật | Kiểm chứng |
| --- | --- | --- |
| AS-01 | 30 definition, 5 mỗi rarity, VI/EN đầy đủ; invalid/duplicate/content refs fail load | `packages/content/src/artifacts.test.ts` |
| AS-02 | Seeded weighted loot; spawn cap, location, size, weight và disabled rarity được tôn trọng | `ArtifactSystem.test.ts` |
| AS-03 | 9 behavior có lease/cooldown; mass restore, escrow suppress, teleport bị geometry chặn | `ArtifactSystem.test.ts`, `ArtifactPhysics.test.ts` |
| AS-04 | Pickup/discovery/deposit chưa là loot; chỉ escrow hợp lệ khi commit mới recovered một lần | `ArtifactSystem.test.ts`, `artifact-system.spec.ts` |
| AS-05 | Rời zone/down/wipe, late deadline, withdraw/stale ledger không commit; boundary đúng hạn được nhận | `ArtifactSystem.test.ts` |
| AS-06 | Codex versioned round-trip, reject malformed atomic, VI/EN và reload qua gameplay | `ArtifactSystem.test.ts`, `artifact-system.spec.ts` |

AS xác nhận module/lab, không thay nghiệm thu EX/DC toàn bộ mission, GA AI hoặc
P1 persistence/network. Balance và hỗ trợ thiết bị thương mại chưa playtest.

## Ghost AI runtime/lab — 05/12/2026

| ID | Scenario / yêu cầu | Kiểm chứng |
| --- | --- | --- |
| GAI-01 | Vision/FOV/proximity cần LOS; ánh sáng đổi sight range; noise attenuation/topology | `GhostSystem.test.ts` perception |
| GAI-02 | Hidden actor không cập nhật tọa độ/flags; stale/future/spectator/protected stimuli bị loại; retarget margin | `GhostSystem.test.ts` memory/targeting |
| GAI-03 | Safe authored spawn, duplicate/captured ID không respawn, segment sweep và cửa đóng không warp | `GhostSystem.test.ts` spawner/navigation |
| GAI-04 | 11 states có guard/reason; Alert/windup đủ thời gian; LOS/range/Active mất thì miss, một hit | `GhostSystem.test.ts` FSM/fairness |
| GAI-05 | Sáu ability có warning/lease, effect cleanup, update tiers theo khoảng cách/activity | `GhostSystem.test.ts` abilities/scheduling |
| GAI-06 | Evidence/identity/equipment/recipe/frequency và counterplay từng loài; inclusive tolerance; invalid không gain | `GhostSystem.test.ts` capture eligibility |
| GAI-07 | Weakened→Capturable→Captured ở 30/60/120 Hz; reservation một primary, failed seal giữ world, terminal/idempotent | `GhostSystem.test.ts` capture custody |
| GAI-08 | Đi qua doorway, scan/condition/capture cả sáu loài; pause/cleanup, VI/EN, browser capsule, 3D và touch viewport | `GhostSession.test.ts`, `ghost-system.spec.ts` |

GAI là acceptance module/solo lab, không thay GA/RC/EX/DC full mission/P1.
Lab footprint/LOS dùng arena hình học; chưa benchmark nhiều ghost, QA thiết bị
thật, tích hợp map Ga tàu số 0, full resonance pulses/helpers hoặc network.

## Inventory runtime — 07/12/2026

| ID | Điều kiện nghiệm thu module | Bằng chứng |
| --- | --- | --- |
| INV-01 | Backpack/equipment/quick references, khối lượng quantity/equipped đúng một lần | `inventory.test.ts` |
| INV-02 | Bag shrink, đầy ô và hard weight cap reject giữ nguyên ledger | `inventory.test.ts` capacity/weight |
| INV-03 | Split/merge exact quantity, cap, origin, không stack powered tools | Core/content tests |
| INV-04 | Custody/consent/reach/LOS; transfer giữ origin/resources/cooldown | Core tests, `InventoryRoom.test.ts` |
| INV-05 | Stale/replay/sequence không nhân item, hai client tranh pickup một winner | Core + room tests |
| INV-06 | Wear/cooldown/drain/clamp/recharge/cell; deployed giữ slot khi cạn pin | Core + actual content integration |
| INV-07 | Keyboard, drag/drop, tap, VI/EN, giữ inventory khi đổi menu | `inventory-system.spec.ts` |
| INV-08 | Actor từ socket, reject forged state, disconnect drop ID cũ | Protocol + room + browser tests |

Đây là workbench module, không chứng minh free kit đủ full mission IE-01/02,
capsule seal/cargo escrow hoặc account persistence. Chưa QA thiết bị thật/WAN.

## Character & Progression runtime — 09/12/2026

| ID | Hành vi module | Kiểm chứng |
| --- | --- | --- |
| CHP-01 | Bốn nghề baseline đều hoàn thành research primary solo; duplicate roster hợp lệ | `CharacterMission.test.ts` |
| CHP-02 | XP curve/rank/mastery đúng boundary; training/abort/failure không XP; settlement retry không grant lại | `CharacterSystem.test.ts`, `CharacterMission.test.ts` |
| CHP-03 | Prerequisite/điểm/tiền/max/role guard atomic; additive cap 20%, cosmetic không đổi stat | `CharacterSystem.test.ts` |
| CHP-04 | Respec hoàn đúng points/refund trừ fee, giữ nghề khác/XP/mastery, không refund lặp | `CharacterSystem.test.ts`, `character-system.spec.ts` |
| CHP-05 | Active hữu ích mới cooldown, trail chỉ visited, down/disconnect giữ cooldown; không respec sau Deploy | `CharacterMission.test.ts`, `MissionRoom.test.ts` |
| CHP-06 | Curve/cycle/missing refs/translations/equipment/unreachable gate/cap invalid fail preflight | `characters.test.ts`, `content:characters:check` |
| CHP-07 | Save versioned round-trip, corrupt giữ raw, import atomic, storage fail hiển thị, paid code qua reload không trả lại | `CharacterProgression.test.ts`, `CharacterMission.test.ts` |
| CHP-08 | Selection → mission → settlement → upgrade → respec → reload; VI/EN, keyboard tabs/dialog, viewport 390 px | `character-system.spec.ts` |

CHP chỉ kiểm chứng module/graph mission hiện tại; không thay CS/PE/DC full 3D,
P1 durable account/DB, balance playtest, screen reader hoặc thiết bị thật.

## Base Hub runtime — 09/12/2026

Contract: [Base Hub](../BASE_HUB_SYSTEM.md), tuning `cfg.baseRuntime` và
`config/base.default.json` / `base.schema.json`. Bảng này chỉ là nghiệm thu
hub solo; BC-01 guest network authority/Persistent MVP vẫn chưa hoàn tất.

| ID | Scenario | Bằng chứng |
| --- | --- | --- |
| BH-01 | Tám quầy 3D, movement/collision motor hiện có, cửa khóa mở sau commit | BaseSession unit + base-system E2E |
| BH-02 | Owner/phase/revision, upgrade prerequisite/funds, không trừ khi thất bại | BaseSystem unit |
| BH-03 | Archive overflow, capture trùng, grant đúng một lần; tutorial/abort không loss/reset | BaseSystem + BaseController unit |
| BH-04 | Offline không decay; care hữu hạn qua reload, floor/max và recovery đến threshold | BaseSystem + BaseController unit |
| BH-05 | Research assistant, pause/resume, clue/recipe một lần, replay miễn phí | BaseSystem unit + base-system E2E |
| BH-06 | Craft atomic, recipe lock; thiết bị thật trong kho căn cứ được lưu, chưa transfer loadout | BaseSystem unit + base-system E2E |
| BH-07 | Decoration socket/rotate/move/store, display ownership/slots; không thu phí giả | BaseSystem unit + base-system E2E |
| BH-08 | Save version/schema, corrupt quarantine, quota retry, tab conflict/reload | BaseController unit + base-system E2E |
| BH-09 | Chọn nhiệm vụ thật, host room và link autojoin Colyseus; không shared base | base-system + mission-system E2E |
| BH-10 | Practice qua mốc dùng movement; không economic reward, lưu completion | BaseSystem unit; manual playtest choreography còn cần |

## Cooperative gameplay runtime — 12/12/2026

[COOP-01…13](../COOPERATIVE_GAMEPLAY_SYSTEM.md#cấu-hình-và-kiểm-thử) là bộ acceptance
cho room buồng 3D `nightshift`: ping/chat/emote; objectives, carry/capture/rescue;
role abilities, extraction, spectator, AFK/disconnect/grief và surprises có TTL.
31 integration cases trong `apps/server/src/multiplayer/CooperativeInteractions.test.ts`,
socket thật trong `MultiplayerRoom.test.ts`, browser VI/EN/mute và touch 390 px
trong `tests/e2e/multiplayer.spec.ts`. Không thay gate full map Rapier, durable
settlement/PostgreSQL, WAN/thiết bị thật hoặc balance playtest.

## Content pack gates — 12/12/2026

Contract: [Content packs](../CONTENT_PACKS.md). Chỉ nghiệm thu dữ liệu, luật
headless và blockout; chưa nghiệm thu gameplay sáu map/world adapter/art.

| ID | Scenario | Bằng chứng |
| --- | --- | --- |
| CP-01 | Tổng đúng 6/24/100/20/4/40/12/30/50; identity cũ không đếm hai lần | `content:packs:check --complete`, integration counts |
| CP-02 | Load prefix 01→06, dependency closure, cycle/duplicate/ref invalid fail atomic | `tests/content/packs.test.ts` |
| CP-03 | Missing/duplicate asset, scale invalid, file missing/empty/symlink escape/unlicensed/provenance anchor fail | pack schema, `check-content-assets.test.mjs` |
| CP-04 | Mỗi map đủ 8 nhóm dữ liệu; spawn table ID thật; 8 seeded layouts/map có navigation và deterministic hash | CLI + integration generation |
| CP-05 | 24 species, 3 evidence channels, unique gates và signature bỏ màu/số; thiếu fact không mở capture | integration capture + clone negatives |
| CP-06 | Weighted loot tier/cap, quota khả thi, progression không lùi, fallback solo luôn mở | loader + `content-rules.test.ts` |
| CP-07 | Event warning trước effect, recheck/cancel, cooldown/cap, TTL/dispose; fact forged/out-of-range fail | rule runtime unit + every-pack rule execution |
| CP-08 | Tất cả khóa hiển thị VI/EN, stale schema snapshot chặn CI | loader + `content:packs:check --schema` |
| CP-09 | Pack mới chỉ được thêm sau checkpoint trước pass; readiness không bị gọi là world playable | rollout record trong contract; future promotion cần E2E/playtest |

## Story & game modes — runtime 13/12/2026

Chi tiết: [Story & Game Modes](../STORY_GAME_MODES_SYSTEM.md).

| ID | Scenario | Điều kiện đạt |
| --- | --- | --- |
| ST-01 | Chạy sáu chương với 12 chuyến đi thật | Chỉ mission kế được mở; Success/Extracted/Committed mới chốt; đủ 36 entry qua các nguồn. |
| ST-02 | Skip, replay, next, search và reload hội thoại | Cursor giữ nguyên sau reload, replay từ đầu, transcript vẫn đọc được; không tự hoàn tất mission/thưởng. |
| ST-03 | Lost/Withdrawn/LeftBehind/training hoặc vượt chương | Không story completion; không bank success thiếu prerequisite. |
| ST-04 | Settlement lại, reload, replay entry | Không nhân mission receipt/reward hoặc completion flags. |
| ST-05 | Bản lưu lỗi/version lạ hoặc storage đầy | Giữ raw cũ, báo lỗi, import hợp lệ/retry có tác dụng; không âm thầm reset. |
| GM-01 | Chọn đủ bảy mode | Catalog riêng, objective/rules đúng snapshot; đổi mode yêu cầu run mới. |
| GM-02 | Custom/Training/Relaxed thu cargo + research + extraction | Không wallet/research/materials/fragments/collection/XP/mastery/achievement/base/story grants. |
| GM-03 | Research hoàn tất contract | Chỉ research và character progression; không credits/salvage/base grant. |
| GM-04 | Endless nhiều đợt, task lặp, idle, extraction hoặc loss | Task mỗi đợt không nhân reward; chỉ đợt đã ổn định/sống hết mới tích; idle không tích; Success/Extracted mới nhận tiền; loss không wave bonus. |
| GM-05 | Custom Room hai client và options giả | Server bounds-check options; joiner nhận mode host; không đổi sang rewarded contract hoặc gửi reward policy. |
| GM-06 | Standard deadline và Relaxed/Training quá 1800s | Standard chốt deadline; mode không hạn giờ tiếp tục, không bị hazard/downing. |
| ST-06 | Chuyển VI/EN, viewport cảm ứng 390×844 | Nội dung/controls dịch đủ; reader và relaxed UI không tràn ngang. Không suy diễn thành chứng nhận mọi mobile. |

## Visual presentation — 14/12/2026

VIS-01…06 trong [Visual direction](../VISUAL_DIRECTION.md#acceptance-và-giới-hạn)
bổ sung nghiệm thu preset/accessibility, animation layering, frame-independent
presentation, GLB/LOD/baked vertex colors, GPU ownership, provenance và Chromium
preview. Đây là nghiệm thu kit procedural/các renderer hiện có, chưa thay thế
AS-01…03 về production art, toàn bộ map, performance hoặc thiết bị thật.
Không đổi các luật DC hoặc baseline balance.

## Audio runtime — 14/12/2026

AUD-01…07 trong [Audio System](../AUDIO_SYSTEM.md#acceptance-và-kiểm-chứng)
kiểm chứng opt-in/mute/captions, bus/crossfade/duck, spatial/occlusion adapters,
pooling/PCM budgets và scene cleanup/provenance. Bằng chứng: AudioManager và
GameplayAudio unit tests, preference migration và `audio-system.spec.ts`;
regression engine/artifact/ghost/capture/mission/network/inventory/base.
Không thay AS/UX acceptance về loudness, screen reader, mobile/đa browser thật
hoặc nghiệm thu full P0/P1.

## UX iteration — 15/12/2026

| ID | Acceptance bổ sung | Bằng chứng |
| --- | --- | --- |
| UX-T01 | Tám bài có gate dựa thao tác thật; bỏ qua không hoàn tất, replay/reset không grant tài nguyên thật | TutorialSession tests, experience E2E |
| UX-T02 | Phím trùng bị từ chối; preference cũ/corrupt phục hồi; sensitivity/FOV clamp và lưu qua reload | gamepad/preference tests, experience E2E |
| UX-T03 | 390 portrait, 844 landscape, tablet 768; VI/EN và 150% chữ không overflow; rà soát ảnh để phát hiện chữ bị ép dù không overflow | experience E2E + ảnh |
| UX-T04 | Hủy rời/đổi phiên giữ session; cargo rỗng có gợi ý; disconnect khóa điều khiển; retry settlement không grant hai lần | experience/mission/multiplayer regression |

Chi tiết và giới hạn trong [UX review](../UX_REVIEW.md). Không nâng các bằng
chứng automation thành chứng nhận thiết bị/accessibility hoặc playtest người thật.

## Modular architecture — 19/12/2026

| ID | Acceptance | Bằng chứng |
| --- | --- | --- |
| MOD-01 | Không runtime circular dependency trong source production; type-only imports không tạo false positive | lint/check-boundaries; dependency-graph Node tests |
| MOD-02 | Event theo phiên, ordered notices không mất khi cùng tick, một terminal receipt; unsubscribe/destroy idempotent | core lifecycle/event tests; LiteRun/LiteAudioPresenter tests |
| MOD-03 | Partial init/abort/replay giải phóng resources; late attach/frame/UI command không cập nhật sau destroy | LiteSession/SceneManager tests; Lite E2E |
| MOD-04 | Shared fixture transforms khớp collider; config lite-1 cũ parse ra baseline, seed/luật/custody không đổi | LiteWorld/LiteSession/content tests; content:lite:check; Lite gameplay regression |
| MOD-05 | Mute ở Lite sau menu opt-in giữ qua key/click/pause/replay; economy theo hash/back/forward/reload/exit | architecture.spec.ts và audio unit tests |

Không thay gate hiệu năng, thiết bị thật, playtest hoặc authority của LITE/P0/P1.


## Game session lifecycle — 20/12/2026

| ID | Acceptance | Bằng chứng |
| --- | --- | --- |
| SES-01 | Chỉ transition hợp lệ; pause/resume khôi phục đúng READY/PLAYING/EXTRACTING; RESULT/ERROR không resume | SessionLifecycle tests |
| SES-02 | Chặn load trùng giữa Lite và sandbox, kể cả preload pending; abort/load lỗi trả lease; callback cũ không giải phóng lease phiên mới | LiteSession/SceneManager/SessionLifecycle tests |
| SES-03 | Replay reset player, ghost, inventory/custody, timer và mission/result; không sửa profile/save | LiteSession/SceneManager tests; Lite replay và architecture E2E |
| SES-04 | Blur/tab ẩn pause ngay, trở lại không tự resume; resize reset input, Canvas tự cập nhật kích thước | SessionLifecycle tests; lite-game E2E |
| SES-05 | Abort/ERROR/replay/exit dọn resources/listeners/audio; callback sau destroy không chạy, result không nhân đôi | LiteSession/SceneManager/SessionLifecycle tests; lite-game/engine E2E |

Phạm vi và cách kiểm tra tại [Session lifecycle](../SESSION_LIFECYCLE.md).
Không thay multiplayer authority hoặc nghiệm thu thiết bị thật.

## Hướng dẫn Lite và tạo hình ma — 23/12/2026

| ID | Acceptance | Bằng chứng |
| --- | --- | --- |
| LITE-11 | Hướng dẫn ba bước mở bằng Cách chơi/Đọc hướng dẫn trước khi bắt đầu; đóng trả focus về nút mở; Cách chơi trong lượt pause clock và trả focus khi đóng; VI/EN/phím đã đổi áp dụng thật; gợi ý theo pickup, nguy hiểm, túi và quota | liteGuidance unit tests; lite-game E2E gồm pickup/rút lui và remap |
| VIS-07 | Linh thể có thân áo liên tục/vạt rách, mặt/hốc mắt và tay dài; mặt đúng heading, pose cảnh báo đọc được không cần bloom; pause/reduced-motion giữ cue | Kiểm tra Chromium tại /#visuals và Lite; model vẫn là procedural prototype cần artist/player review |
| VIS-08 | Mặt sculpt, tay năm ngón và cowl nhiều lớp; mesh/UV/normal hữu hạn, map màu/bump tái tạo xác định, Low giảm mesh/map; cận cảnh có pose/pause/captured và quay về phòng được | spiritGeometry tests; visual-quality E2E; ảnh Chromium. Cần người dùng đánh giá thẩm mỹ, chưa nghiệm thu chất lượng tương đương game tham chiếu |
| VIS-09 | Ma 2D luôn hướng camera, có hàng ảnh lơ lửng/truy đuổi, PNG alpha thật, UV không lấy nhầm cell; pause/reduced motion/captured hoạt động; vị trí/sát thương vẫn từ AI | spiritSprite tests; visual-quality E2E decode RGBA và pause/captured; Lite/GhostSession regression. Giới hạn một atlas, không có góc lưng riêng |

## Bản MVP web solo — 24/12/2026

| ID | Acceptance | Bằng chứng |
| --- | --- | --- |
| LITE-12 | Production Lite chạy qua static HTTP không backend; hash cũ không mở station/lab; settings/remap dùng chung trước và trong lượt, lưu qua reload; thắng/rút sớm/replay giữ luật cũ và ba lượt không mang state cũ | playwright.lite.config.ts: gameplay/seed suites và tests/lite/mvp.spec.ts; báo cáo docs/testing/sprint-02/README.md. Chỉ Chromium desktop, chưa mobile thật/co-op |

| LITE-13 | Sảnh đổi outfit cùng kit thật, % noise/ô/kg lấy config; vào lượt dùng đúng kit; prompt metadata chỉ có cho pickup trong reach/LOS và custody world, detached, mất khi nhặt; guide modal/focus và HUD VI/EN không tràn ngang | LiteRun metadata test; lite-game E2E kit EN, remap/pickup, guide/pause, viewport hẹp; ảnh Chromium. Art prototype, chưa thẩm mỹ được người dùng duyệt hoặc QA mobile thật |
