# Ready room và field presentation — 25/12/2026

Yêu cầu: đưa toàn bộ cảm giác chơi gần hơn với thể loại trong
[trang game người dùng gửi](https://quayma.garena.vn/VN/vn), gồm nhân vật,
cảnh 3D, UI và nhịp chơi. Đã đối chiếu trang quảng bá và chạy bản hiện tại
trước khi sửa. Đây là bản cải thiện trình bày để review; chưa tuyên bố tương
đương trải nghiệm hoặc chất lượng sản phẩm tham chiếu.

## Kết quả thực hiện

- Sảnh có chân dung nhân viên 3D, brief ngắn và chuẩn bị kit. Nhân vật dùng
  geometry mềm hơn, khuôn mặt, áo đi mưa, túi đeo, găng và giày nội bộ. Rig
  giữ tên joint để animation hiện có ở các cảnh khác tiếp tục hoạt động.
- Cùng nhân viên đổi outfit theo carrier/quiet; sức chứa, kg và % noise là
  dữ liệu thật từ `liteConfig`. Tay áo trong lượt dùng cùng bảng màu. Preview
  chỉ chạy presentation; giảm chuyển động giữ tĩnh, không tạo run/input/audio.
- Cảnh kho dùng canvas sơn ẩm/gạch/gỗ có seed, fitting trên tường/trần và
  practical lights. Cổ vật có mesh chuông/vé/ca men và glyph tương ứng trong
  túi. Đèn pin/găng được dựng lại; spotlight đặt trước lens để tránh chiếu
  thẳng vào tay. Bounds/collider/layout/seed hiện có tiếp tục dùng chung.
- HUD dùng các nút biểu tượng có tên truy cập, quota/HP/stamina/pin/timer thật,
  hướng dẫn theo trạng thái và thẻ tên/giá trị/kg của đúng món đang ngắm.
  Metadata prompt là bản sao sau cùng kiểm tra reach/LOS/custody; không đọc
  vật bị che hoặc biến UI thành owner của inventory.
- Hướng dẫn đầy đủ mở qua nút trước khi chơi, đóng trả focus; trong lượt tiếp
  tục dùng pause. VI/EN, phím đổi và touch vẫn đi qua input/preferences thật.
- Manifest gốc và public credits cập nhật `dh-ready-room-001`; không thêm
  dependency, tài sản bên ngoài, âm thanh hoặc nhạc.

## Kiểm tra

- `pnpm lint`: qua; gồm ranh giới module và cycle checks.
- `pnpm typecheck`: qua toàn workspace/tools.
- `pnpm test`: **629 pass / 11 skip**. Các test Node dependency graph,
  content asset preflight, visual GLB/LOD và atlas alpha đều qua. Test server
  chạy với quyền mở loopback; không giả định PostgreSQL fixture đã có.
- Nhóm unit có metadata mới, session, guidance, animation, camera và visual
  config: **46/46 qua**. Metadata kiểm reach/LOS, detached copy và biến mất
  sau thay đổi custody.
- `pnpm build` và `pnpm build:lite`: qua. Còn cảnh báo bundle Three/Rapier lớn
  và comment annotation của Zod; không coi build là chứng minh hiệu năng.
- `pnpm assets:visual:check`, `pnpm content:lite:check`: qua. Tuning/schema
  gameplay không đổi. Asset generator đã xuất manifest/credits public.
- Prettier các file sửa và `git diff --check`: qua.
- Kiểm tra Chromium thủ công trên Vite: chọn hai kit, guide modal, vào lượt,
  ảnh 1440 × 900 và 390 × 844; không page error hoặc tràn ngang trong lượt
  kiểm tra. Đây là viewport emulation, chưa thiết bị cảm ứng thật.

- Playwright production Lite: **15/15 qua**, gồm north-map Success, rút sớm,
  replay, kit tiếng Anh, guide/remap, pause/blur/context loss, touch/resize,
  static build không backend, settings persist và ba lượt liên tiếp.
- Playwright full cho các cảnh dùng chung rig (engine, Ghost Lab, visual
  workshop): **16 pass / 1 skip**. Pointer lock headed bị skip theo môi trường;
  không tính là đã qua. Không chạy lại toàn bộ E2E các module không liên quan.
- Sau chỉnh vị trí tay/nguồn sáng, bố cục timer mobile và đóng gói lại cả hai
  profile: **6/6 E2E UI/touch/settings qua** trên build Lite cuối. Bộ kiểm tra
  có assertion timer hiển thị một dòng ở 390 portrait/844 landscape/768 tablet.
- Điều hướng full entry → bàn trực → Lite → browser back: **1/1 qua** trên
  build full cuối. Tổng các test E2E khác nhau trong đợt: **32 pass / 1 skip**;
  sáu test chạy lại ở trên không tính thành test khác nhau.

Ảnh cuối trên Vite, chỉ chứa nội dung nội bộ của DA HANH; giữ trong output
review bị Git ignore, không là asset phân phối:
[ready room](../../../test-results/field-review/ready-room.png),
[quiet kit](../../../test-results/field-review/quiet-kit.png),
[field HUD](../../../test-results/field-review/field-hud.png),
[mobile lobby](../../../test-results/field-review/mobile-lobby.png),
[mobile HUD](../../../test-results/field-review/mobile-hud.png).
Kiểm trực tiếp xác nhận timer mobile một dòng và đèn không còn chiếu thẳng
vào tay.

## Giới hạn và việc còn lại

Bản Lite vẫn solo: một map, một linh thể và ba loại cổ vật. Chưa ghép party
cùng world Rapier, voice, progression online hoặc co-op đầy đủ vào lượt này.
Các room co-op theo node vẫn là luồng riêng. Ma dùng atlas 2D nội bộ đã được
cho phép trước đó, chưa có art riêng nhiều góc cho mọi loài.

Chưa có playtest với người dùng để chốt thẩm mỹ/độ vui/nhịp chơi, character
art production, benchmark GPU yếu hoặc QA thiết bị thật. Không thay balance
chỉ từ ảnh trang quảng bá. Việc tiếp theo trong roadmap cần kiểm chứng co-op
hai người rồi bốn người trên cùng map và mở rộng nội dung theo playtest.
