# Nightshift art slice — 26/12/2026

Triển khai phần kỹ thuật đầu của [roadmap DH26-A/B](plans/2026-12-26/README.md).
Đây là model và environment prototype chơi/xem được; chưa chốt quality gate
mỹ thuật hoặc triển khai sáu map/campaign/co-op. Giữ nguyên thay đổi đã có
trong working tree; không sửa gameplay tuning, protocol, save hoặc dependency.

## Người chơi thấy gì

Mở `/` hoặc `/#lite`: Mai Khuê thay nhân viên procedural trong màn chuẩn bị
khi GLB tải được. **Hồ sơ Mai Khuê** có front/side/back/face, sáu pose và sáu
expression; chế độ **Ánh sáng hiện trường** dùng GLB Low và cùng ánh sáng
nền/key với Lite. Bộ kit chọn độc lập, không biến nhân vật thành nghề khác.
Tay áo góc nhìn thứ nhất dùng cùng màu teal; slots/kg/noise vẫn theo kit thật.

Trong lượt solo hiện có, Ma Chuông dùng model 3D rỗng với các đoạn chuông/thẻ
vé. State từ AI thật quyết định cảnh báo, chase/weakened/captured và pause;
animation không lái AI hoặc va chạm. Tủ vé/bảng giao ca/counter bám fixtures
thật, không thêm lối đi hoặc interaction giả. Đây vẫn là Kho Lưu Trữ Mưa;
không gọi map kho hiện tại là toàn bộ Ga tàu số 0 của chương truyện mới.

Không có nút chọn bốn người, NPC, capture hoặc tiếp chương giả. Các phần đó
tiếp tục theo roadmap sau bước art mẫu.

## Asset, representation và ownership

| Asset                | Nguồn                                                                                                   | Tích hợp                                                                                  |
| -------------------- | ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Mai Khuê thường/Low  | `tools/build-nightshift-assets.mjs`: sculpt liên tục cho mặt, loft áo/quần, tóc, prop; 11 bones/12 clip | `NightshiftInvestigator`, preparation; rig cũ chỉ fallback                                |
| Ma Chuông thường/Low | Đoạn chuông rỗng, khung và giấy treo nguyên bản                                                         | `NightshiftBellSpirit` trong Lite; sprite cũ fallback, các scene khác giữ presentation cũ |
| Tủ vé thường/Low     | Drawers/material groups, bounds 3.6 × 2.1 × 1.1 m                                                       | `TicketOfficeDetails` scale/position theo shelf fixture; Low giảm số ngăn                 |

Sáu file nằm tại `apps/client/public/assets/models/nightshift/`. GLB texture-free,
vật liệu PBR; không có texture KTX2 mới hoặc asset artist bên ngoài. Đây là
asset author bằng mã, chưa phải hand-painted production character theo concept.

`NightshiftAsset` sở hữu ModelPipeline/mô hình cho mỗi instance: abort load,
late completion, detach, cleanup mixer và GPU. Không cache scene/skeleton toàn
cục. Fallback unmount khi model đã sẵn sàng. `disposeModel` dedup cả skeleton
và bone texture dùng chung. `InvestigatorPresentation` cập nhật mixer/facial
nodes, chỉ dùng refs/frame loop, không set React state theo frame.

`ArchiveLighting` chia sẻ baseline với gameplay; portrait thêm một fill light.
Field preview lấy preset Low/DPR cap hiện có, không chứng nhận số FPS bằng
một ảnh tĩnh. Portrait load GLB thường; đổi field light thay LOD có cleanup.

## Build, kiểm chứng và ranh giới

```sh
pnpm assets:nightshift:build
pnpm assets:visual:check
pnpm typecheck
pnpm lint
pnpm test
pnpm build:lite
pnpm test:e2e:lite
```

`assets:visual:build` cũng tạo lại sáu GLB; `assets:visual:check` kiểm byte parity
và parse/deformation/LOD/fixture bounds. [Acceptance NS-ART](design/acceptance-matrix.md)
và [báo cáo thực chạy](testing/2026-12-26/nightshift-slice.md) tách chất lượng
engineering khỏi đánh giá thẩm mỹ. Provenance: `DH-ART-NIGHTSHIFT-001`,
manifest `dh-nightshift-slice-001`.

Chưa có skinning mềm ở mọi mép áo, IK/retarget production, toàn bộ animation
được artist polish, ba nhân vật còn lại, NPC hoặc đủ set phòng Ga tàu số 0.
Chưa QA thiết bị thật hoặc chứng nhận memory/GPU soak. Kết quả headless là
smoke/regression, không là ngân sách hiệu năng desktop/mobile đã đạt.

Bước tiếp theo cần hoàn thiện review/finding mỹ thuật DH26-A/B, rồi làm
DH26-C: hai mission chương đầu, story/world mapping và settlement/save thật.
Không ghép nhiều terminal hoặc dùng xem thoại để unlock nhiệm vụ.
