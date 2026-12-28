# Roadmap cải tổ theo khả năng tái sử dụng — Web Lite

**Điều chỉnh nhịp chơi 28/12/2026:** [Xác minh và chạy thoát](MINI_GAME_2D_PRESSURE.md) nối truyện với một hành động tại hiện trường, báo động và hạn thoát. Sáu hồ sơ vẫn trên một map/cùng cơ chế, chưa có nhánh world theo lựa chọn. Cần review cảm giác chơi và độ khó từ người chơi thật, chưa đóng gate chất lượng/P0/P1.

**Mở rộng truyện 2D — 27/12/2026:** [Sáu hồ sơ Ga tàu số 0](MINI_GAME_2D_STORY.md) có nội dung VI/EN, manh mối từ nhặt đồ, radio, mở khóa tuần tự, quyết định và kết cục/local journal. Đây là tuyến truyện trên một map hiện có, chưa thêm map/NPC model/co-op; tiếp theo là review nhịp kể và playtest.

**Ưu tiên hiện hành 27/12/2026 — chuyển 2D:** [Mini-game 2D](MINI_GAME_2D.md) đã thay entry mặc định bằng ga vẽ tay, Mai Khuê, hai ma và vòng thu ba món/rút lui trong 180 giây. [Bằng chứng](testing/2026-12-27/mini2d.md) ghi kiểm tra thực chạy. Tiếp theo cần người dùng review hình ảnh/nhịp chơi và QA thiết bị thật trước khi mở rộng nhân vật/chương; không tiếp tục mặc định roadmap 3D hay coi campaign/co-op đã xong.

**Triển khai 26/12/2026 — phần kỹ thuật DH26-A/B:** Có model Mai Khuê skinned
GLB/12 clip/sáu biểu cảm, góc xem và ánh sáng hiện trường; Ma Chuông 3D và
tủ vé GLB/Low trong Lite, bảng giao ca trên world hiện có. [Hồ sơ triển khai](NIGHTSHIFT_ART_SLICE.md)
ghi phạm vi và giới hạn; [kiểm chứng](testing/2026-12-26/nightshift-slice.md)
ghi kết quả thực chạy. Chưa đóng gate mỹ thuật DH26-A/B, QA thiết bị thật
hoặc các mốc DH26-C–G; không tính art slice là sáu map/campaign/co-op đã xong.

**Yêu cầu 26/12/2026 — phác thảo toàn bộ trải nghiệm:** Chủ dự án xác nhận muốn
gần tinh thần game tham khảo ở tất cả khía cạnh, gồm đầy đủ nhân vật và truyện.
[Kế hoạch mới](plans/2026-12-26/README.md) bao quát bốn điều tra viên, NPC,
sáu chương/12 nhiệm vụ, brief 24 linh thể và storyboard. Thứ tự đề xuất:
khóa art direction → nhân vật/phòng mẫu trong engine → chương solo liền mạch
→ co-op cùng map → trạm/tiến trình → toàn mùa. Đây là kế hoạch tiền sản xuất,
chưa đổi runtime, tuning hoặc đánh dấu hoàn thành P0/P1; các ghi chú bên dưới
giữ ngày và phạm vi lịch sử của chúng.

**Phản hồi 25/12/2026:** Chủ dự án muốn gần hơn với game tham chiếu về nhân vật, cảnh 3D, UI và nhịp chơi. [Ready room/field presentation](LITE_GAMEPLAY.md#ready-room-và-field-presentation--25122026) là phần trình bày đã sửa; vẫn cần review thẩm mỹ/playtest. Đây chưa phải co-op cùng map. Hướng phát triển tiếp là ghép authoritative co-op với world Rapier hiện có, kiểm chứng hai người rồi bốn người, và làm content/character art theo đánh giá chơi thật. Các mục đó chưa triển khai trong đợt này và không được tính đã nghiệm thu.

**Ưu tiên hiện hành — 24/12/2026:** [Sprint 2 — MVP web solo chơi được](sprints/SPRINT_02.md).
Theo yêu cầu mới của chủ dự án, bàn giao vòng chơi và bản web trước; chỉ sửa
lỗi cản trở chơi, đóng gói tối thiểu và kiểm tra bản cuối. Tách build/dependency
sâu, tối ưu và benchmark dài hoãn sau MVP; không còn là gate Sprint 2.
Các giai đoạn cải tổ bên dưới giữ làm backlog dài hạn, không bắt buộc làm hết
để bàn giao MVP solo. MVP này chưa phải MVP co-op P1 trong GDD.
[Bàn giao Sprint 2](testing/sprint-02/README.md) ghi artifact và kết quả kiểm tra
thực tế; dùng báo cáo này để xác định trạng thái triển khai.

**Backlog Sprint 1:** [Kiểm chứng và ổn định vòng solo Lite](sprints/SPRINT_01.md)
gồm baseline, benchmark/soak Lite, regression, QA thiết bị thật, playtest và
sửa finding. [Báo cáo thực hiện 24/12/2026](testing/sprint-01/README.md) ghi kết
quả engineering web và phần playtest còn chờ; Android thật hoãn theo ưu tiên
web của người dùng. Dự kiến build Lite riêng trước đây được thu hẹp thành đóng
gói tối thiểu theo kế hoạch Sprint 2 hiện hành, qua `pnpm build:lite`.

**Đánh giá bổ sung 23/12/2026:** [Định hướng web lite](WEB_LITE_REASSESSMENT.md)
đối chiếu source `2d2f3e6` với yêu cầu tham khảo Tiểu Đội Quậy Ma. Một phần cải
tổ/entry đã có trong code; các phát biểu “chưa triển khai” và issue bên dưới là
baseline ngày 18/12, cần đối chiếu source thay vì dùng làm trạng thái hiện tại.
Tiếp tục kiểm chứng/đóng gói solo; co-op cùng map hai rồi bốn người là đề xuất
giai đoạn tiếp theo, chưa triển khai hoặc thêm vào gate L0–L5 từ đánh giá này.

Ngày: **18/12/2026**. Baseline mã: `bbd00763fa59c0f11549b26c4db54ea9f7b6f432`.
Đây là kế hoạch dựa trên [audit hiện trạng](audit/current-state.md) và
[ma trận 54 nhóm module](audit/reuse-matrix.md). **Chưa triển khai bất kỳ hạng mục
cải tổ nào**; không thay source, dependency, gameplay tuning hoặc save data trong
nhiệm vụ lập kế hoạch này.

Tên canonical là `docs/roadmap.md`. Trên filesystem không phân biệt hoa/thường,
tên này trùng `docs/ROADMAP.md` cũ; đã chuẩn hóa casing và cập nhật tham chiếu tài
liệu. Toàn bộ nội dung cũ được giữ nguyên trong phần **Lịch sử roadmap trước cải tổ**
ở cuối file, bao gồm các phát biểu trạng thái tại thời điểm cũ. Phần lịch sử không
là nguồn xác nhận hiện trạng; dùng audit và source để xác nhận.

## Mục tiêu và phạm vi

Giữ vòng chơi đã chạy: **chuẩn bị → khám phá map nhỏ → thu thập → tránh linh thể/
nấp → extraction → kết quả/replay**. Giữ TypeScript domain, Three/R3F/Drei,
Rapier, Zustand, React/Vite và workspace; tái sử dụng tối đa module/test/assets
có trách nhiệm tương ứng. Làm Lite dễ bảo trì, giảm dependency runtime không cần,
có số đo và có đường phát hành solo kiểm chứng được.

Không lấy co-op/account/base/campaign/full inventory/capture làm gate của Lite.
Giữ chúng trong full/dev profile để tiếp tục phát triển và làm regression harness.
Không gọi “chưa dùng trong Lite” là mã bỏ đi; không biến tách profile thành fork
source, copy config hoặc một engine thứ hai.

Các ràng buộc giữ xuyên mọi giai đoạn:

- `LiteRun` tiếp tục là một owner của clock/custody/terminal/result. Không gửi
  receipt solo để cấp phần thưởng online; không ghép terminal của mission/artifact lab.
- Cùng geometry/world Rapier cho movement, camera, interaction, LOS và AI segment.
  Spawn phải an toàn; pickup/drop/channel phải revalidate; seed và ID không đổi âm thầm.
- Giữ 30 Hz/max5 catch-up và HUD 10 Hz hiện tại trong refactor parity; clock là
  simulation time. Thay policy time/balance cần thiết kế, config và acceptance riêng.
- Không đổi keys/schema DB/save online hoặc xóa local progress. Preferences thêm
  field phải đọc được bản cũ; export/import/root package APIs có compatibility.
- Module sở hữu world/GPU/input/audio/socket/timers phải cleanup khi abort,
  context failure, route exit, result và replay. Không có mutable world dùng chung giữa runs.
- VI/EN, captions/mute/reduced effects/touch/focus là phần nghiệm thu, không thêm sau release.

## Baseline đã biết và giới hạn

Theo audit, lần chạy trước kế hoạch có 576 unit/integration tests pass, 11 DB
tests skip; 4 Node asset tests pass; 90 E2E pass, 3 skip. Build/lint/typecheck và
asset/config gates đã qua; đây là **bằng chứng lịch sử của commit baseline**, không
phải kết quả chạy lại sau cải tổ hoặc bằng chứng đã hết bug.

Các issue dẫn dắt kế hoạch:

| Audit | Vấn đề / nguồn                                                                                                        | Kế hoạch xử lý                                                                        |
| ----- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| F-01  | `apps/client/src/app/AudioRoot.tsx` global gesture và nút mute trong `app/LiteGame.tsx` không cùng nguồn user intent. | L0 sửa ở R22/R23; giữ audio engine/buses/spatial/signals.                             |
| F-02  | `apps/client/src/app/App.tsx` — `syncLink` thiếu economy, route booleans/UI store bất nhất.                           | L0 sửa và thay route ownership hẹp tại R25, giữ screens/URLs.                         |
| F-03  | `tools/performance-audit.mjs` không có Lite; soak chỉ prototype.                                                      | L0 thêm scenario/baseline/budget R45/R46/R52.                                         |
| F-04  | Shell/full graph lẫn preview/local controllers.                                                                       | L1–L2 thêm public exports/build profile, loại demo khỏi release graph.                |
| F-05  | `MatchSimulation` không nhận durable settlement; DB env guard không làm nightshift bền vững.                          | Giữ ngoài scope Lite; không quảng bá durable online, không ghép backend cho solo.     |
| F-06  | Toggle/gamepad/settings/save-error và device QA chưa đồng nhất.                                                       | L2 mở rộng input/preferences trên module cũ; L3 kiểm thiết bị.                        |
| F-07  | Clock/drop time và nav query cost cần budget/profile.                                                                 | L0 ghi telemetry; P2 mới tối ưu nếu có bottleneck, không thay timestep để “tăng FPS”. |
| F-08  | Copy/docs lịch sử gây nhầm tính năng.                                                                                 | L2/L3 chỉnh copy, module scope, commands và provenance tương ứng.                     |

Audit ghi Rapier chunk khoảng 4,33 MB trước gzip / 1,64 MB gzip, nhưng không đo
whole-run Lite trên thiết bị yếu. Không hứa giảm bao nhiêu % bundle/FPS hoặc
chọn engine mới từ kích thước chunk này. Device, network, cold/warm cache,
renderer và overhead instrumentation phải xuất hiện trong report mới.

## Ưu tiên và thứ tự phụ thuộc

P0–P3 dưới đây là **ưu tiên cải tổ**, khác với content P0/P1/P2 hoặc M0–M5 trong
GDD/lịch sử. Không cộng hoàn thành các task cải tổ thành “co-op MVP đã xong”.

| Giai đoạn                               | Ưu tiên | Điều kiện vào                                               | Kết quả cần có                                                                                       |
| --------------------------------------- | ------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| L0 — Sửa lỗi và đo baseline             | P0      | Kiểm lại commit/working tree, tái hiện F-01/F-02.           | Hai bug có regression test, baseline Lite có metadata, budget draft được chốt cho thiết bị mục tiêu. |
| L1 — Tách seams để tái sử dụng          | P1      | Bug fixes ổn định và baseline L0 đã ghi.                    | Shared fixture data/public API nhỏ, core/world/renderer parity, legacy consumers còn chạy.           |
| L2 — Profile Lite và UX/input nhất quán | P1      | API/fixture adapters L1 tương thích.                        | Lite build riêng trên cùng source, settings/input/copy rõ, bỏ demo khỏi bản người chơi.              |
| L3 — QA và static release candidate     | P1      | Lite build L2 chạy không cần server, budgets đã có giá trị. | Bằng chứng gameplay/device/performance/cleanup/production smoke + rollback.                          |
| L4 — Tối ưu theo bằng chứng             | P2      | Có failure/bottleneck/playtest finding định lượng từ L0/L3. | Cải tiến hẹp được so sánh cùng baseline; không bắt buộc nếu L3 đã đạt.                               |
| L5 — Bảo toàn/mở rộng dài hạn           | P3      | Có nhiệm vụ sản phẩm riêng sau Lite.                        | Dùng lại modules cũ cho scope mới; không tự triển khai co-op/progression trong kế hoạch này.         |

```mermaid
flowchart LR
    B["Kiểm baseline + working tree"] --> L0["L0 · bug fixes + benchmark Lite"]
    L0 --> L1["L1 · exports / fixtures / world ports"]
    L1 --> L2["L2 · Lite profile + UI/input"]
    L2 --> L3["L3 · device / performance / release smoke"]
    L3 --> Gate{"Đạt gate thiết bị đã chọn?"}
    Gate -->|Có| RC["Solo Lite release candidate có evidence"]
    Gate -->|Chưa| L4["L4 · sửa điểm nghẽn đã đo"]
    L4 --> L3
    RC -.-> L5["P3 · chỉ mở khi có scope mới"]
```

Không có cam kết lịch theo ngày/tuần: chưa biết thiết bị mục tiêu, ngân sách tải
và thời gian playtest. Mỗi task là một patch/PR có thể review; estimate sau khi
xác định consumer và baseline, không ước lượng tốc độ migration bằng cảm tính.

## L0 — Sửa lỗi và lập baseline, P0

### L0.1 — Giữ bằng chứng và khóa phạm vi parity

Nguồn: R01/R03/R05/R07/R09/R12/R13/R14/R27; giữ implementation hiện tại.

1. Ghi commit, working tree, Node/pnpm/lockfile; giữ nguyên thay đổi người dùng.
2. Chạy bộ kiểm hiện có trong môi trường cho phép localhost. Ghi pass/fail/skip;
   DB/Pointer Lock hoặc thiếu device không được ghi là pass.
3. Lưu vài seed cố định với layout/kit/config version, custody/result và world
   fixtures trước refactor. Reuse `LiteRun.test.ts`, `LiteSession.test.ts`, existing
   E2E và content validators; chỉ thêm characterization cho gap có ý nghĩa.
4. Giữ audit/evidence cũ, không overwrite để làm baseline mới trông sạch hơn.

**Gate:** phân biệt được bug baseline, lỗi môi trường và regression mới; code
không bị sửa tuning/dependency ngoài mục tiêu. Không cần thêm một test framework.

### L0.2 — Audio intent nhất quán

Nguồn R22/R23/R47: `AudioManager`, `AudioRoot`, `LiteGame.LiveRun`, audio tests.

- Tái hiện menu opt-in → Lite → mute; bổ sung regression trước hoặc cùng fix.
- Giữ context/voice pool/buses/PCM/spatial; cho global gesture và Lite button dùng
  cùng enabled/muted user intent. Scene suspend/resume không ghi đè user mute.
- Test direct Lite, menu→Lite, click/key sau mute, blur/hidden, dialog resume,
  replay và unmount; captions/threat vẫn hoạt động khi muted/autoplay blocked.

**Gate:** không context đang phát âm sau mute do gesture tự bật lại; sau user
enable vẫn unlock đúng; listeners/beds/voices/context cleanup đúng.
**Rollback:** revert patch ownership/handlers và tests của patch nếu phát sinh
regression chưa giải quyết; không thay toàn engine audio hoặc disable audio tests.

### L0.3 — Một nguồn route state

Nguồn R25/R47: `App.syncLink`, route booleans/early returns, `ui/store.ts`.

- Chốt table URLs cũ (`#lite`, `#economy`, `#base`, `#missions`, `#lobby`, labs/map)
  và hành vi back/forward/exit/settings trước khi thay.
- Có thể ship fix economy sync nhỏ trước; sau đó thay route selector bằng typed
  parser/descriptor và transition owner duy nhất. Reuse screens, callbacks và
  state cần thiết, không viết lại App/gameplay hoặc thêm router dependency mặc định.
- Rời Lite khi đang loading/playing/results phải hủy đúng owner; settings overlay
  không bị hiểu là route leave. Reload/deep link phải có kết quả dự kiến.

**Gate:** regression F-02, hash enter/exit/back/forward, full/dev screen navigation,
Lite abort/recovery/replay đều qua. Không có hai screen active do boolean tồn dư.
**Rollback:** route adapter cũ giữ trong patch history; không đổi URLs/save keys.

### L0.4 — Thêm Lite vào công cụ đo hiện tại

Nguồn R45/R46/R52: `AuditMetrics`, `performance-audit.mjs`, `performance-soak.mjs`;
budget file đề xuất `docs/performance/lite-budgets.json` chưa tồn tại lúc lập kế hoạch.

- Thêm scenario `lite`, giữ mọi scenario cũ; thêm phase markers/AI/nav/dropped
  seconds và resource counters có cost giới hạn. Không đặt profiler trên UI người chơi.
- Cold/warm startup, both kits, map di chuyển/pickup/door/hide/chase/extraction và
  loss/abort/replay; một kịch bản đo phải ghi rõ subsystem nào thực sự hoạt động.
- Đo ít nhất ba lần độc lập mỗi case/preset/device; soak đề xuất 20 vòng replay/
  exit, bỏ vòng warmup khi so heap. Giữ artifacts fail, error và missing samples.
- Ghi renderer thực/hardware, không dùng SwiftShader hay touch emulation để
  chứng nhận GPU mobile; không benchmark đồng thời test/build hoặc probe khác.

**Gate:** report Lite thật có commit/seed/config/environment/raw metrics và không
nhầm JS heap là tổng WASM/GPU memory. Baseline reference ổn định trước L1.
Nếu không có thiết bị mục tiêu, được làm instrumentation/baseline desktop trước,
ghi gate device **blocked**, không tuyên bố đã đạt mobile.

## L1 — Seams dùng lại, P1

Nguồn R02/R04/R06/R08/R10/R16/R17/R30/R31. Thứ tự trong giai đoạn:

| Task                                  | Thực hiện trên mã hiện có                                                                                                                                       | Dependency / acceptance                                                                                                                                       |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| L1.1 — Exports/import graph           | Tách public exports nhỏ từ `game-core/content` theo nhu cầu Lite; di chuyển schema khỏi barrel khi cần phá import cycle; giữ root API cho legacy.               | Cập nhật checker R02, project refs/manifests; không import src/dist sâu, không duplicate catalog/RNG. Build/typecheck/full consumers qua; đo graph trước/sau. |
| L1.2 — Một layout/fixture description | Từ `createLiteLayout`/`liteWorldDefinition`/`LiteScene.World`, tạo data fixture dùng cùng physics/render; giữ một layout instance mỗi run.                      | Kiểm RNG order/seed version/IDs và exact transforms; switch/loot/door/hide/exit cùng pose/size. Cùng seed phải giữ placement và safe spawn.                   |
| L1.3 — World port nhỏ                 | Giữ Rapier/KCC, thu hẹp cấu hình/metadata queries Lite cần; sandbox có adapter giữ API. Tách prefix-derived semantics sang metadata khi parity chứng minh được. | Collision masks/crouch/LOS/camera/sweeps giữ; regression prototype/base/tutorial/artifact cho mọi public method bị ảnh hưởng.                                 |
| L1.4 — Session/render composition     | LiteSession nhận layout/ports đã có; renderer đọc dữ liệu/refs. Chỉ extract lifecycle helper có ít nhất hai consumer cùng hành vi.                              | Abort trước/sau WASM ready, StrictMode, result dispose, double dispose, retry context loss, replay không giữ input/audio/world cũ.                            |

**Không làm trong L1:** thay motor/FSM, viết ECS mới, unified inventory/mission,
đổi map, chuyển terminal, tune quota/speed/damage, hoặc chuyển toàn bộ labs sang
session framework mới. Nếu shared helper làm consumer khó hiểu hơn, giữ hai
composition roots thay vì ép hợp nhất.

**Gate L1:** unit/core/physics/E2E liên quan và full workspace checks qua;
world/seed/terminal parity có evidence, không có regression performance ngoài
noise đã định nghĩa ở L0. Old exports/saves/IDs còn tương thích.
**Rollback:** mỗi extract/adapter patch revert độc lập; không xóa API cũ trước
khi tất cả consumers đã chuyển và test qua.

## L2 — Lite profile và trải nghiệm nhất quán, P1

Nguồn R11/R24/R26/R28/R29/R50, dựa trên L1.

### L2.1 — Build/profile thay vì fork ứng dụng

- Mở rộng Vite/scripts/bootstrap hiện có để build Lite và full/dev từ cùng
  workspace; tái dùng ErrorBoundary/VisualPreferences/AudioRoot/UI.
- Không tạo package copy của game-core/content. Chọn entry/mode lúc build, tránh
  runtime route branch vẫn kéo side effects/import catalog hoặc SDK không dùng.
- Build mode phải hợp guard public env hiện tại. Không thêm `VITE_*` secret hoặc
  variable trái allowlist; health/network không là yêu cầu khởi động Lite.
- REMOVE chỉ footer/demo loading/results/sample HUD khỏi release graph. Giữ
  source/demo/labs/full entry và regression/performance launcher cũ.

**Gate:** production Lite chạy loop/replay/recovery khi server tắt và không có
DATABASE_URL/Redis. Trace cold navigation→run không tải SDK/lab/base/story/economy
modules hoặc phát health/room requests không cần. Root TS build có thể vẫn compile
server/legacy; không nhầm compile graph với browser transfer graph. Bundle report
chứng minh cost thực, không hứa mọi shared byte sẽ biến mất nhờ subpath.

### L2.2 — Settings/input/copy dùng lại

- Mở rộng `Preferences`/parser/useInputPreferences; giữ key/default cũ, thêm
  optional hold-toggle và controls reuse cho Lite. Không tạo store settings thứ hai.
- Cùng action/edge/reset semantics cho keyboard/touch/gamepad; nếu chưa QA đầy
  đủ controller thì ghi partial support, không quảng bá controller-only play.
- Cho Lite thấy storage failure; captions/mute/reduced motion/sensitivity/bindings
  hoạt động với focus/modal/loading/replay. Thêm FOV/contrast/control tùy phần UI
  đã có, không copy nguyên settings base/online vào Lite.
- Giữ buttons/joystick/dialog/tokens; nâng touch target còn thiếu khi kiểm layout.
  Copy VI/EN phản ánh live Lite, phân biệt demo/lab và giữ nguyên names/provenance.

**Gate L2:** old preferences load không mất field/value, remap không stuck input,
pause/back focus đúng; viewport portrait/landscape/tablet và text EN không che
critical controls; legacy profile còn chạy được. Tài liệu hiện trạng cập nhật
theo thay đổi thực tế, không đánh dấu feature mới chỉ vì đã có kế hoạch.

**Rollback:** build profile giữ full entry độc lập; optional prefs có defaults
an toàn cho client cũ. Không cần migrate economy/base/story DB để rollback Lite.

## L3 — QA và static release candidate, P1

Nguồn R47–R53, KEEP assets/tests/evidence từ các nhóm khác.

### L3.1 — Gate gameplay và accessibility

- Dùng lại core suite cho terminal precedence/custody/LOS/spawn/bag; mở browser
  cases cần thiết cho both kits và trọn loop có threat thực. Không nới reach,
  tốc độ enemy hoặc assertion để test pass.
- Outcome matrix Success/Withdrawn/Dead/Timeout/Abandoned: điều kiện và điểm/đồ
  đúng, receipt một lần. Core tests có thể dùng timestep nhanh; browser/release
  scenarios phải chứng minh đường người chơi thực, không coi test-injected result là run.
- Playtest solo có ghi seed/kit, người chơi hiểu brief/exit/hide/bag/noise/light,
  thời điểm bị đánh/thua và lý do. Findings balance mở task riêng, không trộn refactor.
- Kiểm keyboard-only/focus, captions/mute/reduced motion và storage denied;
  thiết bị Android/iOS/tablet/desktop được chọn phải ghi model/OS/browser/input.
  Automation WebKit/Firefox bổ sung khi có môi trường; không thay thiết bị thật.

### L3.2 — Gate performance/resource

Budget là **đề xuất phải hiệu chỉnh/chốt bằng L0 trước L3**, chưa phải cam kết đạt:

| Metric/gate              | Cách xác định và tiêu chuẩn nghiệm thu                                                                                                                                                                                                    |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Device/browser/network   | Ít nhất một desktop cấu hình thấp trong nhóm mục tiêu và thiết bị mobile thực cho từng nền tảng muốn công bố; ghi model/SoC/RAM/OS/browser/renderer/network. Chưa có danh sách thì gate chưa đóng.                                        |
| Frame/FPS                | Giữ mục tiêu sản phẩm desktop 60 FPS, mobile 30 FPS; xác định window, p95 frame time và tolerances trước so A/B trong R52. Đo cả chase/doors/loot/extraction, không chỉ idle.                                                             |
| Startup/transfer         | Chốt cap ready latency và transferred bytes theo network/thiết bị đã chọn trong R52; dùng cold/warm trace. Build gzip size chỉ là proxy, không đặt cap sau khi xem kết quả tối ưu.                                                        |
| Tick/AI/physics/nav      | Ghi dropped seconds, tick/query cost và deadline simulation so wall time; budget phải ngăn pause/catch-up bị hiểu sai. Không đổi timestep để giấu CPU cost.                                                                               |
| Lifecycle/heap/resources | Soak 20 replay/exit cycles đề xuất; listeners/timers/world/audio contexts không tích lũy, resource count trở về mức dự kiến. Heap sau GC so theo cửa sổ sau warmup với tolerance đã chốt; đo/ghi riêng phần WASM/GPU không quan sát được. |
| Reproducibility          | Cùng commit/build/seed/config và scenario, ít nhất ba lần độc lập/case; raw logs và range/median/p95/missing metrics. Instrumentation off/on có overhead được ghi.                                                                        |

Chưa đạt mục tiêu trên thiết bị đã chọn thì tối ưu ở L4 rồi quay lại L3; có thể
thu hẹp danh sách thiết bị hỗ trợ dựa trên bằng chứng và quyết định sản phẩm,
không thay nhãn emulation thành mobile PASS. Không đặt số heap/MB/tốc độ tải giả
trong kế hoạch khi chưa có baseline phù hợp.

### L3.3 — Static recipe và local production smoke

- NEW R51: tạo `tools/docker/Dockerfile.lite`, `tools/nginx/lite.conf` sau L2;
  đây là đường dẫn đề xuất, hiện chưa có implementation. Giữ dev Dockerfile/Compose
  và backend/full workflows nguyên chức năng.
- Reuse locked client build, serve static assets theo BASE_URL, hashed chunks
  cache immutable/HTML revalidate, correct MIME/WASM/decoders/credits. Không cấp
  PostgreSQL/Redis/Colyseus service cho solo chỉ để gọi là production.
- Kiểm headers/CSP với WASM/Web Audio/model loader thực, không chọn policy làm
  game không load được; HTTPS/certificate thuộc môi trường hosting được chọn.
- CI mở rộng từ workflow hiện có: full checks, Lite build/dependency graph,
  server-off smoke, asset/license/config validation; giữ known skip rõ.
- Local smoke trên image/static server thực, tải `/#lite`, run/replay/recovery,
  cache update giữa hai build và rollback về artifact trước. Không dùng Vite
  preview để thay nghiệm thu Nginx recipe.

**Gate L3:** release checklist link commit/build/config, test/device/playtest/
performance evidence, remaining issues và rollback thực. Có skipped/blocking
gate thì không gọi đã nghiệm thu phạm vi đó. Đạt L3 chỉ là **solo Lite release
candidate**, không là nghiệm thu GDD co-op/persistent game.

## L4 — Chỉ tối ưu/mở rộng khi có dữ liệu, P2

| Điều kiện mở task                                | Reuse trước                                                                                                                            | Điều kiện đóng / rollback                                                                                                                                      |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R15 nav/query là bottleneck đo được              | Giữ NavigationSystem/Dijkstra API; thử adjacency/static candidate cache hoặc scratch queries; dynamic doors vẫn revalidate/invalidate. | A/B cùng seed/device cải thiện metric đã chọn và không xuyên cửa/kẹt/path drift ngoài contract. Không cải thiện thì revert, không thêm navmesh/worker tự động. |
| R24 HUD/render allocation gây cost               | Selector/snapshot/memo/refs trên existing store/component; không frame-state React.                                                    | Chứng minh giảm cost, HUD đúng và không stale progress/result.                                                                                                 |
| R19/R20 visuals thiếu readability trong playtest | Dùng primitive/material/SpiritModel/AnimationManager/loader có provenance; test cả reduced settings.                                   | Người chơi đọc được threat/loot/exit; budgets giữ. Reskin/asset mới là scope riêng và cập nhật manifest.                                                       |
| R34 onboarding Lite thiếu                        | Tái dùng brief/help hiện có; chỉ kéo tutorial/checkpoint pattern khi cần.                                                              | Người mới hoàn thành thao tác thật; không bắt học capture/base ngoài Lite.                                                                                     |
| Balance quota/time/noise/hiding thiếu công bằng  | Tuning/schema/design contract/acceptance hiện có.                                                                                      | Playtest giả thuyết cụ thể; version config/seed nếu semantics đổi; regression custody/terminal giữ.                                                            |
| Engine có giới hạn đã chứng minh                 | Điều kiện spike ở phần engine của reuse matrix.                                                                                        | Chỉ REPLACE adapter cần thiết khi parity/A-B/chi phí port chứng minh lợi ích; không kết quả thì giữ engine.                                                    |

Không cần hoàn thành mọi hàng L4 để ship nếu L3 đạt. Giữ snapshots lịch sử R54;
không xóa metrics/cases bất lợi và không cherry-pick số đo.

## L5 — Bảo toàn khả năng mở rộng, P3

R21/R32/R33/R35–R44 được KEEP ngoài Lite; R34 là P2 có điều kiện, không tự kéo
vào Lite. Có thể tái dùng map/content authoring, authoritative rules,
persistence/protocol/security khi một scope mới được chọn.

Trước khi mở co-op/Lite online, cần nhiệm vụ thiết kế riêng cho server world
collision/authority, custody races, reconnect và durable settlement; code chamber
không chứng minh đã có Lite multiplayer. Trước account/progression cần quyết định
nguồn truth và save/transaction boundaries giữa economy/base/characters/story.
Không tạo Redis, voice, public matching hoặc DB giả trong kế hoạch này.

## Kế hoạch patch/PR và rollback

| Đơn vị review đề xuất           | Modules                         | Kiểm chứng tối thiểu theo thay đổi                                                                           | Cách rollback                                                                    |
| ------------------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| Bug audio                       | R22/R23/R47                     | Audio unit + menu→Lite mute/pause/replay/blocked autoplay E2E.                                               | Revert ownership/handler patch, không đổi content/save.                          |
| Route parity                    | R25/R47                         | Hash/back/forward/refresh, leave/cancel load, legacy routes và focus.                                        | Revert parser/transition adapter; URLs và screens giữ.                           |
| Lite measurements               | R45/R46/R52                     | Instrumentation off không chạy overhead đáng kể; scenario chạy gameplay thật, metadata/budget schema hợp lệ. | Tắt opt-in hook/revert script patch; giữ raw evidence.                           |
| Public exports và fixtures      | R02/R04/R06/R08/R10/R16/R17/R30 | Lint/boundaries/typecheck/content, core/physics seeded parity và consumers cũ, E2E bị ảnh hưởng.             | Giữ old exports/adapter đến khi toàn bộ consumers qua; revert từng extract.      |
| Build profile và demo isolation | R25/R29/R50                     | Cả Lite/full build; no-server smoke + cold network import graph; full legacy E2E.                            | Giữ full entry và trước đó artifact; không xóa source.                           |
| Input/settings/UX               | R11/R24/R26/R28                 | Old prefs compatibility, remap/toggle/reset/focus, touch multi-pointer, VI/EN.                               | Optional fields có defaults; revert UI/parser bổ sung không xóa save người dùng. |
| QA/release docs/recipe          | R48/R49/R51/R53                 | Real device matrix, budgets, actual image/cache/rollback smoke, provenance và links.                         | Deploy artifact cũ theo runbook trong nhiệm vụ phát hành sau; không migrate DB.  |

Trong các nhiệm vụ implementation sau này, chạy tests bị ảnh hưởng trước;
full checks theo mốc/shared API change. Benchmark chạy riêng. Không thêm test
chỉ assert file/component được tách hay class name; không mở rộng test vô hạn
khi thay đổi docs thuần. Mỗi PR ghi before/after, evidence, skips và giới hạn.

## Những quyết định chưa được kế hoạch tự chốt

- Danh sách model thiết bị thấp nhất/browser version/network profile và cap
  latency/bytes/memory phải được ghi ở L0/R52; chưa có số đạt trong audit.
- Chưa đổi deadline từ simulation sang wall time, chưa đổi quota/HP/AI/hide time.
- Chưa chọn hosting cụ thể, engine khác, account/online progression hoặc content mới.
- Không NEW gameplay subsystem khi module tương đương đã có. NEW chỉ là khoảng
  trống budget data/static release recipe đã ghi rõ; benchmarks/QA/UI đều EXTEND/REFACTOR.

Khi có thông tin thiếu, tiếp tục phần độc lập và ghi blocker của gate liên quan;
không biến thiếu thiết bị thành tuyên bố hỗ trợ hoặc trì hoãn mọi bug fix.

## Kiểm chứng tài liệu trong nhiệm vụ lập kế hoạch

Chỉ kiểm nội dung, đường dẫn/casing, IDs/thứ tự dependency, Markdown và Git diff.
Không chạy lại lint/typecheck/test/build để tạo cảm giác đã triển khai kế hoạch;
không dùng số baseline ở trên làm kết quả mới. Audit hiện trạng được giữ nguyên.
Các tham chiếu R01–R54 ánh xạ về reuse matrix; file NEW/proposed chưa tồn tại được
phân biệt với source đang có. Nội dung roadmap lịch sử bên dưới giữ nguyên bytes
và được kiểm SHA-256 khi thêm phần kế hoạch này.

Kết quả kiểm tra tài liệu: 54 module IDs duy nhất, mỗi hàng đủ tám trường;
84 liên kết Markdown tương đối trong hai tài liệu tồn tại và đúng casing;
Prettier/whitespace checks qua. Audit cũ không đổi; khối roadmap lịch sử
20.053 bytes giữ nguyên SHA-256. Không chạy lại tests/build trong nhiệm vụ này.

---

## Lịch sử roadmap trước cải tổ

Khối dưới đây là toàn bộ `docs/ROADMAP.md` trước lần chuẩn hóa tên 18/12/2026,
giữ để tra cứu lịch sử. Các trạng thái “chưa triển khai” hoặc “đã có” bên dưới
thuộc ngày ghi tương ứng; ưu tiên audit/source và kế hoạch hiện hành ở trên.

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
