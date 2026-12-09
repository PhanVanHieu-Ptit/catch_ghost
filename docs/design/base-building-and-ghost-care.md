# Base Building và Ghost Care

**Runtime 09/12/2026 — Base Hub:** [Trạm Điều Tra Số 13](../BASE_HUB_SYSTEM.md) có tám khu vực 3D solo, quầy tương tác dùng motor hiện có, nghiên cứu/chăm sóc không phạt offline, chế tạo/kho căn cứ, nâng cấp, trang trí và save versioned. Phòng điều hành nối nhiệm vụ và lời mời Colyseus thật. Tuning `cfg.baseRuntime` thay proposal base cũ trong phạm vi hub; chưa shared online base, ví hợp nhất, transfer loadout hoặc DB. Chưa hoàn tất gate Persistent MVP.

**Ưu tiên:** P0 menu trạm/debrief và Harness; P1 socket modules/collection/care;
P2 trang trí và free-form xây dựng nếu có brief riêng.
Tuning: `cfg.base`, `cfg.economy`, `content.baseModules`.
Phụ thuộc: [progression](progression-and-economy.md), [narrative](world-and-narrative.md).

## Căn cứ và module rules

Trạm 13 là hub riêng của mỗi tài khoản; nhóm ghé trạm host để chuẩn bị, không
được tự tiêu tiền hoặc chỉnh module của host. Bất kỳ build/purchase chỉ áp
dụng ngoài nhiệm vụ; không đổi stats của loadout đã Deploy.

P0 là UI hub với upgrade Harness cơ bản, không giả là xây căn cứ. P1 thêm
socket có type và module unlock; số socket ban đầu theo config.

| Module | Công năng P1 | Điều kiện |
| --- | --- | --- |
| Research Desk | Phiên nghiên cứu loài, mở mục hồ sơ mở rộng | Credits/module cost và totalResearch đạt required; không tiêu research. |
| Habitat | Care/comfort, xem loài active | Không khóa việc lưu archive species link khi chưa có module. |
| Workbench | Efficient Coil/sidegrade thiết bị | Harness cơ bản vẫn mua ở quầy trạm, không retroactively khóa nâng cấp P0. |

Module đặt vào socket tương thích rỗng; mua/build là một transaction. Build
duration baseline tức thì, không đợi real-time hoặc trả tiền bỏ qua. Di chuyển
module giữa socket phù hợp miễn phí; cất module vào kho không bán/phá hủy nó.
Module đã owned không mua lặp; nâng level theo max/cost rule dùng module base
cost thay minimum upgrade cost. P1 level tăng phần trình bày/slot tiện ích theo
content được duyệt, chưa có effect số mới thì **không bán level vô tác dụng**.

## Collection semantics

World có một ghost instance chuyển vào seal. Sau extraction, ghost được chuyển
cho khu lưu trú chung Trạm 13, không nhân ra thành món hàng. Mỗi Extracted nhận
liên kết/hồ sơ **loài**; đây là quyền quan sát và quan hệ cộng hưởng riêng.
Comfort per player là mức đồng điệu của liên kết đó, không là global HP của ghost.
Vì vậy care trong căn cứ cá nhân không làm giảm comfort của người khác.

Capture cùng loài nhiều lần tăng research nhiệm vụ, không tạo nhiều slot hoặc
bản sao bán được. CollectionCapacity giới hạn số liên kết đang trưng bày/active,
không giới hạn archive loài đã mở. Khi đầy, link mới vào archive; UI cho swap
miễn phí ngoài trận, không tự xóa loài cũ, không giảm mission reward.

## Comfort và care loop

Comfort bắt đầu initialComfort, clamp từ minimumHabitatComfort tới trần meter
cấu hình `cfg.base.maxComfort`. Chuyến nhiệm vụ thường đã kết thúc làm mất expeditionComfortLoss
mỗi liên kết active tối đa một lần theo mission/player key; SystemAbort/tutorial
không trừ. Không trừ theo thời gian offline, không chết đói/biến mất vì không chơi.

Care miễn phí, số action mỗi debrief theo config. Chọn nghe một đoạn nhịp,
điều chỉnh ánh sáng hoặc sắp một vật mô phỏng; mỗi action tăng careComfortGain,
không yêu cầu phản xạ/microphone. Không tiêu tiền hoặc nguyên liệu real-time.
Không tích action khi logout/login; counter gắn debrief mission đã settlement.
Ở comfort max action không tăng nữa, UI không giả reward.

Research session cần Desk, loài active và comfort đạt researchSessionComfortRequired.
Lần đầu cho loài/tài khoản trừ comfort cost và cấp researchPerNewSpeciesSession,
thêm node lore liên quan; token reward này chỉ một lần. Replay phiên sau là
đọc/quan sát miễn phí không trừ comfort, không cấp research; không care-farm.
Không bao giờ cần research session để có recipe capture baseline.

P0/P1 không có permadeath, breeding, bán linh thể hoặc phạt bỏ chăm sóc.
Release nghĩa là bỏ active link về archive, không xóa discovery/story; bonus
release bằng zero theo config, nên không có vòng capture/release farm.

## Edge cases

- Chưa có Habitat khi lần đầu capture: archive link vẫn nhận, UI hướng dẫn
  module; mission không fail và không thu thêm phí giữ ghost.
- Comfort đang floor: expedition không trừ thấp hơn; lore recipe vẫn dùng được.
- Hai tab care/research: lock/version và idempotency, một action không tăng hai
  lần hoặc grant first-session hai lần.
- Tháo Desk giữa request research: serialization ngoài trận; revalidate trước
  transaction, không vừa mất comfort vừa không grant nội dung.
- Archive full theo UI active cap: không có cap archive thực ở P1; phân trang,
  không bỏ grant. P2 nếu thêm cap mới phải có chính sách migration riêng.

## Acceptance criteria

- **BC-01 (P1):** build đúng socket/cost/permission mới commit; khách không
  tiêu tiền/chỉnh trạm host; cất/di chuyển không mất owned module.
- **BC-02 (P1):** capture lần đầu, capture trùng và active collection đầy đều
  giữ archive/research đúng; không nhân world ghost để trade.
- **BC-03 (P1):** offline không giảm comfort; cùng mission chỉ trừ expedition
  loss một lần; care hữu hạn không reload farm.
- **BC-04 (P1):** first species research grant đúng một lần, replay không mất
  comfort; care không khóa baseline mission/capture vì không đăng nhập.
- **BC-05 (P0):** hub/debrief/Harness hoạt động mà chưa cần module/care P1;
  UI không có nút build giả hoặc màn hình nói P1 đã có.
