# Kiến trúc modular game

**Nhịp chơi 28/12/2026:** [Mission operation 2D](MINI_GAME_2D_PRESSURE.md) thuộc MiniRun: kiểm evidence, channel có hủy, alarm và deadline; MiniSession truyền chapter data, MiniOperationHud chỉ đọc snapshot, MiniScene vẽ marker qua ref. Không thêm clock UI, dependency hoặc service.

**Truyện 2D 27/12/2026:** [Contract](MINI_GAME_2D_STORY.md) tách catalog Zod, MiniStoryRun/progression pure, MiniSession snapshot và MiniStoryStore local persistence; UI nhật ký chỉ gửi lệnh. Một ga/sáu hồ sơ, không ghép story mode node cũ vào map hoặc tiến trình account.

**Runtime 27/12/2026:** Entry mặc định dùng [mini-game 2D](MINI_GAME_2D.md). MiniRun thuần trong game-core, config Zod tại content, MiniCollisionWorld adapter Rapier, MiniSession sở hữu clock/input/audio/world, MiniScene orthographic chia sẻ ba texture, UI snapshot Zustand. Không đổi dependency stack; 3D cũ giữ ở `/#lite3d` trong full build.

Presentation 26/12/2026: [Nightshift art slice](NIGHTSHIFT_ART_SLICE.md) dùng
ModelPipeline load GLB theo owner; InvestigatorPresentation sở hữu mixer và
facial bindings; disposeModel giải phóng cả skeleton/bone texture có dedup.
ArchiveLighting dùng chung ánh sáng nền/key cho Lite và field preview.
TicketOfficeDetails chỉ dress geometry thật; không thêm world/collider hoặc
quyền gameplay. UI chọn góc/pose/expression không tạo session hoặc progression.

Cập nhật **19/12/2026**, dựa trên [audit hiện trạng](audit/current-state.md) và
[ma trận tái sử dụng](audit/reuse-matrix.md). Đây là mô tả code đang có; các mục
chưa tích hợp trong audit vẫn giữ phạm vi đó. Giữ React/TypeScript strict/Vite,
Three.js/R3F/Drei, Rapier, Zustand và Colyseus; không thêm dependency hoặc ECS.

Web Lite là vòng chơi solo 3D khép kín ở mức prototype. Các lab, mission theo
node, căn cứ, economy, story và co-op chamber tiếp tục có entry và test riêng.
Refactor không ghép chúng thành một full-map multiplayer hoặc nghiệm thu P0/P1.
[Roadmap](ROADMAP.md) là kế hoạch tiếp theo, không phải danh sách tính năng đã có.

Entry 22/12/2026: `/` và `/#lite` mở chuẩn bị/lượt solo trực tiếp; `/#station`
giữ bàn trực và công cụ cũ. `navigation/routes.ts` sở hữu hai entry, back/forward
và deep link. Preview kho không tạo session hoặc quyền gameplay. Từ 25/12, chân dung nhân viên có idle bằng refs; reduced motion giữ tĩnh. ArchiveShell/Surfaces/Relic chỉ sở hữu presentation. LitePrompt.item cung cấp metadata detached sau cùng kiểm tra reach/LOS/custody để HUD không đọc state mutable của renderer.

Sprint 2 — 24/12/2026: `pnpm build:lite` dùng Vite mode `lite`, xuất `dist/lite/`
ở root repository. Bootstrap lazy-load `app/LiteApp.tsx` thay `app/App.tsx`;
giữ AudioRoot/VisualPreferences/ErrorBoundary và cùng LiteGame/LiteSession/core.
LiteApp không ghép route station/lab, health check hoặc controller tiến trình;
mọi hash mở cùng game solo. LiteGame chỉ hiện nút về trạm khi có callback `onExit`.
`LiteSettings` dùng chung controls/preferences thật ở chuẩn bị và pause.
`pnpm build` vẫn xuất bản full/dev vào `apps/client/dist/`; không fork luật/config
hoặc thay save keys. Playwright Lite chỉ khởi động static preview, dùng lại
gameplay/seed tests và thêm entry/settings/replay acceptance.

## Trách nhiệm và vị trí module

Nhóm là ranh giới trách nhiệm; không yêu cầu mỗi nhóm thành một package hay
thư mục mới. Giữ module đang hoạt động khi đã đáp ứng ranh giới tương đương.

| Nhóm           | Module thực tế                                                                                                   | Trách nhiệm                                                                                             |
| -------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Core           | `packages/game-core/src/core/{loop,events,lifecycle}.ts`                                                         | Fixed timestep/interpolation, event bus có kiểu, ownership/cleanup; không DOM/GPU/timer                 |
| Entities       | `game-core/src/engine.ts`, `player.ts`, `ghosts/`, `artifacts/`, `objects.ts`                                    | Registry, player motor, ghost/item state và interactive objects; giữ API của hệ thống cũ                |
| Systems        | `game-core/src/{interaction,inventory,missions,mission-settlement,economy}.ts`, `ghosts/`, `lite/run.ts`         | Luật movement, interaction, inventory, mission, custody, scoring/settlement; collision qua physics port |
| World          | `game-core/src/map/`, `lite/{layout,fixtures}.ts`; `client/src/world/LiteWorld.ts`                               | Map/nav/spawn seeded, transforms fixture dùng chung, chuyển world operations sang Rapier                |
| Scenes         | `client/src/main.tsx`, `app/App.tsx`, `navigation/`, `runtime/{SceneManager,LiteSession}.ts`, `app/LiteGame.tsx` | Boot, route, preload, gameplay, recovery và results; các stage hiện có, không thêm scene framework      |
| UI             | `packages/ui`, `client/src/ui/`, các screen/panel trong `app/`                                                   | Menu/HUD/inventory/settings/i18n, gửi command và đọc snapshot; không chạy luật game theo frame          |
| Content        | `packages/content/src/`                                                                                          | Character/ghost/artifact/map/tuning được schema validate; packs opt-in giữ export riêng                 |
| Infrastructure | `client/src/{physics,input,audio,networking,persistence}`; `server/src/{persistence,security}`                   | Rapier/Web Audio/device/storage/transport adapters và tài nguyên nền tảng                               |

Đường dẫn rút gọn trong bảng: `game-core` thuộc `packages/`, `client` và `server`
thuộc `apps/`. Rendering vẫn ở `client/src/rendering/`: camera, model, ánh sáng,
GPU lifecycle và interpolation. Module này không sở hữu reward, custody hoặc luật
interaction. `runtime/` là composition root cho adapter; `app/` ghép UI với runtime.

## Chiều phụ thuộc và kiểm tra vòng

| Workspace             | Workspace dependency cho phép                      |
| --------------------- | -------------------------------------------------- |
| `shared`              | Không                                              |
| `game-core`           | `shared`                                           |
| `content`, `protocol` | `shared`                                           |
| `ui`                  | Không; React peer                                  |
| `client`              | `shared`, `game-core`, `content`, `protocol`, `ui` |
| `server`              | `shared`, `game-core`, `content`, `protocol`       |

Packages thuần domain không import React, Three, DOM, database hoặc transport.
Dùng public exports; không import chéo workspace bằng đường dẫn source/dist.

`pnpm lint` chạy ESLint và `tools/check-boundaries.mjs`. Gate đọc AST TypeScript,
kiểm manifest/public exports, chiều layer và strongly connected components của
import runtime trong source production: import/export trực tiếp, barrel,
`import()`/`require()` với chuỗi literal. Resolve cả `.js` sang source `.ts/.tsx`,
alias `@/` và workspace exports. Type-only imports được xóa khi build nên không
bị coi là vòng khởi tạo; imports động dùng biểu thức, third-party internals và
các test harness không thuộc đồ thị runtime này.

Vòng đã loại bỏ: `game-core/index.ts → engine.ts → index.ts`. Clock nay nằm trong
`core/loop.ts`; implementation không quay lại barrel. Export công khai
`@da-hanh/game-core` và direct export `GameLoop` từ `engine.ts` vẫn tương thích.

Client layer gates bảo vệ renderer/physics/input/networking/UI như trước, bổ
sung `world` không import UI/app/input/rendering/networking, `runtime` không
import UI/app và `contracts` chỉ dùng type-only imports. `app` và `navigation`
được phép nối các screen và adapter; gate không thay code review về coupling.

## Luồng Lite và UI contract

```mermaid
flowchart TD
  Boot[main.tsx / App] --> Routes[navigation · route descriptor]
  Routes --> UI[LiteGame · preparation / HUD / result]
  UI -->|load / commands| Session[LiteSession · owner]
  Session -->|10 Hz mặc định| Store[LiteView · Zustand read model]
  Store --> UI
  Session --> Run[LiteRun · solo authority]
  Session --> Loop[core/loop · 30 Hz mặc định]
  Loop --> Run
  Session --> Input[InputManager]
  Session --> World[LiteWorldAdapter]
  World --> Physics[PhysicsWorld · Rapier]
  Session --> Renderer[LiteScene · readonly refs]
  Fixtures[layout / fixtures · seeded data] --> Run
  Fixtures --> World
  Fixtures --> Renderer
  Run -->|typed notices| Presenter[LiteAudioPresenter]
  Presenter --> Audio[audio/AudioManager]
```

`client/src/contracts/LiteSession.ts` cung cấp hai bề mặt:

- `LiteSessionController`: store chỉ có read/subscribe, command drop/confirm/abandon,
  pause/audio, input controls hẹp và lifecycle. HUD dùng `seed`, `kit`, `config`,
  `maxStamina`, không truy cập `run`, motor, physics hoặc audio graph để sửa state.
- `LiteSceneState`: stable read references cho registry, pose, camera motion,
  loot/ghost và fixtures. Renderer không nhận `LiteRun`/`PlayerController` đầy đủ,
  không gọi command, không dùng React state setter cho vị trí theo frame.

Composition root vẫn import concrete `LiteSession` để load/dispose; các property
cũ `run`, `motor`, `physics`, `audio`, `store` còn dùng cho lab/integration harness.
Readonly ở contract là ranh giới TypeScript, không deep-freeze world mỗi frame.
UI chỉ nhận snapshot ở cadence cấu hình hoặc sau command/result.

`createLiteLayout` chỉ chạy một lần mỗi LiteSession; cùng layout được truyền
cho LiteRun qua đối số tùy chọn. Consumer cũ gọi constructor sáu đối số vẫn tự
sinh layout. Không cache mutable loot/custody giữa hai lượt. `createLiteFixtures`
tạo transforms/size cho geometry, loot, hiding marker, switch, exit và player;
Rapier và renderer dùng cùng fixture. Cửa và collider bỏ/đặt loot do
`LiteWorldAdapter` cập nhật, LOS/movement/AI vẫn dùng cùng một world Rapier.

## Event và data contract

`core/events.ts` là event bus đồng bộ **theo phiên**, không singleton, không queue
hay lịch sử tăng vô hạn. Subscription trả hàm unsubscribe idempotent; subscriber
thêm trong dispatch bắt đầu từ event kế tiếp; subscriber đã hủy không được gọi.
Destroy xóa mọi listener. Lỗi consumer truyền lên caller, không bị âm thầm nuốt.

`game-core/src/lite/contracts.ts` là local event contract v1:

| Event      | Payload                               | Semantics                                                                                                  |
| ---------- | ------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `notice`   | `runId`, `sequence`, `time`, `notice` | Frozen envelope; sequence tăng trong một run, time là simulation seconds; mỗi notice đều phát dù cùng tick |
| `finished` | `LiteResult`                          | Receipt frozen cùng items; chỉ phát một lần sau khi custody/phase đã commit                                |

`notice/eventId` trong snapshot vẫn giữ tương thích cho HUD cũ. Audio presenter
subscribe notices thay vì chỉ đọc notice cuối tick, nên không mất cue khi một
tick có nhiều event. Audio/VFX chỉ trình bày, không sinh gameplay noise/damage
hoặc reward. Không dùng local bus làm giao thức network hoặc durable event log;
protocol/DTO versioned và validation vẫn ở `packages/protocol`/server.

## Lifecycle và sở hữu tài nguyên

`SessionLifecycle` dùng Zustand vanilla hiện có để quản lý transition và lease
dùng chung cho `LiteSession`/`SceneManager`. Luồng cụ thể, suspension và acceptance
ở [Game session lifecycle](SESSION_LIFECYCLE.md). State/profile bền vững độc lập.

| Giai đoạn          | API và hành vi                                                                                                                                                        |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Initialize/preload | `LiteSession.load(signal)` và `SceneManager.load(...)` kiểm abort trước tải và sau await; sandbox còn kiểm sau progress callback. Lỗi init giải phóng phần đã acquire |
| Attach/start       | `attach(canvas)` nối input; Lite bắt đầu run khi canvas sẵn sàng, attach lặp không restart run                                                                        |
| Update             | `tick(delta)` gọi GameLoop có fixed-step/catch-up bound; physics/motor rồi authority, presentation và HUD cadence; renderer dùng interpolation alpha                  |
| Pause/resume       | Reset phần thời gian dư, disable/reset input và scene-suspend audio; không bắt simulation đuổi thời gian đã pause                                                     |
| Destroy            | `dispose()` idempotent; GameLoop không chạy callback muộn và không thể resume sau dispose. Attach/command/pause của hai session bỏ qua sau dispose                    |

`ResourceScope` được dùng bởi **LiteSession và sandbox SceneManager**: acquire
resource theo dependency order, cleanup theo thứ tự ngược. Loop/presenter đóng
trước run/simulation, simulation trước physics, rồi registry/assets/input/audio.
Scope vẫn chạy các cleanup còn lại khi một cleanup throw, sau đó ném
`AggregateError`; resource acquire sau destroy được dispose ngay. ResourceScope
không tự tạo timer hoặc sở hữu tài nguyên ngoài session. Các controller/lab khác
giữ lifecycle riêng đã có; không gom chúng vào một UniversalSession.

AbortSignal vẫn có hiệu lực sau khi load hoàn tất. UI effect sở hữu AbortController và dispose session khi unmount/replay/failure;
kết quả tải muộn bị bỏ và dispose. Renderer sở hữu GPU resources/listeners;
physics sở hữu/free world/KCC; input tháo listeners; audio đóng context và voices;
network adapter đóng socket/timer/subscription. Luồng boot/preload/gameplay/result
sử dụng các component/stage hiện có, không dựng scene giả để đủ tên thư mục.

## Configuration và tương thích

Nguồn Lite là `packages/content/src/lite.default.json`, parse qua `liteConfigSchema`.
Bản mirror/schema trong `docs/design/config/lite.*` sinh bằng
`pnpm content:lite:sync`, kiểm drift bằng `pnpm content:lite:check`.

- `runtime`: `maxCatchupSteps=5`, `hudHz=10`; simulation giữ `fixedStepHz=30`.
- `world`: door lift/clearance, drop height, loot/hiding/switch/exit sizes và
  switch offset có tên. Fixture builder, world adapter, core drop và renderer
  đọc cùng nguồn; giữ nguyên các giá trị trước refactor.
- Các schema default cho hai nhóm mới chấp nhận config `lite-1` cũ thiếu chúng.
  Giữ `version=lite-1` và thứ tự RNG để seed không đổi placement/spawn/door;
  không sửa key save, protocol version, reward hoặc balance các hệ khác.
- Constants số học, epsilon và trang trí renderer không trở thành tuning gameplay.
  Đây không phải generic runtime loader cho toàn bộ proposal JSON của GDD.

`audio/AudioManager.ts` nay sở hữu Web Audio implementation;
`rendering/AudioManager.ts` re-export tương thích. Menu và Lite dùng chung
`setAudioEnabled`/`resumeAudio`; scene/visibility suspend không thay lựa chọn người
chơi. Mute ngăn global gesture tự bật lại (F-01), bao gồm replay.

`navigation/routes.ts` parse một route descriptor; `useAppNavigation` là owner của
push/replace/hashchange/popstate và cleanup listeners. Không giữ hàng loạt cờ
boolean cạnh tranh trong App. `#economy` theo hash/back/forward/exit (F-02), giữ
`#missions...`, `#map=...`, shell deep links và các lazy screen components.
`#map-viewer` mở lab với seed mặc định, không gửi một `map` query rỗng.
Shell vẫn dùng Zustand cho tabs/settings/preview; không thêm router dependency.

## Các hệ đang giữ lại và giới hạn

Mission/scoring/settlement: [Mission](MISSION_SYSTEM.md),
[Inventory](INVENTORY_SYSTEM.md), [Economy & persistence](ECONOMY_PERSISTENCE_SYSTEM.md).
Entity/AI/map: [Player](PLAYER_CONTROLLER.md), [Ghost AI](GHOST_AI_SYSTEM.md),
[Artifacts](ARTIFACT_SYSTEM.md), [Map](MAP_SYSTEM.md).
Co-op: [Multiplayer](MULTIPLAYER_SYSTEM.md),
[Cooperative gameplay](COOPERATIVE_GAMEPLAY_SYSTEM.md),
[security boundaries](SECURITY_THREAT_MODEL.md).

Server vẫn xác thực input/interaction/capture/extraction/rewards. Node/Colyseus
chamber theo node chưa phải map Lite/Rapier authoritative. PostgreSQL economy là
adapter tùy chọn; `nightshift` settlement vẫn trong RAM; chưa Redis multi-process,
Nginx/TLS deployment hoặc release Lite build profile riêng. Không đổi database,
network schema hoặc quyền authority trong đợt cải tổ này.

## Kiểm chứng

`pnpm check` gồm format, lint/boundaries/cycles, asset/config gates, typecheck,
Vitest/Node tests và production build. `pnpm test:e2e` dùng production preview và
server Colyseus thật; các test socket cần môi trường cho mở localhost. PostgreSQL
integration cần DB fixture thật; skip không phải bằng chứng pass.

Test bổ sung kiểm dispatch/unsubscribe/isolation, reverse cleanup và partial init,
stale frame/command, preload abort, seeded fixture parity/collider, config legacy
fallback, event/result idempotency, audio mute intent, và navigation. Browser
`tests/e2e/architecture.spec.ts` kiểm F-01/F-02 xuyên menu/scene/history/replay;
regression Lite, sandbox và các lab vẫn chạy trong suite hiện có.

Automation desktop/touch emulation không chứng nhận thiết bị mobile thật,
playtest balance, hiệu năng cả lượt hoặc release co-op. Bằng chứng chạy thực tế
của lần cải tổ nằm trong [báo cáo kiểm chứng](testing/2026-12-19/modular-architecture.md);
audit 18/12 giữ nguyên
như snapshot lịch sử, không sửa ngược các phát hiện cũ thành đã pass.
