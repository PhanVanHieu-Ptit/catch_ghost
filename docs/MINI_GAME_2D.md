# Dạ Hành — mini-game 2D

**Cập nhật 28/12/2026:** [Xác minh và chạy thoát](MINI_GAME_2D_PRESSURE.md) thay điều kiện thắng chỉ nhặt đồ: gom bằng chứng → giữ đường dây tại điểm của hồ sơ → linh thể nhận tín hiệu, đếm ngược 35–45s để rút. Tốc độ truy đuổi tăng, có chỉ hướng/cảnh báo/lời đáp VI/EN. Luật `mini2d-2` ưu tiên hơn phần `mini2d-1` lịch sử bên dưới.

**Cốt truyện mở rộng 27/12/2026:** [Ga tàu số 0 — sáu hồ sơ](MINI_GAME_2D_STORY.md) bổ sung 18 manh mối, radio, nhật ký, lựa chọn/debrief và ba kết cục. Sáu ca dùng cùng một ga; Khuê vẫn là nhân vật điều khiển. Progress riêng được lưu trên trình duyệt, không ghi economy/account.

Cập nhật 27/12/2026 theo yêu cầu trực tiếp chuyển sang 2D. `/` và `/#lite`
trong full build, cùng toàn bộ bản standalone Lite, mở mini-game này.
3D cũ giữ tại `/#lite3d` trong full build; các lab/trạm vẫn có route riêng.
Đây là prototype solo chơi được, không phải nghiệm thu campaign/co-op P1.

## Trải nghiệm đang có

Một ga đêm vẽ tay nhìn từ trên xuống; Mai Khuê áo xanh là nhân vật điều khiển.
Lâm An và tổ Trạm 13 giao sáu hồ sơ nối tiếp tại cùng một ga; manh mối, radio,
nhật ký và lựa chọn theo [contract truyện](MINI_GAME_2D_STORY.md). Chưa chuyển
sáu chương/sáu map hoặc bốn avatar của kế hoạch dài hạn sang đây. Ma Chuông tuần phòng và Đèn Lạc chú ý ánh
sáng; sprite có trạng thái tuần tra, cảnh báo, truy đuổi. Túi ba ô nằm trên HUD,
không mở màn hình quản lý giữa lượt. Tường, cửa, đồ nội thất có va chạm thật.

Vòng chơi: nhận ca → tìm/nhặt → tránh hoặc trốn ma → trở về cửa ga → kết quả
→ chơi lại cùng mã hoặc nhận ca mới. Không có nút mua, phần thưởng account,
backend giả hay co-op được quảng cáo trong mini-game.

## Luật `mini2d-1`

Nguồn runtime: `packages/content/src/mini2d.default.json`, parse Zod tại content;
bản thiết kế/schema trong `docs/design/config/mini2d.*.json` được đồng bộ bằng
`pnpm content:mini2d:sync`, kiểm drift bằng `pnpm content:mini2d:check`.

- 180 giây, 3 HP, túi tối đa 3 món. Có 6 vị trí nhặt cố định và 3 loại:
  cốc men nặng (20 điểm, tốc độ còn 86%), vé phát sáng (35), chuông gây tiếng (50).
  Hiệu ứng nặng không cộng dồn; hệ số nặng/thu hút sáng nằm trong tuning
  (`heavySpeedFactor` 0,86; `lanternLightFactor` 1,65). Mã ca quyết định điểm khởi đầu tuần tra;
  không ngụ ý ngẫu nhiên hóa toàn bộ bản đồ/cổ vật.
- Đi 145, chạy 210 world units/giây; stamina tiêu 28/hồi 19 mỗi giây.
  Nhặt trong 52 units, kiểm tra đường nhìn. Mỗi món chỉ thuộc một nơi:
  world hoặc túi; thả về world cạnh người. Nhặt ưu tiên trước cửa thoát để
  thu hồi được món vừa thả ở cửa.
- Chuông nghe chạy/chuông mang theo; Đèn Lạc bị đèn pin thu hút. Cảnh báo
  có độ trễ trước truy đuổi; mất dấu thì trở về tuần tra theo đường đi được.
  Va chạm mất 1 HP, miễn thương 2,5 giây. Hiên ga là vùng an toàn.
- Hai điểm trốn, tối đa 8 giây/lần; bị ma đang nhìn thấy thì không thể trốn.
  Trốn ngắt đường tự đi, không cho di chuyển lén khi đang nấp.
- Ở cửa ga, giữ đủ 3 món rồi tương tác để rút trong 1,4 giây. Di chuyển hủy
  quá trình. Thiếu món phải xác nhận rút sớm. Đủ món: `success`; thiếu món:
  `withdrawn`; hết HP: `caught`; hết giờ: `timeout`; bỏ ca: `abandoned`.
  Hạn giờ và sát thương được giải quyết trước extraction; kết quả chỉ đóng
  một lần. Điểm chỉ tính đồ mang ra trong success/withdrawn, không ghi economy.
- Pause dừng simulation, AI, deadline và audio scene; thay cài đặt không tạo
  session mới. Replay tạo world/input/clock mới, bag rỗng; không sửa save 3D.

## Điều khiển và hỗ trợ

WASD/phím mũi tên hoặc bấm vị trí để đi; Shift chạy, E tương tác, U đèn (theo binding đang lưu),
Escape tạm dừng. Tương tác ngắt đường tự đi; di chuyển chủ động hủy rút lui.
Binding đã lưu được đọc khi nhận ca. Màn hẹp có joystick,
nút chạy/đèn/tương tác; camera đi theo nhân vật và chừa khoảng HUD. Có VI/EN,
giảm chuyển động, tăng tương phản, phụ đề/tín hiệu thị giác, âm lượng và mute.
Âm thanh dùng AudioManager nội bộ hiện có, cần tương tác bật tiếng của trình duyệt.
Chưa chứng nhận gamepad, thiết bị di động thật hoặc trình đọc màn hình cho
việc định vị trong canvas; kiểm tra Chromium màn hẹp không thay thế QA thiết bị.

## Ranh giới kỹ thuật

`MiniRun` trong game-core không phụ thuộc renderer; timestep 30 Hz, HUD 10 Hz.
`MiniCollisionWorld` là adapter Rapier, BFS grid 12 units có margin tránh kẹt
mép collider. `MiniSession` sở hữu input, GameLoop, audio, world và cleanup.
`MiniScene` dùng R3F/Three orthographic, ba texture chia sẻ, sprite UV/refs,
lớp mái che foreground. Không load GLB nhân vật trong entry 2D. Giữ stack
React/TS strict/Vite/Rapier/Zustand, không thêm dependency.

Thiếu texture thì báo lỗi và cho tải lại; timer chưa chạy khi art chưa sẵn sàng.
Dispose gỡ input/timers/audio/physics/GPU texture, kể cả tải texture hoàn thành muộn.
UI nhận snapshot, không set React state mỗi frame. Asset gốc, prompt và checksum:
[manifest](../assets/licenses.json), [hồ sơ nguyên bản](ORIGINALITY.md#mini-game-2d--dh-art-mini2d-001).
Kiểm chứng: [báo cáo 27/12](testing/2026-12-27/mini2d.md).
