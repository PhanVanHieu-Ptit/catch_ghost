# Ma trận kiểm thử Dạ Hành

Ngày kiểm tra: **16/12/2026**, Asia/Ho_Chi_Minh. Kết quả từng lần chạy ở
[báo cáo QA](QA_REPORT.md). Đây là phạm vi kiểm thử mã hiện có, không nghiệm
thu toàn bộ roadmap hoặc xác nhận các lab đã ghép thành full mission 3D.

## Hiện trạng và cách đọc

Repo có simulation domain, Rapier sandbox, map generator/debug viewer,
Artifact/Ghost/Capture/Anomaly/Inventory labs, mission theo node, hub solo,
progression, IndexedDB và PostgreSQL economy tùy chọn. Colyseus/WebSocket
có room thật, 1–4 người, replication và reconnect. Chưa có full map Rapier
co-op nối tất cả các lab, shared persistent base, Redis nhiều process hoặc
account progression hợp nhất. Các ranh giới trong tài liệu hệ thống vẫn áp dụng.

Các ô bên dưới chỉ tới test thực thi, không có nghĩa mọi tổ hợp đã được chứng
minh. `—` là chưa có bài phù hợp hoặc không có surface trong runtime hiện tại.
U = logic độc lập; I = phối hợp các thành phần thật; E = browser production;
N = nhiều actor/server authority. Integration dùng Rapier/Colyseus/PostgreSQL
thật được phân biệt với fixture/in-memory port trong test domain.

Đường dẫn rút gọn: `client` = `apps/client/src`, `server` = `apps/server/src`,
`core` = `packages/game-core/src`, `e2e` = `tests/e2e`. Tất cả tương đối từ repo root.

## Module × unit / integration / E2E / multiplayer

| Module            | U                                                                                    | I                                                                                             | E                                                                          | N                                                                                                |
| ----------------- | ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Player Controller | `core/player.test.ts`, `client/input/InputManager.test.ts`                           | `client/physics/PlayerMotor.test.ts`, `PhysicsWorld.test.ts`                                  | `e2e/engine.spec.ts`, `experience.spec.ts`                                 | `tests/network/synchronization.test.ts`: input/pose/epoch                                        |
| Interaction       | `core/interaction.test.ts`                                                           | `client/physics/Objects.test.ts`: LOS/custody/carry                                           | `e2e/engine.spec.ts`                                                       | `server/multiplayer/CooperativeInteractions.test.ts`, `server/rooms/MultiplayerRoom.test.ts`     |
| Physics           | `core/engine.test.ts`                                                                | `client/physics/PhysicsWorld.test.ts`, `ArtifactPhysics.test.ts`, `MapCollisionWorld.test.ts` | `e2e/engine.spec.ts`                                                       | Pair custody trong room; **chưa full Rapier online**                                             |
| Map Generation    | `client/runtime/MapSystem.test.ts`, `core/map/navigation.test.ts`                    | `client/physics/MapCollisionWorld.test.ts`: 30 seed                                           | `e2e/map-system.spec.ts`                                                   | —: generated map chưa nối room gameplay                                                          |
| Artifact System   | `client/runtime/ArtifactSystem.test.ts`                                              | `ArtifactSession.test.ts`, `client/physics/ArtifactPhysics.test.ts`                           | `e2e/artifact-system.spec.ts`                                              | Custody/version trong `tests/network/synchronization.test.ts`; chưa mọi artifact behavior online |
| Ghost AI          | `client/runtime/GhostSystem.test.ts`                                                 | `GhostSession.test.ts`, network server world                                                  | `e2e/ghost-system.spec.ts`                                                 | `tests/network/synchronization.test.ts`: server AI                                               |
| Capture System    | `client/runtime/ResonanceSystem.test.ts`                                             | `server/rooms/CaptureRoom.test.ts`, mission core                                              | `e2e/capture-system.spec.ts`                                               | Primary/helper/disconnect và server seal                                                         |
| Inventory         | `core/inventory.test.ts`, `client/runtime/InventorySystem.test.ts`                   | `server/rooms/InventoryRoom.test.ts`                                                          | `e2e/inventory-system.spec.ts`                                             | 4 clients, race, revision, transfer, cleanup                                                     |
| Anomaly System    | `core/anomaly.test.ts`                                                               | `client/runtime/AnomalySession.test.ts`, Ghost/Artifact sessions                              | `e2e/anomaly-system.spec.ts`                                               | `tests/network/synchronization.test.ts`: authoritative meter/world                               |
| Missions          | `client/runtime/MissionSystem.test.ts`                                               | `server/rooms/MissionRoom.test.ts`, `CharacterMission.test.ts`                                | `e2e/mission-system.spec.ts`, `story-system.spec.ts`                       | Lobby/load gates, frozen roster, disconnect                                                      |
| Extraction        | `client/runtime/MissionSystem.test.ts`                                               | Cargo → capture → escrow → launch trong network test                                          | `e2e/mission-system.spec.ts`                                               | Partial extraction, rescue, deadline, reconnect                                                  |
| Rewards           | `client/runtime/EconomySystem.test.ts`, `MissionSystem.test.ts`                      | `server/persistence/PostgresEconomy.test.ts`: atomic roster/retry/restart                     | `e2e/mission-system.spec.ts`, `economy-system.spec.ts`                     | Replay/duplicate grants, DB before Settlement                                                    |
| Progression       | `client/runtime/CharacterSystem.test.ts`, `StorySystem.test.ts`                      | `CharacterProgression.test.ts`, `CharacterMission.test.ts`                                    | `e2e/character-system.spec.ts`, `story-system.spec.ts`                     | Session profiles; **chưa durable account XP**                                                    |
| Base Hub          | `client/runtime/BaseSystem.test.ts`                                                  | `BaseSession.test.ts`, `BaseController.test.ts`                                               | `e2e/base-system.spec.ts`                                                  | Invite room thật; **chưa shared base**                                                           |
| Persistence       | `client/persistence/SaveGameService.test.ts`, `client/runtime/EconomySystem.test.ts` | PostgreSQL transaction/journal/locking; service transaction fixture                           | `e2e/persistence-safety.spec.ts`, `economy-system.spec.ts`: IndexedDB thật | 2 tab IndexedDB + SQL racing purchases/settlement                                                |
| Networking        | `client/config/env.test.ts`, protocol schemas, `SessionManager.test.ts`              | `server/server.test.ts`, `server/rooms/*Room.test.ts`                                         | `e2e/multiplayer.spec.ts`, `foundation.spec.ts`                            | `tests/network/synchronization.test.ts`, real sockets và multi-context browsers                  |

## Tám loại kiểm thử và tiêu chí

| Loại               | Phạm vi / oracle                                                                                                              | Bằng chứng / giới hạn                                                                                                                                                                                                                              |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit               | Timestep, FSM, quyền, quantity, custody, revision, reward invariants                                                          | Vitest toàn workspace; fixture ports không thay kiểm chứng transport/storage thật                                                                                                                                                                  |
| Integration        | Rapier collisions; Colyseus lifecycle; SQL commit/rollback, locks, journal/restart                                            | `PhysicsWorld/Objects/MapCollisionWorld`, room tests, `PostgresEconomy.test.ts`; PostgreSQL cần biến môi trường riêng                                                                                                                              |
| End-to-end         | Intent UI → runtime → kết quả thật, VI/EN, reload/retry                                                                       | Toàn bộ `tests/e2e/*.spec.ts`, production build; Chromium desktop và touch emulation                                                                                                                                                               |
| Multiplayer        | 1–4 peers, tranh chấp, authority, reconnect/epochs, stale/delta/resync                                                        | Real WebSockets + seeded application-datagram impairment; không giả định TCP tự bỏ packet                                                                                                                                                          |
| Performance        | Simulation/AI/snapshot 1 và 4 người; render/lifecycle/budgets; CPU 4× + resize                                                | `apps/server/tools/performance-simulation.mjs`, `tools/performance-audit.mjs`, `tools/performance-soak.mjs`, `e2e/performance.spec.ts`; báo số đo, không tự gọi pass FPS trên máy yếu                                                              |
| Content validation | ID/reference/VI-EN, schema, tuning snapshot, provenance và GLB/glTF                                                           | `tests/content/packs.test.ts`, `packages/content/src/*.test.ts`, `content:*:check`, `assets:visual:check`; pack data/map blockout chưa là mission world                                                                                            |
| Save migration     | Economy v1 → v2 bảo toàn số dư, không starter lại; unknown version không overwrite; backup/corruption/atomic failure          | `SaveGameService.test.ts`: 64 wallets seeded; `e2e/persistence-safety.spec.ts`: IndexedDB thật; `PostgresEconomy.test.ts`: unknown content version; Character/Base/Story có roundtrip/reject nhưng không tuyên bố có legacy migration chưa tồn tại |
| Accessibility      | Focus trap/restore, keyboard/gamepad/touch, motion/contrast/text 150%, captions/visual audio cues, labels, volume/sensitivity | `design-system.spec.ts`, `experience.spec.ts`, `audio-system.spec.ts`, module E2E; chưa chứng nhận WCAG, screen reader hoặc đo contrast mọi screen                                                                                                 |

Performance không có benchmark riêng cho từng module UI nhỏ. Save migration
không áp dụng cho world/physics/network frames vì chúng không được persist.
Accessibility áp dụng cho surface UI và cue, không cho hàm domain thuần.

## Edge-case matrix

| ID      | Trường hợp / invariant                                                                            | Bài chạy và mức bao phủ                                                                                                                                  |
| ------- | ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| EDGE-01 | Người chơi bị kẹt: không đứng dậy xuyên beam, stair/wall chặn đúng, cửa mở lại khi có người/cargo | `PlayerMotor.test.ts`, `PhysicsWorld.test.ts`, `Objects.test.ts`; **chưa có recovery tổng quát cho player chôn trong geometry hoặc rơi void**            |
| EDGE-02 | Vật phẩm rơi khỏi map: trả cùng ID/integrity, socket occupied thì chờ, không auto-extract         | `Objects.test.ts`, `ArtifactPhysics.test.ts`                                                                                                             |
| EDGE-03 | Map không có đường: reject graph/shortcut; retry hữu hạn → fallback validated hoặc abort          | `MapSystem.test.ts`: 1.000 seed + mutations/impossible kit; 30 seed Rapier clearance                                                                     |
| EDGE-04 | Ghost AI kẹt trạng thái/target unreachable: nav timeout, không warp, cleanup lease                | `GhostSystem.test.ts`: unreachable investigation, memory/windup/capture/dispose                                                                          |
| EDGE-05 | Capture không kết thúc: timeout release, cooldown, invalid grace/decay, disconnect, box reject    | `ResonanceSystem.test.ts`, `CaptureRoom.test.ts`                                                                                                         |
| EDGE-06 | Duplicate rewards: retry/replay/restart chỉ một receipt, không chi hai lần                        | `EconomySystem.test.ts`, `MissionSystem.test.ts`, `PostgresEconomy.test.ts`                                                                              |
| EDGE-07 | Save invalid/unknown version: reject/backup/quarantine, không silent reset/downgrade              | `SaveGameService.test.ts`, `EconomySystem.test.ts`, `PostgresEconomy.test.ts`, `persistence-safety.spec.ts`                                              |
| EDGE-08 | Mất kết nối: drop custody/release channels, authoritative state giữ nguyên                        | Real room tests; `synchronization.test.ts`; browser network failure/retry                                                                                |
| EDGE-09 | Reconnect giữa trận: cùng actor, kit/battery/token/epoch/quota, không thêm reward                 | `MultiplayerRoom.test.ts`, `MissionSystem.test.ts`, `multiplayer.spec.ts`, DB wallet E2E                                                                 |
| EDGE-10 | Hai người tương tác: một owner/commit; stale/revision reject nguyên transaction                   | `Objects.test.ts`, inventory/capture/mission room tests, seeded network tests                                                                            |
| EDGE-11 | Chuyển tab/focus: không giữ phím di chuyển, pause solo, không xử lý backlog khổng lồ              | `InputManager.test.ts`, `engine.spec.ts` blur/pointer loss; `performance.spec.ts` visibility event tổng hợp; **native OS tab suspension còn cần manual** |
| EDGE-12 | Resize/orientation: không reset physics/pose, controls trong viewport                             | `performance.spec.ts`: resize 390×844 → 844×390 → 1280×800 ngay trong phiên; responsive/touch E2E                                                        |
| EDGE-13 | Thiết bị yếu: low preset, CPU throttle 4×, movement tiếp tục, không pageerror                     | `performance.spec.ts`; render audit low + cleanup soak. **Không thay máy Android/iOS/GPU yếu thật hoặc thermal/long-session QA**                         |

## Seed, log và tái hiện

- Maps: `station-suite-0` … `station-suite-999`; physics map:
  `rapier-map-0` … `rapier-map-29`. Failure assertion in seed/edge ID; generator
  lưu descriptor gồm value/algorithmVersion/kitId/kitVersion.
- Network impairment: seed **12345, 2042, 13**, mỗi seed chạy 4 profile
  RTT **0/100/200/400 ms**, jitter tới **100 ms**, application loss và duplicate
  tới **10%**, 4 peers. Tên test in seed/profile; PRNG reset mỗi scenario.
- Save migration: seed **qa-save-migration-2042**, stream **wallets**, kit
  `qa-save` version `1`, 64 ví; assertion in seed/index. IDB E2E dùng legacy
  fixture cố định `{credits:137,research:2042,materials:13}`.
- E2E không cố định UUID/session/capability bảo mật; random gameplay phụ thuộc
  seed của simulation. Không thay crypto token bằng seeded random.

Chạy lại các ca ưu tiên:

```sh
pnpm build:runtime
pnpm exec vitest run apps/client/src/persistence/SaveGameService.test.ts
pnpm exec vitest run tests/network/synchronization.test.ts -t 'seed 2042'
pnpm exec vitest run apps/client/src/runtime/MapSystem.test.ts
# URL chỉ trỏ PostgreSQL test; suite tạo/xóa schema biệt lập.
ECONOMY_TEST_DATABASE_URL=postgresql://USER@127.0.0.1:PORT/TEST_DB pnpm test
pnpm build
ECONOMY_E2E_DATABASE_URL=postgresql://USER@127.0.0.1:PORT/TEST_DB pnpm exec playwright test --workers=2
node apps/server/tools/performance-simulation.mjs qa-local
# Cần server + preview đang chạy độc lập cho hai lệnh sau.
node tools/performance-audit.mjs --phase=qa-local --scenes=prototype,ghosts,base --qualities=low --seconds=6
node tools/performance-soak.mjs --phase=qa-local --rounds=3 --quality=low
```

Playwright giữ trace khi fail. Khi báo bug, ghi seed/descriptor, commit + working
tree, command, version Node/browser/DB, role/roster, input sequence, profile mạng,
viewport/preset và expected/actual; không ghi capability/account token.

## Phân loại và thứ tự xử lý

| Severity | Điều kiện                                                                                                                    | Ưu tiên                                           |
| -------- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| Critical | Mất dữ liệu không khôi phục, server/process crash diện rộng, khai thác reward/authority nghiêm trọng                         | Chặn phát hành, tái hiện + test hồi quy trước sửa |
| High     | Có thể rollback dữ liệu, desync/custody sai, deadlock capture/extraction hoặc chặn primary không có cách hồi phục trong trận | Xử lý trước lỗi UI/performance thông thường       |
| Medium   | Luồng có workaround, performance/resize/accessibility ảnh hưởng đáng kể nhưng còn hoàn thành được                            | Sau nhóm dữ liệu/crash/desync/mission             |
| Low      | Copy/layout/diagnostic nhỏ, không thay kết quả hoặc quyền                                                                    | Sau các nhóm trên                                 |

Phân biệt bug đã tái hiện, lỗi harness/môi trường, và khoảng trống chưa kiểm
chứng. Một test skipped hoặc thiếu implementation không được tính là pass.
