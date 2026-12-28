# Ga tàu số 0 — sáu hồ sơ 2D

**Cập nhật 28/12/2026:** [Xác minh tại hiện trường](MINI_GAME_2D_PRESSURE.md) bổ sung điểm liên lạc, lời cảnh báo/lời đáp cho từng hồ sơ và cửa sổ chạy thoát. Thành công hiện cần cả xác minh và đủ bằng chứng; ghi chú “gameplay giữ tuning mini2d-1” bên dưới là lịch sử trước thay đổi này. Save nhật ký v1 giữ tương thích.

Bổ sung theo yêu cầu thêm cốt truyện ngày 27/12/2026. Đây là một tuyến truyện
nguyên bản dành riêng cho [mini-game 2D](MINI_GAME_2D.md), chơi qua sáu ca tại
**cùng một bản đồ ga**. Không đồng nhất với sáu chương/sáu địa điểm trong kế
hoạch campaign dài hạn. Có tám người trong truyện; Mai Khuê vẫn là nhân vật
điều khiển duy nhất, những người khác xuất hiện bằng lời giao ca, bộ đàm và
hồ sơ chữ VI/EN. Không bổ sung diễn viên lồng tiếng hoặc model NPC.

## Tuyến truyện

Năm 2042, một cuộc gọi bàn giao từ ga đã đóng cửa dẫn Trạm 13 tới Tạ Miên,
người trực quầy vé mất tích trong mùa mưa 2041. Các đồ vật kể những phần ký
ức khác nhau. Miên bị giữ lại bởi một quy trình tự ký nhận thiếu quyền từ
chối, mà chính trạm đã tiếp tục chạy. Tổ điều tra phải nhận trách nhiệm,
kiểm chứng bằng chứng và để người bên kia tự quyết định lúc nào trở về.

| Hồ sơ                              | Mạch phát hiện                                       | Cổ vật bắt buộc mang ra |
| ---------------------------------- | ---------------------------------------------------- | ----------------------- |
| 01 · Tín hiệu đầu tiên             | Dây đứt nhưng có cuộc gọi; tên người chưa nhận ca    | Vé                      |
| 02 · Vé khứ hồi cho người vắng mặt | Lời hứa về nhà và hai sổ ghi khác nhau               | Vé                      |
| 03 · Bữa trà chưa nguội            | Người đợi ở bàn; nghiên cứu không đồng nghĩa giữ lại | Ca sứ                   |
| 04 · Người gác nhịp thứ ba         | Tiếng chuông bàn giao bị máy tự đánh thay            | Chuông                  |
| 05 · Trang giấy không được tự ký   | Trang bị xé và trách nhiệm của Trạm 13               | Vé                      |
| 06 · Ca trực có người trở về       | Miên có quyền rời quầy và tự đáp ca                  | Chuông                  |

Mỗi hồ sơ có hai lượt giao ca, ba manh mối riêng gắn với chuông/vé/ca sứ,
ba câu liên lạc theo tình huống, đoạn debrief, đoạn thất bại/rút thiếu bằng
chứng và hai lựa chọn với lời đáp riêng. Tổng: 18 manh mối, 18 câu liên lạc,
12 lựa chọn; toàn bộ có bản VI/EN. Lựa chọn được ghi lại và có thể đổi khi
hoàn thành lại hồ sơ đó; không áp penalty kinh tế hoặc giả lập thay đổi AI.

Các vai: Khuê ở hiện trường; Lâm An giao ca và nhận trách nhiệm; Bách đo đường
dây; Vy đối chiếu lời kể; Sơn nhắc kiểm người trước đồ; Đỗ Nghi kiểm định lại
bản sao thiếu; Vũ Mộc đặt giới hạn nghiên cứu; Tạ Miên là người cần được nghe,
không phải phản diện hoặc một avatar thứ hai.

## Contract runtime `mini2d-story-1`

- Gameplay 180 giây, ba HP/ô túi, va chạm và AI giữ tuning `mini2d-1`.
  HUD thêm cổ vật cần có và số manh mối của ca. Không đổi reward account.
- Nhặt một cổ vật thực sự vào túi thì mở manh mối tương ứng loại đó. Hai món
  cùng loại hoặc thả/nhặt lại chỉ mở một lần; có thể đổi đồ để xem đủ ba dấu nhớ.
- `MiniStoryRun` quan sát simulation: radio theo elapsed hoặc lần đầu thấy AI
  cảnh giác/trốn. Mỗi dòng chỉ phát chữ một lần trong ca. Không dùng timer
  riêng, không trigger radio từ render hoặc tự dựng sự kiện nhặt đồ trong UI.
- Truyện ngắn trên HUD không khóa input; briefing là mục mở tùy chọn trước
  nhận ca. Nhật ký mở khi pause và đóng về menu pause; người chơi chủ động
  tiếp tục. Pause cũng dừng timer, AI và mốc radio. Tắt âm thanh vẫn đọc đủ.
- Ký ức đã chứng kiến được lưu sau khi ca kết thúc, kể cả caught/timeout/
  withdrawn/abandoned. Đây là ghi nhớ của nhân vật, không phải cargo đã thu hồi.
  Tải lại giữa ca không phục hồi ca hoặc các quan sát chưa kết thúc đó.
- Mở hồ sơ tiếp theo cần `success`, ba cổ vật mang ra có loại bắt buộc, rồi
  chọn một trong hai cách xử lý ở debrief. Success thiếu loại cần có không
  mở hồ sơ; rút sớm không mở hồ sơ. Không skip chapter bằng nhấn UI khóa.
- Hồ sơ cũ mở lại được từ danh sách ở màn nhận ca. Replay giữ cùng hồ sơ/mã
  và một world sạch; nút Hồ sơ tiếp theo trở về màn nhận ca tương ứng. Sau
  reload, chọn hồ sơ đầu tiên chưa hoàn tất; nếu xong hết thì chọn hồ sơ cuối.

## Kết cục

| ID        | Điều kiện sau hồ sơ cuối                  | Ý nghĩa                                                         |
| --------- | ----------------------------------------- | --------------------------------------------------------------- |
| `home`    | Giữ dây mở và tìm đủ 18 manh mối          | Câu chuyện được ghép trọn; Miên tự đánh tiếng thứ ba            |
| `waiting` | Giữ dây mở, còn thiếu ít nhất một dấu nhớ | Người đã về; hồ sơ còn khoảng trống, có thể bổ sung bằng replay |
| `sealed`  | Chọn niêm phong sau khi đưa người về      | Ngắt đường dây an toàn và giữ cả các phần chưa biết             |

Kết cục tính từ progress và quyết định cuối, có thể đọc lại trong nhật ký.
Không cần “perfect run”, không trừng phạt người rút sớm bằng cách khóa vĩnh viễn.
Không yêu cầu mở đủ radio để đạt kết trọn; chỉ 18 manh mối và lựa chọn cuối.

## Dữ liệu, lưu và ownership

`packages/content/src/mini2d-story.default.json` là dữ liệu runtime. Zod kiểm
VI/EN không rỗng, ID duy nhất, speaker tham chiếu đúng, ba loại dấu nhớ/hồ sơ,
sáu hồ sơ và ba kết cục. `content:mini2d:sync/check` đồng bộ catalog/schema và
save schema tại `docs/design/config/mini2d-story*`. JSON schema không thay thế
các kiểm tra semantic/refine của loader runtime.

`MiniStoryRun` và các hàm pure progression nằm trong game-core; `MiniSession`
đẩy story snapshot cùng HUD 10 Hz; `MiniStoryStore` ở client sở hữu local save.
`MiniStoryPanels` chỉ hiển thị và gửi lệnh, không tự xét thắng hay tạo loot.

Key riêng **`da-hanh:mini2d-story:v1`**, version 1, tối đa sáu hồ sơ đã hoàn tất
liên tiếp, 18 clue ID, 18 radio ID và sáu choice ID hợp lệ. Không sửa save trạm,
story mode cũ, economy hoặc backend. Lỗi quota/private mode, JSON hỏng, quá
64 KB hoặc version lạ chuyển về lưu trong phiên, có thông báo và giữ nguyên
bytes bản lưu không đọc được. Hoàn tất/ghi nhớ idempotent. Chưa đồng bộ tab,
account hoặc cloud; không phục hồi active run.

Nguồn gốc: [DH-STORY-MINI2D-001](ORIGINALITY.md#station-zero-story--dh-story-mini2d-001).
Kiểm chứng trong `tests/content/mini2d-story.test.ts`, `MiniStoryStore.test.ts`
và `tests/mini2d/story.spec.ts`; bằng chứng ghi trong
[báo cáo](testing/2026-12-27/mini2d-story.md).
