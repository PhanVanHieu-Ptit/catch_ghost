# Nightshift art slice — bằng chứng 26/12/2026

Phạm vi: phần kỹ thuật DH26-A/B của [roadmap](../../plans/2026-12-26/README.md).
Baseline HEAD `70fe83c` với working tree có thay đổi staged sẵn; không reset,
commit hoặc stage lại thay đổi của chủ dự án. Node `v22.22.3`, pnpm `10.33.0`.
Đặc tả: [Nightshift art slice](../../NIGHTSHIFT_ART_SLICE.md).

## Kiểm tra kỹ thuật

| Kiểm tra                                                         | Kết quả                                                             | Bằng chứng                            |
| ---------------------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------- |
| Lint + boundary/cycle checks                                     | Pass                                                                | [lint.txt](logs/lint.txt)             |
| TypeScript toàn workspace và tools                               | Pass                                                                | [typecheck.txt](logs/typecheck.txt)   |
| Unit/integration + asset CLI                                     | 632 Vitest pass, 11 PostgreSQL skip; các asset/dependency CLI pass  | [tests.txt](logs/tests.txt)           |
| Asset parity, skin deformation, LOD/bounds và provenance hiện có | Pass                                                                | [assets.txt](logs/assets.txt)         |
| Full build                                                       | Pass, còn warning chunk lớn và annotation Zod                       | [build-full.txt](logs/build-full.txt) |
| Lite build                                                       | Pass, còn warning tương tự                                          | [build-lite.txt](logs/build-lite.txt) |
| Playwright Lite                                                  | 18 pass / 3,7 phút; Chromium headless, gồm viewport cảm ứng giả lập | [e2e-lite.txt](logs/e2e-lite.txt)     |
| Format toàn repository                                           | Pass sau khi sửa định dạng Visual Direction                         | [format.txt](logs/format.txt)         |

Lần test đầu bị sandbox chặn socket localhost (`EPERM`), không phải kết quả
pass; giữ [log lần bị chặn](logs/tests-sandbox.txt). Chạy lại bộ test hiện có
với quyền mở localhost đã pass như bảng. 11 test DB không được tính pass vì
chưa có cấu hình PostgreSQL. Không kiểm production multiplayer/DB trong slice này.

## Asset thực tế

[Thông số glTF](asset-metrics.json) đếm POSITION accessor dùng chung một lần;
không nhân số đỉnh theo từng material primitive. Không coi metadata này là
draw calls/VRAM/FPS thực tế.

| Asset     | GLB thường   | GLB Low      | Đỉnh thường / Low |
| --------- | ------------ | ------------ | ----------------- |
| Mai Khuê  | 817.456 byte | 370.788 byte | 12.997 / 5.355    |
| Ma Chuông | 107.680 byte | 58.520 byte  | 3.125 / 1.693     |
| Tủ vé     | 264.084 byte | 98.184 byte  | 9.672 / 3.528     |

Mai Khuê có 11 bones và 12 clip; test parse thực, kiểm skin weight và xác
nhận Walking làm vertex biến dạng. Tủ có footprint/bounds bằng cover cũ.
Generator dùng dependency Three.js hiện có; cảnh báo exporter normalize
normal attribute không phải lỗi export. Model là prototype author bằng mã,
chưa có material texture hoặc animation production được artist review.

## Ảnh trong engine và smoke render

Ảnh do Playwright chụp từ build Lite, không phải concept render hoặc ảnh từ
game tham khảo: [chính diện](images/mai-khue-front.png),
[bên hông](images/mai-khue-side.png), [phía sau](images/mai-khue-back.png),
[cận mặt](images/mai-khue-face.png),
[ánh sáng hiện trường](images/mai-khue-field-light.png),
[viewport 390 px](images/mai-khue-mobile.png),
[lượt solo với bảng giao ca](images/ticket-office-field.png).

[field-render.json](field-render.json) ghi smoke ngắn trong scene chơi thật:
1280 × 720, DPR 1, **SwiftShader/Vulkan**, 36 frame samples; draw calls 108,
triangles 12.614. GPU timer không có; texture bytes là estimate nguồn, không
phải VRAM. Đây không phải phép so sánh baseline hoặc chứng nhận FPS/memory
trên desktop/mobile thật. [Lần lưu bằng chứng](logs/render-evidence.txt)
chạy lại một case đã pass sau khi thêm ghi file JSON; không đổi runtime.

## Finding và điều chỉnh

- Bản mặt đầu lộ các mesh má/hàm giao nhau: đã thay bằng một bề mặt sculpt
  có jaw/cheek/socket/nose; giảm fill portrait và sửa silhouette vai/gối.
- Metadata `pivot` dạng chữ bị loader thực tế coi là pivot vector: đổi thành
  `originDescription`; test kiểm mọi matrix/position hữu hạn và fixture bounds.
- Các select pose/expression bổ sung accessible name rõ; frontend VI/EN và
  kiểm chọn bằng bàn phím trong viewport hẹp.
- DisposeModel nay giải phóng skeleton/bone texture có dedup; presenter reset
  binding và pose khi thay model; fallback unmount khi GLB đã sẵn sàng.

## Phần chưa nghiệm thu

DH26-A chưa có concept/turnaround hoàn thiện cho ba NPC và toàn bộ biểu đạt
mỹ thuật; DH26-B chưa đóng review thẩm mỹ, skinning/animation production,
set phòng Ga tàu số 0 đầy đủ hoặc budget/QA thiết bị thật. Prototype hiện
dress map kho cũ; chưa thay nó thành Ga tàu số 0 của campaign.

DH26-C–G chưa triển khai trong slice: chưa hai nhiệm vụ story liền mạch trên
map 3D, authoritative co-op cùng map, tiến trình hợp nhất, ba nhân vật còn
lại/NPC hoặc toàn bộ sáu chương/24 loài. Không suy ra các mốc này đã xong từ
model/room asset hoặc test networking cũ.
