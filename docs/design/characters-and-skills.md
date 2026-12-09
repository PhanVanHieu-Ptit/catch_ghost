# Nhân vật, nghề nghiệp và kỹ năng

**Runtime 09/12/2026:** [Character & Progression System](../CHARACTER_PROGRESSION_SYSTEM.md)
đã nối Mission Operations: Trinh sát, Kỹ thuật viên, Nhà nghiên cứu, Người vận
chuyển; XP/level, research rank, mastery, achievement, unlock, skill upgrade và
respec, UI VI/EN, save solo có version và server-owned room-session profiles.
Tuning `cfg.charactersRuntime` / `config/characters.*` là nguồn runtime. Nghề,
skill và công thức progression của proposal cũ bên dưới được lưu làm lịch sử,
không ghi đè runtime này. Chưa account/DB hoặc nối mission 3D; chưa playtest balance.


**Ưu tiên:** P0 điều tra viên, movement/downed; P1 đầy đủ nghề; P2 ngoại hình mở rộng.
Phụ thuộc: [contract](design-contract.md), [equipment](inventory-and-equipment.md).
Tuning: `cfg.player`, `cfg.economy.upgradePowerCapRatio`, `content.professions`.

## Nhân vật và movement

Người chơi chọn tên hiển thị và bộ nhận diện gốc của Trạm 13. Hình thể/cosmetic
không đổi collider, tốc độ, tầm nhìn hoặc khả năng AI nhìn thấy. Không có stat
ngẫu nhiên khi tạo nhân vật. Chọn nghề trước Deploy; không respec giữa trận.

Movement gồm đi, chạy, cúi; không cần jump, wall-run hoặc bơi để làm primary.
Stamina dùng cho sprint, drain/regen/delay theo config; cạn thì trở lại walk.
Không drain khi đứng, cúi hoặc menu solo pause. Sprint bị chặn khi carry hai
tay hoặc tổng load vượt soft cap. Không cộng dồn walk/sprint input để tăng tốc.

Damage không làm camera giật bắt buộc; phản hồi bằng vignette tùy chọn, icon
và caption. HP ở ngưỡng đáy chuyển Downed theo contract, rơi cargo xuống điểm
an toàn tại chỗ, hủy công việc đòi Active. Revive phục hồi HP theo config và
có grace được hiển thị; không hồi pin/stamina/skill cooldown bằng reconnect.

## Nghề và skill rules

Mọi nghề đều có thể làm primary; nghề đổi cách làm và lợi thế nhỏ, không đổi
recipe/evidence đúng. P0 chỉ cần Điều tra viên, kit đủ tất cả tác vụ.

| Nghề | Passive: áp đúng một lần | Active: tác dụng và giới hạn |
| --- | --- | --- |
| Điều tra viên | Nhân duration scan với catalog multiplier | Mark Trail: vẽ đường tới **dấu đã ghi nhận gần đây**, không reveal ghost xuyên tường hoặc evidence chưa thấy. |
| Kỹ thuật viên | Nhân emitter drain với catalog multiplier | Reserve Cell: thêm battery có clamp, chỉ dùng nếu pin chưa đầy; không tạo item cell. |
| Vận tải viên | Nhân phần penalty tải, không nhân base speed | Brace Cargo: tạm ngăn hành vi kéo/rung của vật đang giữ; không chống damage AI, không khóa vật để xuyên cửa. |
| Hộ lý linh thể | Nhân assisted revive duration | Soften Pulse: chặn pulse gián đoạn cộng hưởng trong active window của bản thân; không vô hiệu hóa attack hoặc recipe sai. |

Skill chỉ kích hoạt khi Active và cooldown xong. Lệnh không có tác dụng hợp lệ
(ví dụ Brace khi không mang vật) bị từ chối **không tiêu cooldown**. Khi tác dụng
bắt đầu mới ghi cooldown; hủy sớm, down, disconnect không hoàn cooldown.
Duration/cooldown từ catalog, không dùng thời gian máy client.

Mark Trail lấy một đường dẫn đã có trong shared notebook, không đặt destination
mới bằng hidden AI state. Nếu không có dấu hợp lệ thì báo chưa có dữ liệu.
Brace không làm tăng integrity/value và không chặn anomaly pickup cost.
Soften Pulse của nhiều người không stack trên cùng một emitter; mỗi người có
active riêng. Nghề trùng nhau hợp lệ, không có bonus nhân vô hạn.

## Nâng cấp

Power upgrades là additive rồi clamp tổng theo `cfg.economy.upgradePowerCapRatio`.
Giảm drain, giảm penalty mang hoặc thông tin hồ sơ có cap; không tăng tolerance
capture tới mức recipe sai cũng được. Cosmetic tách khỏi stat; không có item
hiếm mua bằng tiền thật hoặc level gate khiến người mới không làm primary được.

## Edge cases

- Down cùng tick skill: áp damage trước; người đã Downed không được kích skill.
- Double-tap skill hay command retry: một charge/cooldown, event ID chống lặp.
- Đổi nghề ở Preparation xóa ready; không reset cooldown của trận đang chạy.
- Revive hai người cùng thao tác: lock receiver; người nhận chỉ tốn một token.
- Downed không token vẫn có thể được kéo tới extraction; Lost không thể được
  kéo như một người còn sống hoặc dùng spectator ping lộ thông tin.

## Acceptance criteria

- **CS-01 (P0):** solo nghề mặc định, chưa upgrade, hoàn thành primary với kit baseline.
- **CS-02 (P0):** sprint hết stamina dừng đúng, regen theo simulation time;
  FPS thay đổi hoặc pause không tăng/quên drain.
- **CS-03 (P0):** revive tiêu token ở người nhận duy nhất; repeated down hết
  token không cho revive miễn phí; rescue extraction vẫn hợp lệ.
- **CS-04 (P1):** bốn nghề/trùng nghề đều chơi được; reject active vô ích không
  mất cooldown; reconnect không reset active/cooldown.
- **CS-05 (P1):** load penalty/passive/upgrade được tính một lần, không vượt power cap.

## Player motor M0

Theo yêu cầu controller, đã thêm jump tùy chọn và 10 state trình diễn/movement;
[xem luật triển khai](../PLAYER_CONTROLLER.md). Stamina theo fixed timestep;
cạn về walk, chờ hồi ngưỡng trước sprint lại. Capture/incapacitation là context
của motor, không chứng minh damage/revive/capture nhiệm vụ đã triển khai.
