# Inventory và Equipment System

**Runtime 07/12/2026:** [Inventory System](../INVENTORY_SYSTEM.md) đã triển khai
backpack, 4 quick references, 6 equipment slots, stacking/weight/capacity,
durability/battery/energy/cooldown, origin/custody và atomic commands trong solo
workbench/Colyseus 1–4 client. Tám thiết bị theo yêu cầu mới có catalog/schema
`config/inventory.*`; `cfg.inventory` aggregate nay trỏ runtime này. Proposal
slot/capsule/mission escrow bên dưới chưa được nối; chưa hoàn thành IE/P0/P1
toàn nhiệm vụ. Runtime contract mới ưu tiên khi khác proposal.

**Ưu tiên:** P0 baseline kit/slots/pin; P1 paid consumables/upgrades/chia sẻ;
P2 loadout presets. Tuning: `cfg.inventory`, `content.equipment`, `cfg.player`.
Phụ thuộc: [input](controls-and-interaction.md), [economy](progression-and-economy.md).

## Slot và ownership

| Nhóm slot | Chứa | Quy tắc |
| --- | --- | --- |
| Tool | Scanner, emitter, body light | Mỗi item một slot; chọn tool không tháo body light. |
| Consumable | Flare, spare cell | Stack cùng ID tới cap; quantity có mass thật. |
| Anchor | Neo gấp | Khi deploy, slot chuyển sang trạng thái deployed reference, không cho lấy neo thứ hai. |
| Capsule | Capsule rỗng/sealed | Một slot theo capacity; không stack capsule hoặc ghép ghost. |
| Carry | Cổ vật hoặc kéo đồng đội | Không giấu cổ vật lớn vào backpack; pair carry vẫn chiếm carry slot mỗi người. |

Mỗi item có ID, owner/custody, slot, charge/battery và version nếu cần.
Paid consumable giữ `originAccountId` bất biến; chuyển tay trong trận là mượn
custody, không chuyển quyền sở hữu bền vững hoặc mở giao dịch giữa tài khoản.
Pickup/transfer cần target slot trống và tổng tải không vượt hard cap; không
auto-đẩy đồ cũ xuống vực. Inventory drag/drop trong UI là command intent,
không phải nguồn thật của item. Chuyển item giữa người dùng cùng rules reach/LOS.

Capsule sealed có hand-free latch riêng, người giữ có thể carry cổ vật bằng
hai tay; mọi mass vẫn tính. Capsule bị drop trở thành World cargo với ID cũ,
không giải phóng linh thể. Không tháo/cướp capsule khỏi người khác chưa đồng ý.

## Starter kit và pin

Preparation luôn cấp đủ scanner, emitter, body light, anchor, capsule và flare
baseline theo catalog, kể cả số dư credits ở mức đáy. Baseline không bán lại,
không chuyển sang kho để farm. Deploy chốt paid consumables, chưa trừ khi map
validation chưa xong. Failure cấp lại baseline lần sau; paid consumables đã
commit được theo dõi trong mission escrow/return ledger của economy; SystemAbort
hoàn lại, vật chưa dùng được đồng đội mang ra có thể trả về chủ gốc.

Mỗi powered tool có pin riêng clamp trong batteryMax; scanner passive không
drain. Scan đúng không tốn consumable. Emitter chỉ drain khi đang bật hợp lệ,
light khi bật; UI nêu rõ tool nào hết pin. Frequency/nhịp sai vẫn drain nếu
emitter đang thực sự chạy, rejected activate thì không drain.

Supply ở spawn: interact xong bắt đầu recharge tool đang chọn theo rate, dừng
khi rời reach, damage, đổi tool hoặc đầy. Không yêu cầu tiền, không refill
consumable/token/capsule đã dùng, không reset mission timer. Supply không là
safe bubble; khi đã hết spawn grace, AI có thể đuổi tới theo perception bình thường.

Spare cell P1 thêm pin vào tool được chọn, clamp capacity; dùng khi đầy bị
reject không mất item. Flare phát cue giúp đọc tối trong quiet radius, **không**
là bùa tàng hình hoặc tắt AI; không tạo fake evidence/cooldown reset.

## Tương tác với tải và nghề

Thiết bị cầm tay cần ít nhất một tay rảnh. Khi hai tay mang hàng chỉ dùng body
light, ping, drop/nạp cargo, menu và skill không đòi tay; muốn scan/capture phải đặt cargo
xuống. Anchor deploy cần tay rảnh, floor hợp lệ và channel. Thu lại neo chỉ khi
không có capture lock; hết pin không làm neo/capsule biến mất.

P1 free kit giống nhau ở mọi nghề. Passive giảm drain là nhân đúng một lần;
upgrade additive rồi cap theo balance spec. Không equip nhiều emitter để
cộng channel của cùng actor. Cooldowns gắn actor/item chứ không slot UI.

## Edge cases

- Hai stack merge vượt cap: chỉ chuyển quantity hợp lệ sau xác nhận; số dư ở
  nguồn, không làm rơi phần dư hoặc tạo quantity âm.
- Disconnect đang deploy neo/cell: channel chưa commit không mất item; đã commit
  không refund. Reconnect đọc instance ledger, không cấp starter kit lần hai.
- Capsule đầy và mission cần capture: phải deposit capsule seal đúng; quota
  P0/P1 không vượt tổng capsule baseline của roster. Không tiêu ghost vì thiếu slot.
- Tool rơi ngoài bounds: recovery cùng instance về safe point, không full pin.
- Inventory UI bị stale: version conflict trả snapshot và reason; không tự retry
  một lệnh consume gây dùng hai lần.

## Acceptance criteria

- **IE-01 (P0):** free kit ở credits đáy đủ scan, neo, capture, transport và extract;
  inventory hiển thị slot/load nhất quán với physics.
- **IE-02 (P0):** hết emitter pin có thể quay về supply tiếp tục; không cần paid
  item; scan/evidence không bị khóa vì pin hoặc thiếu nghề.
- **IE-03 (P0/P1):** consume/recharge không vượt max, negative hoặc duplicate;
  cancel/reject không trừ item, commit rồi disconnect không refund trái luật.
- **IE-04 (P1):** transfer/stack race không nhân quantity; full slot/hard load
  reject có thông báo; capsule sealed không có hai owner.
