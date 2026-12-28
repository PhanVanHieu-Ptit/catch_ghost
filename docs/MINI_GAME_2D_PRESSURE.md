# Ga tàu số 0 — xác minh và chạy thoát

Cập nhật 28/12/2026 theo phản hồi vòng chơi thiếu thử thách và kịch tính.
Áp dụng entry solo 2D mặc định, thay điều kiện thắng chỉ thu ba món của
`mini2d-1`. Đây là bản điều chỉnh để playtest, chưa phải kết luận game đã hấp dẫn.

## Nhịp chơi `mini2d-2`

1. **Gom bằng chứng:** đủ ba món, có loại bắt buộc của hồ sơ. Đồ vật vẫn gây
   tiếng động, phát sáng hoặc làm chậm; người chơi có thể đổi/thả đồ.
2. **Xác minh tại hiện trường:** tới dấu hình thoi xanh, tương tác một lần và
   đứng yên 2 giây. HUD chỉ hướng, khoảng cách quy ước (40 world units/m),
   vật cần mang và tiến trình. Thiếu đồ/bằng chứng không mở dây. Di chuyển
   quá 3 units hoặc trúng đòn hủy toàn bộ tiến trình; có thể thử lại. Không
   thả đồ trong lúc giữ tín hiệu. Không cần giữ phím hoặc nút cảm ứng liên tục.
3. **Chạy thoát:** lời đáp của Miên hiện trên HUD, cả hai linh thể nhận vị trí
   nguồn phát, đứng cảnh báo 2,5 giây rồi điều tra. Chúng không biết vị trí mới
   nếu không nghe/thấy người chơi. Chưa nghe/thấy thêm, chúng nhớ nguồn phát
   trong thời gian cửa sổ thoát; sau khi bắt được dấu mới, dùng thời gian nhớ
   thường của từng loài. Không teleport, sinh thêm ma hoặc khóa cửa.
4. **Bàn giao:** hạn rút là `min(hạn ca 180s, thời điểm nối + cửa sổ thoát)`.
   Đứng ở cửa hiên và tương tác để rút 1,4 giây. Thành công cần đã xác minh,
   vẫn đủ ba món và bằng chứng. Thiếu bất kỳ điều kiện nào phải xác nhận rút
   sớm, kể cả túi đầy. Rút sớm giữ cargo đã mang ra nhưng không mở hồ sơ kế.

Deadline và sát thương xử lý trước hoàn tất nối tín hiệu hoặc extraction.
Kết quả vẫn frozen/idempotent; caught/timeout không thu đồ. Không lặp tương
thích input để tự bỏ qua xác nhận rút sớm. Hiên an toàn vẫn chặn ma/sát thương.
Pause dừng cả đồng hồ ca, nối tín hiệu, AI và cửa sổ thoát; replay xóa trạng
thái liên lạc/đếm ngược. Lưu nhật ký v1 vẫn tương thích và không bị reset.

## Sáu cảnh xác minh

| Hồ sơ | Điểm xác minh                   | Đứng yên | Cửa sổ thoát tối đa | Phát hiện trực tiếp                    |
| ----- | ------------------------------- | -------- | ------------------- | -------------------------------------- |
| 01    | Máy bàn giữa sảnh (800,300)     | 3s       | 45s                 | Miên vẫn ở quầy, không muốn bị ký thay |
| 02    | Quầy vé phía đông (1230,318)    | 3,2s     | 43s                 | Vé hai người, chỉ một người lên tàu    |
| 03    | Bàn trà phía tây (378,615)      | 3,4s     | 41s                 | Chờ người nhận ca không bao giờ đến    |
| 04    | Trụ chuông phía đông (1260,613) | 3,6s     | 39s                 | Máy đã tự đánh nhịp nhận ca            |
| 05    | Sổ trực phía bắc (790,180)      | 3,8s     | 37s                 | Trạm 13 ký thay sự đồng ý              |
| 06    | Đường dây giữa sảnh (800,300)   | 4s       | 35s                 | Miên tự nói kết thúc ca                |

Một map hiện có, hai loài ma, cùng cơ chế xác minh với sáu địa điểm/nội dung;
chưa có sáu mini-game, NPC đi cùng hoặc các nhánh bản đồ theo lựa chọn debrief.
Briefing và cảnh báo rủi ro được hiển thị trước nút nhận ca; lời đáp cao trào
luôn đọc được khi tắt tiếng/tắt phụ đề phụ. Dấu ◇, chỉ hướng và trạng thái có
chữ đi kèm; không thêm chớp sáng hoặc camera rung.

Tốc độ đuổi cơ bản đổi từ 118/102 thành **148/142**; khi mở dây nhân **1,2**
thành 177,6/170,4. Người đi 145, mang ca sứ còn 124,7; chạy 210, mang ca còn
180,6. Đi bộ thẳng không còn tự thoát mọi cuộc đuổi. Chạy cần quản lý stamina,
cắt tầm nhìn/trốn vẫn có tác dụng. Thời gian giữ dây rút từ bản thử 3–4s xuống 2s sau khi browser test cho thấy đứng yên dài quá dễ mất chuỗi mà chưa có lựa chọn ứng phó. Chưa balance trên thiết bị/người chơi thật.

## Ownership và cấu hình

`MiniRun` nhận optional mission definition ở constructor thứ tư. `MiniSession`
luôn truyền hồ sơ đang chọn trong entry mặc định. Constructor không mission
chỉ giữ luật cargo cũ cho các consumer/test đơn vị; không là chế độ UI mới.
Config `mini2d.default.json` sở hữu tốc độ; `chapter.operation` trong catalog
truyện sở hữu địa điểm, thời gian, hệ số tốc độ, mục tiêu/lời báo trước/lời đáp
VI/EN. Zod giới hạn số hữu hạn, phạm vi map, thời gian và hệ số; constructor và
tests kiểm collision/reachability và đường về. `content:mini2d:sync/check` đồng
bộ cả hai catalog/schema. Không thêm dependency, backend hoặc reward account.

`MiniOperationHud` chỉ đọc snapshot 10 Hz. `MiniScene` vẽ dấu bằng primitive
nội bộ, cập nhật visibility qua ref; R3F sở hữu cleanup geometry/material.
Không thêm ảnh, nhạc, recording hoặc tài sản ngoài. Nguồn gốc nội dung bổ sung
được ghi cùng hồ sơ `DH-STORY-MINI2D-001` và manifest tài sản hiện có.

Bằng chứng chạy cuối, ảnh và giới hạn: [báo cáo 28/12](testing/2026-12-28/game-pressure.md).
