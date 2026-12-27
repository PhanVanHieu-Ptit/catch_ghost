# Dạ Hành — Web Lite

**Entry mới 27/12/2026:** `/` và `/#lite` hiện mở [mini-game 2D](MINI_GAME_2D.md). Các luật 3D ở tài liệu này áp dụng cho bản cũ `/#lite3d` trong full build. Build standalone Lite dùng 2D; không tải model GLB nhân vật. Xem contract 2D để biết đúng stamina, damage, AI, loot, extraction và giới hạn.

**Presentation 26/12/2026:** [Nightshift art slice](NIGHTSHIFT_ART_SLICE.md)
thêm GLB Mai Khuê ở preparation, Ma Chuông 3D/tủ vé Low trong lượt solo và
bảng giao ca bám geometry cũ. Hồ sơ nhân vật xem góc/pose/expression và ánh
sáng hiện trường, không ghi gameplay/progression. Rig/sprite cũ là fallback;
kit, collider, AI, extraction, balance và save không đổi. Đây chưa phải map
Ga tàu số 0/campaign/co-op; [báo cáo](testing/2026-12-26/nightshift-slice.md)
phân biệt nghiệm thu kỹ thuật với review mỹ thuật còn lại.

Ngày 17/12/2026. Runtime solo `/#lite` trong repository Dạ Hành. Tuning là
baseline để playtest, chưa được cân bằng thực nghiệm hoặc trở thành canon.
Không nghiệm thu co-op/capture/base/campaign của GDD cũ từ bản Lite này.

## Vòng chơi và chuẩn bị

**Chuẩn bị → khám phá → thu thập → tránh linh thể → rút lui → kết quả.**

Một lượt 240 s tại **Kho Lưu Trữ Mưa**, địa điểm hư cấu mới. Thu 70 điểm cổ vật,
quay về vòng xanh ở cửa vào; được rút sớm. Một map liên tục, một quái,
ba loại cổ vật/sáu instance, hai cửa và hai chỗ nấp. Không cần capture/minigame.
Lượt Lite không đọc/ghi ví, XP, base, story hoặc tiến trình online.

**Bản MVP web Sprint 2 — 24/12/2026:** `pnpm build:lite` đóng gói cùng game
vào `dist/lite/`, chạy bằng static HTTP, không cần backend. Màn chuẩn bị có
Thiết lập dùng chung với pause (VI/EN, sensitivity, reduced motion, captions
và mixer). Bản này không có nút về bàn trực; new run/replay vẫn trong solo.
Bản full/dev giữ bàn trực/deep links cũ. Luật/tuning bên dưới không đổi.

| Bộ đồ    |   Ô | Kg tối đa | Hệ số tiếng động |
| -------- | --: | --------: | ---------------: |
| Túi rộng |   4 |       6,5 |                1 |
| Đế êm    |   3 |         5 |              0,6 |

Mã ca 1–64 ký tự, không chỉ khoảng trắng; nút tạo mã mới. Kit khóa trong lượt.
Bắt đầu với HP/pin 100. Clock chỉ chạy khi scene sẵn sàng và đã spawn quái
an toàn. Không tìm được spawn phải báo lỗi; không âm thầm tạo lượt không quái.

## Movement và input

Tái dùng PlayerController/InputManager/CameraController/Rapier. Walk 3,2 m/s,
sprint 5,2, crouch 1,65; normalize hướng chéo. Stamina/jump/slope/autostep và
ceiling clearance dùng motor/config hiện có. Tải >3,5 kg giảm tốc dần đến
hệ số 0,7 tại hard load 7 kg. Túi luôn có giới hạn nhỏ hơn hard load.
Bag không dùng rigidbody treo trước camera. First person, không bob/shake.

WASD/arrows, Shift chạy, Ctrl cúi, Space nhảy; E tương tác, U đèn, G bỏ món
cuối. Áp dụng key binding/sensitivity đã lưu; standard gamepad theo InputManager.
Kéo view để nhìn; không bắt buộc pointer lock. Touch có joystick trái, ngón
kéo nhìn độc lập, nút giữ Chạy/Cúi, nút Nhảy, tương tác/đèn. Pointer cancellation
nhả input. Bỏ từng món qua bag. Không có nút/luồng cấp đồ hoặc thưởng giả.

Pause/blur/tab ẩn dừng clock/input/audio; resume không catch-up thời gian dừng.
Fixed 30 Hz, max 5 catch-up ticks; render dùng refs/interpolation, HUD 10 Hz.

Rà soát controller 22/12/2026: HUD còn cập nhật ngay khi prompt/notice thay đổi;
không phát snapshot theo render frame. Motor phân biệt Idle/Walking/Running,
Interacting trong suốt pickup/extraction channel, Hiding khi nấp và Captured
khi kết quả Dead. Hiding khóa di chuyển/nhảy và tự cúi; Captured khóa hành động.
Đây là ánh xạ trạng thái của luật Lite hiện có, không thêm cơ chế bị bắt/cứu mới.
Camera nội suy fixed tick, làm mượt tư thế, sphere sweep sau smoothing và giới
hạn ngang theo footprint geometry tĩnh (trừ camera radius). Khi pause, blur,
đổi viewport hoặc tab ẩn, joystick nhả cả intent và núm; ngón cũ không tự khôi
phục di chuyển. Phím bị giữ sau menu cần nhả/bấm lại. Xem
[controller contract](PLAYER_CONTROLLER.md).

## Bản đồ, vật cản, cửa và chỗ nấp

Sàn 24 × 24 m: phòng vào phía nam, hai cửa qua vách chuẩn bị; vách giữa kho
có đường vòng ở đầu và cuối. Các kệ chia đường tiếp cận. Đây là blockout mới
trong JSON, không promote map Ga tàu số 0 hoặc mô phỏng ngẫu nhiên hình học.

```mermaid
flowchart BT
    Entry["Cửa vào / vòng rút lui"] --- WD["Cửa tây"]
    Entry --- ED["Cửa đông"]
    WD --- West["Kho tây / cover / chỗ nấp"]
    ED --- East["Kho đông / cover / chỗ nấp"]
    West --- Front["Lối ngang trước vách"]
    Front --- East
    West --- Rear["Lối vòng cuối kho"]
    Rear --- East
```

- Tường/kệ cao chặn movement và LOS; thùng thấp chặn chân, che mắt khi cúi.
- Một cửa mở ban đầu theo seed. Cửa có công tắc đồng; thao tác phát tiếng.
  Đóng bị từ chối nếu player/quái ở khẩu độ; không nghiền/đẩy xuyên/teleport.
- Nav bake từ cùng box cấu trúc; tìm đường và từng đoạn đi kiểm lại Rapier,
  kể cả cửa động. Movement, interaction và AI dùng cùng world/collider.
- Loot/marker/switch không làm vật che mắt AI. Pickup có collider chặn chân.
- Điểm exit cố định, không khóa bởi pin/quota/key/event; rút rỗng hợp lệ.
- Cúi sau cover thật cắt LOS. Marker xanh là chỗ nấp: phải đến gần, có LOS
  tới marker và đã thoát cone/range của quái. Đang bị nhìn thấy thì từ chối.
- Nấp giữ vị trí, tự cúi, ngừng phát sáng/tiếng; clock vẫn chạy. Không nhặt,
  bỏ đồ, bật đèn hoặc extraction. E ra sớm; tối đa 14 s rồi tự ra, phát tiếng
  thông thường. Không teleport vào tủ hoặc cho nấp vô hạn.

## Interaction, cổ vật và túi

Ngắm collider đầu tiên trong reach 2,3 m; core kiểm lại reach/LOS/custody.
Pickup tap bắt đầu channel 0,65 s: giữ vị trí (≤0,2 m), cùng aim/LOS và đủ
slots/weight đến lúc commit. Di chuyển/đổi aim/bị đánh hủy. Commit `world → bag`
gỡ collider/render instance; không đếm trùng. Một instance chỉ có một custody.

Drop đặt vật 1,25 m trước mặt ở sàn, kiểm collision trước. Bị chặn giữ nguyên
bag; không mất đồ. Cửa tương tác trên cánh/công tắc, recheck reach/occlusion.
Trong exit radius 2 m và có LOS, ưu tiên rút lui, không cần ngắm pixel bảng.

| Runtime ID tái sử dụng      | Điểm |   Kg | Hành vi Lite khi mang                           |
| --------------------------- | ---: | ---: | ----------------------------------------------- |
| `chuong_lech` — Chuông Lệch |   25 |  1,2 | Xung tiếng mỗi 12 s; nhiều chuông hợp một xung. |
| `ve_chua_bam` — Vé Chưa Bấm |   35 | 1,55 | Mức lộ sáng tối thiểu 0,55 dù đèn tắt.          |
| `ca_muc_day` — Ca Mực Đầy   |   45 |  1,9 | Không xung riêng, nặng hơn.                     |

Một món/ô, không stack. Schema kiểm quota có phương án đạt cho từng kit,
xét cả slots/weight và hai bản sao mỗi loại. Profile Lite không đổi Artifact Lab.
Đèn dùng 0,7 pin/s khi bật và không nấp; hết pin tự tắt. Ánh sáng nền còn đủ
định hướng. Đèn tắt giảm tầm nhìn AI, không cấp bất khả xâm phạm.

Noise radius: walk 4 m, sprint 10, crouch 1,2, cửa/rattle 8, pickup 5, drop 6;
nhân hệ số kit. Footstep chỉ khi motor di chuyển thật. Stimulus lưu vị trí lúc
phát, TTL 2 s; tầm nghe có falloff theo GhostSystem, không theo dõi vị trí ẩn.

## AI state machine

Tái dùng GhostSystem/PerceptionSystem/NavigationSystem/safe spawner và Ma Chuông
nội bộ. Một instance; override tuning qua JSON. Không có damage do đứng ở node,
capture hoặc topology ability trong Lite.

```mermaid
stateDiagram-v2
    [*] --> Dormant
    Dormant --> Idle: thức sau cảnh báo 12 s
    Idle --> Patrol: tuần tra
    Patrol --> Investigate: tiếng động / trí nhớ
    Patrol --> Alert: thấy player
    Investigate --> Alert: thấy player
    Alert --> Chase: sau cảnh báo 1,2 s và còn thấy
    Alert --> Investigate: mất sight
    Chase --> Interact: trong khoảng đánh
    Chase --> Investigate: memory hết hạn
    Interact --> Retreat: sau windup 1,1 s, trúng/hụt
    Retreat --> Idle: hồi phục
    Investigate --> Idle: hết mục tiêu
```

Patrol 1,2 m/s; chase 3,9, thấp hơn sprint. Vision baseline 10 m, FOV theo loài,
memory 6 s. Light và LOS ảnh hưởng phát hiện. Đòn range 1,5 m theo core: kiểm
lại vị trí khóa lúc cảnh báo, khoảng hiện tại và LOS. Có thể né. Mỗi đòn trúng
mất 25 HP, grace 1,5 s, event ID chống trùng. Thứ tự tick có hạn chế thinker
interval, nên thời điểm chuyển state có thể trễ tối đa một kỳ nghĩ.

HUD có chữ Alert/Chase/Interact, audio cue từ transition thật; không cần nghe
để biết nguy hiểm. Không hiện tọa độ quái qua tường hoặc radar.

## Thắng/thua và kết quả

| Outcome   | Điều kiện                                      | Đồ được tính                |
| --------- | ---------------------------------------------- | --------------------------- |
| Success   | Sống, trong exit, giữ vị trí 4 s, túi ≥70 điểm | Túi tại commit              |
| Withdrawn | Xác nhận rút sớm dưới quota và giữ 4 s         | Túi tại commit, có thể rỗng |
| Dead      | HP về 0 trước commit                           | Không                       |
| Timeout   | Clock đạt 240 s trước commit                   | Không                       |
| Abandoned | Xác nhận bỏ lượt                               | Không                       |

Di chuyển >0,2 m, ra exit hoặc bị đánh ngắt channel; tương tác lại tự hủy.
Quái hoạt động khi countdown; exit không là vùng bất tử. Early confirmation
hủy khi rời vùng. Thứ tự: physics/pose → deadline → pin/hide/noise → AI/damage
→ pickup commit → extraction commit. Deadline/death không thể cùng cấp Success.
Result là receipt detached/frozen, tạo một lần; chỉ bag đã rút được tính.
Replay có world/input/audio/run ID mới; cùng seed giữ bố trí. Không gửi receipt
solo này vào reward/account server. Không lưu run đang dở hoặc cấp progression.

## Ngẫu nhiên, HUD và trình bày

RNG dùng version + seed; không Math.random/clock trong core. Geometry/exit cố
định. Một món onboarding ở phòng vào, năm món còn lại chọn socket/loại theo seed;
luôn hai món mỗi loại. Đảo thứ tự spawn socket và cửa mở ban đầu. Spawn ngoài
LOS và cách player ≥10 m. Không random HP/quota/luật giữa lượt.

HUD thật gồm HP, stamina, pin, time, quota/value, slots/kg, prompt, progress,
hiding lease và threat. VI/EN, captions, sensitivity/mixer/reduced motion lưu
qua preferences cũ. Lite cap Low + adaptive DPR; không bloom/shadow động/shake.
Nút touch tối thiểu 44 px; màn ngang thấp có thể cuộn dọc để giữ kích thước nút.

## Cải tổ module — 19/12/2026

Giữ nguyên luật, balance và seed `lite-1`. `runtime` trong config chứa catch-up/HUD
cadence; `world` chứa door lift/clearances, drop height và fixture sizes/offset.
Schema cấp default tương thích khi config cũ chưa có hai nhóm này. Core, world
adapter và renderer dùng cùng layout/fixtures; chi tiết [kiến trúc](ARCHITECTURE.md).

`LiteRun.events` phát notice có `runId/sequence/time` và một receipt `finished`;
`notice/eventId` snapshot còn tương thích. UI dùng controller/read model, renderer
nhận read refs; session giữ authority. Audio presenter tiêu thụ mọi notice và menu/
Lite dùng cùng audio intent, mute không bị global gesture bật lại. ResourceScope
quản lý partial init/dispose; callback sau destroy không chạy simulation.

## Module, acceptance và giới hạn

| Module                                       | Sở hữu                                                   |
| -------------------------------------------- | -------------------------------------------------------- |
| `shared/src/lite.ts`                         | Types, result, world port                                |
| `content/src/lite.*`                         | Tuning/map/kit/ID/schema validation                      |
| `game-core/src/lite/layout.ts`               | Seeded placement, nav bake                               |
| `game-core/src/lite/{contracts,fixtures}.ts` | Typed events/read model và shared fixture transforms     |
| `client/src/world/LiteWorld.ts`              | Rapier/custody/door operations adapter                   |
| `client/src/audio/LiteAudioPresenter.ts`     | Cue/music theo facts, không gameplay authority           |
| `client/src/contracts/LiteSession.ts`        | UI command/snapshot và render read contract              |
| `game-core/src/lite/run.ts`                  | Custody, AI adapter, interaction, hide, damage, terminal |
| `client/src/runtime/LiteSession.ts`          | Motor/physics/input/audio/clock lifecycle                |
| `client/src/rendering/LiteScene.tsx`         | Camera/map/loot/ghost presentation                       |
| `client/src/app/LiteGame.tsx`                | Preparation, HUD, touch, recovery, results               |

Unit/physics: `LiteRun.test.ts`, `LiteSession.test.ts`, `lite.test.ts`. Browser:
`tests/e2e/lite-game.spec.ts`. Drift: `pnpm content:lite:check`. LITE-01…08 trong
acceptance matrix. Viewport/gamepad emulation không chứng nhận thiết bị thật.
Chưa balance playtest hoặc benchmark cả lượt/thiết bị yếu; chưa online authority.

Kết quả chạy và các giới hạn QA được ghi trong [Lite validation](LITE_VALIDATION.md).

Layout, primitive, copy và luật mới được viết riêng cho dự án, dùng lại assets
nguyên bản có manifest của Dạ Hành. Không nhập model/texture/audio/icon/code,
map hoặc dấu hiệu nhận diện của Tomb Busters hay IP khác. Provenance:
`DH-DES-LITE-001` và manifest `dh-lite-gameplay-001`.

## Trình bày thám hiểm — 22/12/2026

Trang mở đầu `/` và `/#lite` dùng màn chuẩn bị Dạ Hành, góc nhìn tĩnh của kho thật (Canvas
`frameloop="demand"`, không khởi tạo simulation/audio/input), brief hai mục
tiêu, chọn kit, mã ca và hướng dẫn mở rộng. Từ bàn trực, nút chính là **Vào ca
trực**. Bàn trực có URL riêng `/#station`; deep link các hệ thống vẫn giữ nguyên.
Cả hai bộ đồ và ngôn ngữ tiếp tục tác động thật lên lượt sau khi bắt đầu.
Nếu preview lỗi, vẫn giữ form để bắt đầu hoặc quay về bàn trực.

`ArchiveEnvironment` bổ sung instanced surface dressing trên geometry hiện có:
nền gạch, tủ hồ sơ kín, nẹp, biển hướng dẫn nội bộ, vạch sơn đi qua cửa thật,
xà và mái trên thể tích tường. Chữ VI/EN dùng canvas tại máy, texture được
dispose khi unmount/đổi chữ. Môi trường dùng một point light trang trí và đèn
pin hiện có; giữ cap Low, không thêm shadow/bloom. Render không thêm collider,
loot, vùng nấp hoặc luật nhìn/nghe. Đèn/găng ở góc nhìn thứ nhất chỉ là hình
trình bày; pin/đèn thực tiếp tục do session quyết định.

HUD làm rõ mục tiêu bằng progress từ `snapshot.value`, chuyển hướng dẫn quay
về khi giá trị túi đạt quota (chưa có thưởng cho đến extraction commit). Các
ô đồ đọc túi thật và chỉ hiện trang trí trên desktop; danh sách túi/drop vẫn
là thao tác truy cập được. Clock, HP, thể lực, pin, threat/captions và pause
giữ snapshot thật; viền nguy hiểm là tĩnh, không thêm nhấp nháy hoặc rung.
Kết quả có presentation riêng theo outcome và vẫn hủy canvas/input/session.

Geometry/seed, timing, AI, quota và economy không đổi; không cần đổi tuning
hoặc schema. Gate LITE-10 bổ sung acceptance presentation, không chứng nhận
thiết bị thật, hiệu năng GPU yếu hoặc chất lượng tương đương game thương mại.

## Hướng dẫn trong lượt và tạo hình linh thể — 23/12/2026

Màn chuẩn bị hiện hướng dẫn ba bước trực tiếp: di chuyển/kéo nhìn, ngắm cổ vật
và bấm tương tác một lần rồi giữ vị trí, quay lại vòng xanh để rút. Nêu rõ mục
tiêu của ca Lite là thu hồi đồ và tránh ma. Nút **Cách chơi** trong lượt mở
hướng dẫn trong menu tạm dừng; đóng menu trả focus về canvas. Copy VI/EN lấy
quota/thời gian từ config và phím từ preferences, kể cả phím đã đổi.

`app/liteGuidance.ts` chọn gợi ý từ snapshot thật: món đầu trong phòng vào,
pickup đang channel, cửa, túi không nhận thêm, chỗ nấp, nguy hiểm, đủ quota và
rút lui. Nguy hiểm ưu tiên trên thu thập; đang nấp hiển thị giới hạn nấp. Không
thêm tutorial session, nhiệm vụ giả, tự hoàn thành hoặc thay tuning/gameplay.

`SpiritModel` dùng thân áo liền có nếp gấp/vạt rách, đầu phủ tối với mặt tái,
hốc mắt, tay dài và thẻ niêm phong. Mặt theo +Z như heading simulation;
Alert/Chase/Interact vươn tay, Weakened hạ dáng, Captured ẩn. Pause dừng
chuyển động phụ; giảm chuyển động bỏ lắc/lơ lửng. Geometry/material JSX do R3F
quản lý cleanup. Bản art tiếp theo bổ sung texture màu/bump procedural nội bộ
64 px ở Low, 128 px ở mức khác; không thêm đèn gameplay, bloom, dependency hoặc collider.
Đây là model procedural dùng chung có biến thể nếp vải theo ID, chưa là concept
riêng cho mọi loài hay artwork production. Nguồn gốc: `DH-DES-LITE-003` trong
[Originality](ORIGINALITY.md), manifest `dh-visual-kit-001`/`dh-lite-gameplay-001`.

Kiểm chứng: `liteGuidance.test.ts`, `tests/e2e/lite-game.spec.ts` (hướng dẫn,
pause, VI/EN, phím đã đổi, nhặt đồ và rút lui); gate LITE-11. Viewport giả lập
không thay QA thiết bị thật hoặc đánh giá thẩm mỹ của người chơi.

## Ma 2D di chuyển trong kho 3D — 23/12/2026

Theo cho phép mới của người dùng, `SpiritModel` mặc định dùng sprite RGBA 2D
luôn quay về camera trong không gian 3D. Atlas nội bộ có hai khung lơ lửng và
hai khung vươn tay. `Alert/Chase/Interact` chọn hàng truy đuổi; trạng thái khác
chọn hàng lơ lửng; `Weakened` hạ dáng/mờ nhẹ, `Captured` ẩn. Pause dừng thời gian
animation, giảm chuyển động giữ khung đầu của tư thế và bỏ lắc/lơ lửng.

Vị trí, tốc độ, route, nhìn/nghe, windup, sát thương và va chạm vẫn do AI/world
hiện có quyết định; sprite chỉ thay hình. Depth test giữ tường/kệ che ma,
depthWrite tắt để vùng alpha không che vật khác. Atlas 1254 px (~1,12 MB) tải
cùng origin qua BASE_URL; texture mỗi instance được dispose khi unmount; callback
tải muộn không cập nhật component đã hủy. Đang tải ảnh/lỗi ảnh/ngụy trang dùng model sculpt
trong `SpiritMeshModel`. Đây là billboard phẳng, không có góc lưng/hông riêng.
Màu vẽ giữ qua material unlit, chịu fog và depth test; ánh sáng không tạo khối
trên ảnh như mesh 3D. Texture chỉ đổi UV khi animation chạy, không upload lại
pixel theo frame.

Nguồn ảnh/prompt và quyền sử dụng ghi ở `DH-ART-SPRITE-001` trong
[Originality](ORIGINALITY.md), manifest `dh-spirit-sprite-001`. Không đổi tuning
hoặc schema gameplay. Acceptance VIS-09 kiểm tra atlas alpha thật, UV, animation,
pause/captured và gameplay regression.

## Ready room và field presentation — 25/12/2026

Theo phản hồi cần gần hơn về **toàn bộ cảm giác chơi**, sảnh chuyển sang ba
vùng: brief ngắn, chân dung nhân viên 3D, chuẩn bị trang bị. Cùng một nhân
viên đổi áo/túi theo kit carrier/quiet; số ô, kg và phần trăm tiếng động lấy
trực tiếp từ config. Đó là trang phục của kit, không phải hai nhân vật hoặc
nghề mới. Tay áo trong lượt dùng cùng bảng màu. Hướng dẫn ba bước mở qua
**Cách chơi** hoặc **Đọc hướng dẫn** trước khi bắt đầu, và tiếp tục nằm trong
pause khi đang chơi. Đóng hướng dẫn trả focus về nút mở.

Preview không tạo session, input hoặc audio. Chạy một canvas với AA và budget
Low; thở/xoay rất nhẹ bằng refs. Giảm chuyển động chuyển sang `frameloop=demand`
và giữ pose tĩnh. Canvas/mesh/material được giải phóng khi bắt đầu lượt hoặc
rời sảnh; kit/locale đổi không tạo runtime mới. Đây thay thế preview tĩnh của
bản 22/12, không chứng minh FPS hoặc mức sử dụng pin trên thiết bị thật.

`ArchiveShell` render đúng bounds geometry của world. `ArchiveSurfaces` sinh
canvas 256 px với seed cố định cho sơn ẩm/gạch/gỗ; texture là JSX con của
material, R3F sở hữu cleanup. `ArchiveEnvironment` có fitting trên tường/trần,
hai practical point lights, cộng một spotlight của đèn pin trong lượt; không
shadow/bloom động. `ArchiveRelic` thay primitive bằng chuông, vé và ca men nội
bộ; glyph trong HUD tương ứng với đồ trong túi thật. Atlas ma 2D theo phép
23/12 tiếp tục dùng nguyên tài sản hiện có.

**Read contract bổ sung:** `LitePrompt.item` là bản sao metadata
`definitionId/value/weight/behavior`, chỉ có khi target pickup đã qua cùng
kiểm tra reach/LOS/custody hiện có. HUD hiển thị tên VI/EN, điểm và kg; mất
target hoặc nhặt xong thì thẻ biến mất. Không đọc loot xuyên tường, không cấp
quyền nhặt từ UI, không đưa tham chiếu item mutable vào snapshot. Tương tác
vẫn revalidate tới lúc commit. Không đổi quota, clock, AI, seed, tải trọng,
hitbox, nguy hiểm, economy hoặc schema tuning.

Acceptance: LITE-11 được cập nhật cho hướng dẫn mở bằng nút; LITE-13 kiểm
kit preview → thông số thật khi vào lượt, metadata có reach/LOS/custody,
remap, focus, VI/EN và viewport hẹp. Provenance `DH-ART-FIELD-001`, manifest
`dh-ready-room-001`. Báo cáo kiểm tra: [Field presentation](testing/2026-12-25/field-presentation.md).

**Khoảng cách còn lại so với mong muốn đầy đủ:** Lite vẫn là solo một map,
một linh thể và ba cổ vật. Co-op buồng theo node của bản full chưa cùng world
Rapier với Lite; chưa party thám hiểm cùng bản đồ, roster nhân vật art final,
content/nhịp chơi đa dạng hoặc playtest độ vui. Thay đổi trình bày này không
nghiệm thu các hạng mục đó. Tuning tiếp tục chờ playtest theo contract.
