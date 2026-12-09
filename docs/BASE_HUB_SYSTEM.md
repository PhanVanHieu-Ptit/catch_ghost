# Trạm Điều Tra Số 13 — Base Hub

Runtime **09/12/2026**, theo yêu cầu Base Hub tám khu vực. Mở nút **Vào căn cứ
3D** tại trang chủ hoặc `/#base`. Đây là blockout 3D solo chơi được, không phải
căn cứ co-op/Persistent MVP hoàn chỉnh; tuning chưa được playtest.

## Hành vi và phạm vi

| Khu vực                | Tương tác thực tế                                                                                               |
| ---------------------- | --------------------------------------------------------------------------------------------------------------- |
| Phòng điều hành        | Chọn một mission catalog thật, mở solo hoặc tạo phòng Colyseus tại Mission Operations; nâng cấp/mở các khu vực. |
| Kho cổ vật             | Đặt/đổi cổ vật đã sở hữu vào bốn ô; hình khối trưng bày cập nhật trong cảnh.                                    |
| Phòng nghiên cứu       | Nghiên cứu sáu loài; linh thể active hỗ trợ tăng tốc; mở manh mối/công thức; tiến độ lưu giữa phiên.            |
| Khu sinh thái linh thể | Chăm sóc, đổi liên kết active/archive; các linh thể active hiện trong cảnh.                                     |
| Xưởng chế tạo          | Trừ vật liệu/ngân sách một transaction, tạo thiết bị vào kho căn cứ; recipe chuyên sâu cần dự án hoàn tất.      |
| Khu nghỉ ngơi          | Khu nghỉ có ghế, chăm sóc miễn phí; mở bằng nâng cấp.                                                           |
| Phòng mô phỏng         | Tập di chuyển qua bốn mốc đánh số trong 60 giây bằng motor thật; lưu số lượt hoàn tất, không thưởng tiền/XP.    |
| Thư viện hồ sơ         | Đọc lại manh mối nghiên cứu không tốn comfort/tài nguyên; mở bằng nâng cấp.                                     |

WASD/phím mũi tên, kéo chuột/ngón tay để nhìn; E hoặc nút tương tác khi nhìn
quầy trong tầm 3 m. Joystick cảm ứng dùng lại input hiện tại. Escape đóng quầy
hoặc pause, mất focus pause di chuyển/nghiên cứu. Có chất lượng thấp/cao,
góc nhìn thứ ba và độ nhạy. Không bobbing, nhấp nháy hoặc cue bắt buộc âm thanh.
UI dùng khóa VI/EN. Các lựa chọn accessibility chung tiếp tục qua UiStore.

Trang trí dùng tám socket cố định, nằm ngoài đường đi. Ba vật trang trí tái sử
dụng, mỗi loại một vị trí, đặt/di chuyển/xoay 90°/cất miễn phí; thay vật cùng
socket chuyển vật cũ về kho. Không có free-form placement hoặc vật lý trang trí.
Cửa khóa có collider thật, được gỡ khi upgrade commit; không chỉ đổi nhãn UI.

## Domain và kiến trúc

- `shared/base.ts`: `BaseState`, `BaseUpgrade`, `ResearchProject`, `GhostHabitat`,
  `DecorationPlacement`, `CraftingRecipe`, actions và grants.
- `content/base.default.json` + `base.ts`: tuning/catalog có Zod validation,
  kiểm tra tham chiếu và save schema. Đồng bộ `cfg.baseRuntime`, default/schema
  và content catalog bằng `pnpm content:base:sync`; CI `content:base:check`.
- `game-core/base.ts`: BaseSystem thuần, transaction atomic, owner/phase/revision
  guards; không DOM, renderer, clock, transport hoặc storage.
- `runtime/BaseSession.ts`: dùng lại `PlayerController`, `InputManager`, Rapier
  `PhysicsWorld`, `GameLoop` và registry. Motor fixed timestep hiện có; cảnh và
  UI nhận snapshot 10 Hz, không set React state mỗi frame.
- `rendering/BaseScene.tsx`: primitives/lighting/labels; camera hiện có.
- `runtime/BaseController.ts`: solo authority, queue + Web Locks nếu có,
  localStorage compare-before-write, save/import/export/recovery; dispose
  physics/input/registry, listeners/interval/canvas theo lifecycle.

## Luật chăm sóc và tiến trình

Không dùng ngày đăng nhập hoặc đồng hồ offline. Không chết đói, mất loài, mất
comfort, tăng/giảm nghiên cứu theo thời gian vắng mặt. Trạm ban đầu bàn giao một
liên kết **Ma Chuông** cùng cổ vật huấn luyện, ghi rõ là nội dung làm quen, không
phải đồ đã capture. Ngân sách 150, vật liệu 12, capacity 2, hai care action ban đầu.

Mỗi settlement nhiệm vụ thường làm giảm comfort các liên kết active 5 điểm,
floor 30; khôi phục hai care action. Mỗi action miễn phí tăng 10, trần 100.
Không refresh bằng reload/login. Training/SystemAbort không grant/reset/loss.
Từ floor 30 vẫn đạt ngưỡng nghiên cứu 50 bằng hai lượt miễn phí. Lưu cả receipt
mission ID và counter; retry settlement không lặp grant, care reset hoặc loss.

Capture/extract thực tế mở liên kết loài, không nhân linh thể để bán. Capacity
đầy đưa loài vào archive; đổi active/archive miễn phí. Archive không giới hạn
và không xóa discoveries. Không có trade, breeding hoặc release farm.

Nghiên cứu lần đầu cần loài active/comfort ≥50, tốn 10 comfort và 10 ngân sách.
Thời lượng 12 giây active play, bước tối đa 1/30 s qua adapter; chọn một linh
thể active (kể cả loài đang nghiên cứu) hỗ trợ ×1,25. Nâng bàn phân tích ×1,5.
Dự án đang chạy khóa việc archive loài chủ hoặc assistant; pause/thoát giữ tiến
độ, không trừ cost lần nữa. Hoàn tất cấp 5 research một lần, mở clue và recipe.
Đọc lại không trừ hoặc cấp thưởng. Recipe baseline không cần care/research.

Nâng cấp tức thì, một lần, kiểm tra credits/research prerequisite trước commit;
research là tổng tích lũy, không bị tiêu. Mở từng khu rest/simulation/archives
40; capacity 2→4 tốn 60 và cần research 5; bàn nghiên cứu tốn 50 và cần research 5.
Không bán level vô tác dụng. Tuning authoritative cho hub là `baseRuntime`;
proposal socket modules/comfort cũ ở `cfg.base` vẫn lưu lịch sử, không được load.

## Kết nối nhiệm vụ và authority

Phòng điều hành mở **Mission Operations hiện có**, giữ mission vừa chọn. Nút mời
tạo room Colyseus thật; liên kết `/#missions?room=...` tự join room tương ứng,
vẫn có mã phòng để gửi thủ công. Không tự gửi tin nhắn hoặc mở kết nối giả.
Thoát từ nhiệm vụ mở qua căn cứ sẽ quay lại căn cứ.

Chỉ adapter của **solo MissionSystem** nhận manifest + reward sau `Settlement`,
chuyển credits/research sang **ngân sách trạm riêng**, cấp bốn vật liệu nếu actor
Extracted, và chỉ cấp artifact/species từ cargo `extracted`. Receipt bền trong
base save. Ngân sách trạm và ví nhân vật hiện có là hai nguồn chi tiêu độc lập;
không phải ví kinh tế hợp nhất và không chuyển đổi qua lại. Online settlement
không được nhập vào local base. Không nhận grant từ input hoặc JSON network.

Thiết bị chế tạo nằm trong kho căn cứ có số lượng lưu bền; **chưa nối vào
inventory/loadout nhiệm vụ**, không tuyên bố có tác dụng trong chuyến đi. Có
chọn/mời/khởi chạy nhiệm vụ thật, nhưng mission graph hiện có chưa chuyển thành
mission 3D. Chưa có shared online base, guest visit/build permissions qua mạng,
account authentication, PostgreSQL/Redis persistence hoặc đồng bộ cloud.

## Lưu và khôi phục

Key `da-hanh.base.v1`, `version:1` + `contentVersion`. Autosave sau transaction
và mỗi nhịp nghiên cứu active. Schema kiểm tra bounds, ID, unique slots/species,
upgrade prerequisite, research/assistant consistency, thiết bị và archive.
Unknown version/catalog không tự migration/reset; giữ dữ liệu gốc, chặn mutation
và cho export bản gốc, restore JSON hợp lệ hoặc tải lại state.

Quota/quyền storage thất bại hiển thị unsaved, giữ bản trong RAM để export/retry.
Tab cũ thấy raw save khác sẽ dừng mutation đến khi reload. Web Locks serialize
các tab cùng origin nếu trình duyệt hỗ trợ; fallback compare-before-write không
phải transaction database và không bảo đảm atomic giữa các process. Import là
thao tác chủ ý thay thế save, không dùng làm dữ liệu tin cậy trên server.
Reload/restore thành công khởi tạo lại world và đưa người chơi về điểm xuất phát
an toàn, khôi phục đúng collider cửa kể cả khi bản lưu cũ chưa mở khu vực.
Không có migration từ một base schema cũ vì đây là phiên bản đầu.

## Kiểm tra

`BaseSystem.test.ts`, `BaseController.test.ts`, `BaseSession.test.ts` kiểm tra
transaction, permissions, offline/care/receipts, research assistance, crafting,
placements, save validation/recovery/conflict và collider gates. Playwright
`base-system.spec.ts` kiểm tra trạm 3D, quầy, nâng cấp/trang trí/lưu/khôi phục,
research/craft và lời mời room thật; các kết quả thực thi ghi trong báo cáo nhiệm vụ.
Không suy ra mobile/tablet đã được hỗ trợ đầy đủ từ CSS hoặc joystick.
