# Visual direction & asset pipeline — 14/12/2026

**Hướng hiện hành 27/12/2026:** Chủ dự án yêu cầu 2D. Entry mới dùng ga vẽ tay nhìn từ trên xuống, atlas Mai Khuê bốn hướng/hai bước, hai ma với ba trạng thái và ba cổ vật. Đây là asset runtime, không chỉ concept; [ảnh chơi thực](testing/2026-12-27/mini2d.md). Hướng 3D dưới đây được giữ làm lịch sử, không phải tiêu chí tiếp tục cho entry mặc định.

**Triển khai 26/12/2026:** [Nightshift art slice](NIGHTSHIFT_ART_SLICE.md) thêm
GLB Mai Khuê có skeleton/clip, Ma Chuông và tủ vé có Low thật. Lite thay ma
bằng model mới khi tải thành công; sprite cũ chỉ là fallback cho Lite và vẫn
giữ ở các consumer khác. Nhân vật chuẩn bị có front/side/back/face, pose,
expression và ánh sáng hiện trường; actor/collider gameplay không đổi.
Đây là art prototype cần review, chưa phải production character/24 loài.

**Phác thảo 26/12/2026:** [Storyboard và brief mỹ thuật](plans/2026-12-26/visual-storyboard.md)
đề xuất nâng chất lượng nhân vật có mặt/dáng/trang phục riêng, không gian và
24 loài trong pack. [Concept 01](plans/2026-12-26/assets/da-hanh-concept-01.png)
do image_gen tạo là hình tiền sản xuất, chưa phải model hoặc ảnh trong engine;
chưa thay rig/sprite/preset đang chạy. [Kế hoạch](plans/2026-12-26/README.md)
yêu cầu kiểm một nhân vật và một phòng dưới ánh sáng gameplay trước khi làm
hàng loạt. Những mục runtime dưới đây vẫn mô tả tài sản hiện có.

**Cập nhật 25/12/2026:** [Ready room và field presentation](LITE_GAMEPLAY.md#ready-room-và-field-presentation--25122026) thay nhân viên khối bằng rig mềm hơn, outfit theo kit, bề mặt canvas có seed, đạo cụ cổ vật và HUD. Preview có idle qua refs (giảm chuyển động dùng demand); gameplay giữ cap Low, có hai practical point lights và một torch spotlight. Đây là art prototype, chưa đạt nghiệm thu thẩm mỹ hoặc trải nghiệm co-op như game tham chiếu.

**Cập nhật 22/12/2026:** `/#lite` có lớp trình bày thám hiểm trong lượt solo:
surface dressing, biển chữ VI/EN sinh nội bộ, đèn/găng góc nhìn thứ nhất và
màn chuẩn bị dùng cảnh 3D tĩnh. HUD hướng dẫn theo túi thật. Chi tiết/giới hạn:
[Web Lite](LITE_GAMEPLAY.md), provenance `DH-DES-LITE-002` và manifest
`dh-lite-gameplay-001`. Đây vẫn là art prototype.

Dạ Hành dùng **Stylized Low Poly Horror Comedy**: cơ sở hạ tầng Việt Nam hư
cấu, ca trực mệt nhưng vẫn làm đúng quy trình. Đây là nâng cấp presentation
của các module đang tồn tại; không thay balance, hitbox, timing, capture,
authority hoặc biến sáu content pack thành sáu map gameplay hoàn thiện.

Mở **Xưởng hình ảnh** trên bàn trực hoặc `/#visuals` để duyệt bộ kit, mười
animation, cửa, capture/anomaly VFX, ba preset và accessibility. Đây là
preview trình diễn được ghi rõ trong giao diện. Nhiệm vụ/co-op vẫn chạy ở
các route và runtime hiện có.

## Art bible

| Lớp          | Quy tắc và triển khai                                                                                                                                                                                                                                                           |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Characters   | Nhân viên bảo trì với áo đi mưa, bảng tên, túi đeo lệch, găng/giày và mặt geometry. Từ 25/12 rig dùng capsule/sphere mềm hơn, giữ tên joint/animation hiện có; outfit carrier/quiet của cùng nhân viên theo kit thật. Không thay capsule gameplay.                              |
| Ghosts       | Cập nhật theo phép mới 23/12/2026: sprite 2D camera-facing, atlas alpha 2 × 2 với hai khung lơ lửng/hai khung truy đuổi. Vị trí/AI vẫn ở world 3D; tường che bằng depth test. Sculpt trước được giữ làm fallback/ngụy trang. Chưa có góc lưng/hông hoặc art riêng cho mọi loài. |
| Environments | Sơn xanh mực, chân tường tối, viền đồng, cửa gió, ống, quạt chậm và practical lamps. Chi tiết chỉ trang trí, không thêm collider hoặc thay clearance của map. Map preview vẫn là công cụ blockout/debug.                                                                        |
| Artifacts    | Giữ primitive/kích thước định nghĩa hiện có, thêm vòng khóa, thẻ giấy và đinh tán trên đồ hộp; mặt nhám không dùng noise texture. Không biến ảo ảnh thành vật nhặt.                                                                                                             |
| Equipment    | Polymer xanh tối, màn đọc ngọc ổn định, núm sáu cạnh và vạch đồng. Các đèn mesh không tự tạo point light.                                                                                                                                                                       |
| Lighting     | Fog xanh đêm, hemisphere bounce, một key ấm có shadow và tối đa ba practical point lights trong rig. Đọc hình qua giá trị sáng tối, không phụ thuộc bloom.                                                                                                                      |
| Materials    | Flat shading cho prop mặt vát; nhân viên dùng bề mặt bo, kho Lite có canvas plaster/tile/wood sinh bằng seed cố định. Roughness chủ yếu 0.9–1, emissive có chọn lọc. Palette/outfit từ `src/config/visual.ts` và CSS tokens tương ứng.                                          |
| UI           | Bảng nghiệp vụ nền mực, viền đồng, điểm nhấn ngọc/tím. VI/EN, focus, tương phản cao, cỡ chữ và responsive giữ nguyên; bổ sung preset và controls VFX có tác dụng thật.                                                                                                          |
| VFX          | Capture: lục giác co hướng vào, hạt bay lên, vòng tiến trình. Anomaly: contour tam giác và hạt tỏa. Luôn có cue hình học ổn định; decoration không quyết định gameplay.                                                                                                         |

Không dùng hình ảnh/moodboard/model/motion capture của game tham chiếu.
Các hình này được thiết kế trong code theo brief; provenance tại
[originality](ORIGINALITY.md#visual-kit--dh-visual-kit-001) và
[manifest](../assets/licenses.json). Placeholder cần được artist review trước
khi gọi là final/production art.

## Animation và runtime

**Presentation hiện tại:** ma dùng atlas 2D do image_gen tích hợp tạo theo phép
của người dùng. Chi tiết tại [Web Lite](LITE_GAMEPLAY.md#ma-2d-di-chuyển-trong-kho-3d--23122026)
và `DH-ART-SPRITE-001` trong [Originality](ORIGINALITY.md). Tư thế vươn tay
lấy từ state thật; animation chỉ đổi UV/transform refs, không cập nhật React
theo frame. Model sculpt và các budget dưới đây tiếp tục dành cho fallback.

Art pass linh thể 23/12/2026 có bề mặt sculpt và map màu/bump sinh nội bộ;
nguồn/giấy phép tại `DH-ART-SPIRIT-002` trong [Originality](ORIGINALITY.md).
Low dùng mesh ít đỉnh và texture 64 px; các mức khác dùng 128 px. Tổng bề mặt
linh thể dưới 8.500 vertices theo test budget; chưa dùng số này để tuyên bố FPS.
Riêng linh thể dùng smooth normals để đọc hốc mặt/nếp vải; roughness da 0,82,
vải 0,98, bump nhẹ. Các prop vát trong kit tiếp tục dùng flat shading.
Texture/geometry được khai báo JSX để R3F giải phóng cả khi thay LOD. Callback
upload/compute normals ổn định, không làm bẩn texture theo mỗi snapshot HUD.

Trong `/#visuals`, chọn **Linh thể 2D · cận cảnh** để xoay/zoom model, duyệt trạng
thái lơ lửng/truy đuổi/suy yếu/đã thu giữ và pause. Cận cảnh dùng giá trị ánh
sáng nền/key/torch hiện có của Lite; không nâng ánh sáng gameplay hoặc thêm
nguồn sáng riêng vào model. Điều khiển nhân viên/hiệu ứng/cửa khóa trong góc
xem này; đổi về phòng khôi phục điều khiển. Đây là preview art, không là lượt chơi.

`PlayerAnimations` dùng chung rig cho solo/hub và co-op: blend 0.16–0.18 s,
giữ footfall phase khi walk/run, cadence theo quãng đường thực để giảm trượt chân
khi tải nặng, arm swing ngược chân, reach interaction, hai tay carry/capture, crouch và
incapacitation. Hai mixer upper/lower giữ bước đi khi đang carry; hết carry
phải trả về idle sạch. Frame loop cập nhật refs, không set React state.

Ghost lab nhận vị trí/heading thực; network model dùng interpolated pose.
Float/lean là chuyển động phụ nhỏ và không đổi tọa độ authoritative. Solo
sliding door tiếp tục theo interpolation của collider thật; network cửa
hạ/nâng theo snapshot và exponential smoothing. Preview cửa chỉ để duyệt art.
Quạt, bụi và hiệu ứng nhận pause; reduced motion giữ pose/cue tĩnh.

## Chất lượng và accessibility

| Preset           | DPR tối đa | Key shadow | Point lights trong rig | Bụi | Bloom          | Contact    |
| ---------------- | ---------- | ---------- | ---------------------- | --- | -------------- | ---------- |
| Low              | 1          | Tắt        | 1                      | 24  | Tắt            | Tắt        |
| Medium, mặc định | 1.25       | 1024       | 2                      | 64  | Tắt            | Soft decal |
| High             | 1.5        | 2048       | 3                      | 128 | Mesh được chọn | Soft decal |

Particle mỗi signal = 1/4 budget bụi; hiệu ứng sống theo lease/snapshot của
module và unmount khi hết. Xưởng có thêm Drei ContactShadows resolution 256,
không đặt capture toàn bản đồ. LOD chuyển cửa gió và đèn theo khoảng cách,
preset thấp chuyển sớm hơn. Không ghi target FPS như số đã đo.

Selective bloom dùng hai composer: pass bloom thay material của mesh không
có `userData.bloom` bằng black occluder, rồi cộng vào base và OutputPass.
Khôi phục material/background trong `finally`; dispose pass, render target,
shader và dark material khi đổi chất lượng/rời cảnh. Final render target dùng
MSAA tối đa 4 samples theo GPU để giảm răng cưa ở High. Chỉ High bật để giới
hạn chi phí GPU. Không đổi tone mapping hoặc material shared ở simulation.

Preferences lưu cùng `dh.interface.preferences.v1`, migrate mặc định an toàn:
**giảm nhấp nháy bật**, **rung camera tắt**, chất lượng Medium. Giảm chuyển
động từ OS luôn thắng tùy chọn ứng dụng. Giảm nhấp nháy bỏ pulse scale và
CSS orbit; cue/caption/timing vẫn có. Camera bob chỉ hoạt động khi bật cả
bobbing trong sandbox lẫn rung camera, và không reduced motion. Không thêm
camera kick, strobe hay flash toàn màn hình.

## Asset pipeline đang chạy

- `ModelPipeline`: GLTFLoader hỗ trợ GLTF/GLB, Meshopt decoder và KTX2Loader
  `detectSupport(renderer)`, một worker/view; Basis decoder dùng đường dẫn
  cùng origin qua Vite BASE_URL. Không tải decoder từ CDN.
- Đèn `shift-lantern.glb` được tạo từ geometry gốc, có bản low `.gltf` +
  `.bin`. `GltfFixture` tải thật trong hub/xưởng và dùng Three LOD; nếu lỗi,
  giữ shell procedural. Unmount/late load dispose geometry/material/texture,
  đóng ImageBitmap, abort LoadingManager và kết thúc decoder workers; không giữ cache toàn cục.
- Ánh sáng **vertex bake** trên đèn là static directional + ambient irradiance
  tính khi generate, xuất COLOR_0 và KHR_materials_unlit để không chiếu hai lần.
  Đây không phải full-scene GI hoặc lightmap occlusion bake. Không bake cửa,
  người hay linh thể chuyển động. Scene gameplay dùng ánh sáng runtime.
- Chi tiết viền trạm, bụi và motes dùng InstancedMesh; vị trí deterministic,
  material/geometry do R3F owner dispose. Chỉ một draw cho mỗi nhóm cùng loại.
- KTX2/Basis texture compression đã có loader/transcoder local; kit hiện
  dùng vertex colors và SVG, **chưa có texture KTX2 do artist cung cấp hoặc
  batch encoder chạy trong repo**. Không ghi đã đo mức nén/VRAM.

Để thay placeholder bằng production asset: export glTF 2.0, mét/Y-up,
apply transforms, bounds/pivot rõ, collider đơn giản độc lập, export action
names theo rig contract và các bản LOD ở cùng origin. Với textured asset,
encode bằng công cụ Basis Universal/KTX Software được pin trong pipeline
studio; dùng KHR_texture_basisu, chọn color space sRGB cho base/emissive,
linear cho normal/ORM, kiểm tra mipmap và fallback trên GPU mục tiêu. Manifest
phải có source/creator/licenseEvidence/modifications/status trước khi nhập.
Không tự tải optimizer chưa pin hoặc giả vờ đã chạy encoder khi chưa cài.

```sh
pnpm assets:visual:build   # regenerate original GLB/glTF/LOD, copy pinned decoder, publish credits
pnpm assets:visual:check   # exact-byte check, manifest/paths/status, parse GLB and validate LOD
```

Nguồn là `tools/build-visual-assets.mjs`; output commit trong
`apps/client/public/assets/models/`. Decoder Apache-2.0 có README, LICENSE và
NOTICE cùng build. Manifest và credits được xuất vào `public/assets/` và có
link tại xưởng. Dependency lock không đổi; không thêm thư viện renderer.

## Acceptance và giới hạn

| ID     | Kiểm chứng                                                                                                                                                        |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| VIS-01 | Preset budget và OS reduced motion override; camera shake default off: `config/visual.test.ts`, `ui/store.test.ts`.                                               |
| VIS-02 | Carry/idle restore và hai layer độc lập: `AnimationManager.test.ts`; preview duyệt cả mười state.                                                                 |
| VIS-03 | Smoothing không phụ thuộc 30/60/144 FPS, pause không dịch chuyển: `visual.test.ts`.                                                                               |
| VIS-04 | GLB parse thật, COLOR_0 bake, bounds, LOD ít vertices, external buffer ranges: `tools/visual-assets.test.mjs`.                                                    |
| VIS-05 | Shared GPU geometry/material/texture dispose đúng một lần: `ModelPipeline.test.ts`; decoder byte/provenance check trong CLI.                                      |
| VIS-06 | Chromium duyệt Low/Medium/High, GLB/glTF requests, animation/effect/door/pause, reload preferences, renderer errors và viewport 390 px: `visual-quality.spec.ts`. |
| VIS-07 | Dáng linh thể áo rủ, đầu phủ, ngón tay và hướng mặt +Z đọc được trong engine; vẫn cần review thẩm mỹ của người dùng.                                              |
| VIS-08 | Mesh/UV/normal hữu hạn, LOD/map có budget; cận cảnh đóng băng khi pause, Captured ẩn và quay về phòng: `spiritGeometry.test.ts`, `visual-quality.spec.ts`.        |

Các kiểm tra tự động không thay artist review, playtest độ đọc hình trong
cả nhiệm vụ, VRAM/FPS profiling, kiểm tra màn hình nhấp nháy, WAN hoặc QA
thiết bị thật. Chưa có skeletal GLB production, retargeting/IK, baked GI toàn
map hoặc concept riêng cho mọi ghost/artifact/equipment trong sáu pack.

## Kết quả kiểm tra trong workspace — 14/12/2026

`pnpm check` đã pass: format, lint/boundaries, các content gates,
`assets:visual:check`, TypeScript strict, **501 Vitest tests pass / 7 PostgreSQL
tests skip** do chưa có cấu hình DB, asset CLI tests và production build.
Build vẫn cảnh báo chunk lớn (Three/Rapier và các module dùng chung); chưa
coi đây là nghiệm thu hiệu năng.

Các suite Playwright đã chạy qua cho UI/accessibility, sandbox movement/carry,
căn cứ, Ghost Lab, map diagnostics, multiplayer hai client và visual workshop.
Một kiểm tra pointer lock được skip theo điều kiện môi trường Chromium headless
hiện có. Workshop có ảnh Low/Medium/High và 390 px; co-op có ảnh thế giới sau
đóng cửa authoritative, đồng bộ/reconnect và không page errors ở cả hai client.
Kiểm thử cửa dùng đồng đội đứng trong tầm 2.5 m, không hạ yêu cầu khoảng cách để
phù hợp test. Ảnh nằm trong output Playwright; viewport emulation không là QA
thiết bị cảm ứng thật. Chưa có kiểm tra screen reader, GPU/VRAM hoặc texture
KTX2 production.
