# Inventory và Equipment — runtime

Ngày **07/12/2026**, phiên bản nội dung `inventory-1`, tuning chưa playtest.
Mở **Trang thiết bị → Thiết bị** hoặc `/#inventory`. Đây là workbench độc lập,
có hai nhân vật điều khiển luân phiên trong solo và phòng Colyseus thật 1–4
client. Không cấp item/reward tài khoản, chưa nối world 3D, capture/capsule,
artifact cargo, mission escrow/extraction hoặc PostgreSQL. Không coi module
này là hoàn thành M1/M2/M3.

## Module và dữ liệu

- `packages/shared/src/inventory.ts`: item instance, location, actor, commands,
  receipts, snapshot và trusted world port.
- `packages/content/src/inventory.default.json`: tám thiết bị được yêu cầu,
  spare cell, khối lượng nguyên gram, giới hạn, pin/năng lượng và starter kit.
  Zod kiểm tra ID, stack/resource compatibility, cap và starter references.
- `packages/game-core/src/inventory.ts`: inventory ledger và giao dịch thuần,
  không phụ thuộc React, transport hay renderer. `InventoryBench` là fixture
  stationary có tín hiệu kiểm định, không phải mission evidence.
- `InventoryController`: domain solo hoặc SDK Colyseus, snapshot Zustand 10 Hz,
  quản lý timer/socket và dispose. UI không thay đổi snapshot.
- `InventoryRoom`: actor ID từ socket, max 4, strict command schemas, authority
  30 Hz/snapshot 10 Hz. Client không gửi position, actor authority hay items.
- `content:inventory:sync/check`: đồng bộ runtime JSON/schema, `cfg.inventory`
  aggregate và pointer trong content catalog. Equipment proposal cũ được lưu
  làm tài liệu lịch sử, không được runtime load.

## Các ô và giới hạn

Backpack cơ bản 8 ô, túi trang bị mở thêm 4 ô; giới hạn tải 28 kg không tăng.
Equipment gồm body, hand, utility, anchor, drone và bag. Tất cả khối lượng
backpack/equipment/quantity đều tính đúng một lần. Neo/drone triển khai vẫn
chiếm ô và được tính trong tải của người giữ ở workbench này. Cargo ngoài
inventory cần authority adapter cộng vào tổng tải trước khi nối nhiệm vụ.

4 quick slots là references tới ID đang giữ, không chứa bản sao. Rebind xóa
reference trùng; drop/transfer/consume dọn reference và selection liên quan.
Quick key 1–4 chọn item, U dùng item đã chọn; muốn dùng thiết bị phải trang bị.
Body light không cần tay, thiết bị khác cần tay rảnh do world authority cung cấp.

Không tự bỏ đồ khi đầy ô/quá tải. Full move giữ instance ID; split chỉ tạo ID
mới cho quantity được tách, merge xóa instance nguồn khi quantity về 0. Swap
chỉ giữa hai ô do cùng actor giữ, và cả hai phía phải hợp lệ. Transfer không
được swap để kéo đồ từ người nhận. Stack chỉ ghép cùng definition, chủ gốc và
resource/cooldown state; spare cell tối đa 4. Vượt cap reject toàn bộ; UI cho
chọn quantity chính xác để chuyển phần hợp lệ sau xác nhận của người chơi.

Tháo/thả/chuyển túi chỉ được commit khi mọi item còn lại nằm trong capacity
sau giao dịch; dọn ô 9–12 trước. Không có nested bag hoặc stack thiết bị.

## Tám thiết bị

| Thiết bị               | Slot    | Hành vi đã thực thi                                                                                 |
| ---------------------- | ------- | --------------------------------------------------------------------------------------------------- |
| Đèn pha cộng hưởng     | body    | Toggle active, drain pin theo fixed step; cue trạng thái bằng chữ                                   |
| Máy quét dị thường     | hand    | Đọc target từ authority; không passive drain, active scan không cần pin                             |
| Hộp lưu ảnh            | utility | Tạo record ảnh tín hiệu có target/position từ authority, trừ pin/wear/cooldown; chưa phong ấn ghost |
| La bàn không gian      | hand    | Đọc signal định hướng từ authority, wear/cooldown                                                   |
| Thiết bị phát âm thanh | hand    | Active và drain pin, cue âm tổng hợp với volume và tín hiệu chữ                                     |
| Điểm neo không gian    | anchor  | Kiểm tra deployment, giữ reference/slot khi triển khai, drain pin, recall                           |
| Drone thám hiểm        | drone   | Đọc target thám hiểm; deploy/recall, drain cả pin và năng lượng                                     |
| Túi vận chuyển         | bag     | Equip tăng capacity, tháo kiểm tra invariant toàn bộ inventory                                      |

Effects có actor/item ID, số thứ tự, position và target do authority đọc; hết
hạn sau 5 giây, giới hạn 64 event. Light/sound/anchor/drone có active/deployed
state riêng. Presentation trong workbench là text/cue, chưa là beam, drone
movement, AI sound stimulus hay anomaly reduction trong world 3D.

Mỗi thiết bị có durability, battery, energy và `readyAt` độc lập với slot.
Wear khi use thành công; durability về 0 chặn lần dùng sau. Tắt hoặc chuyển ô
không reset cooldown. Reject không trừ bất cứ resource nào. Continuous drain
clamp về 0 và ngắt active; deployment vẫn giữ ô cho tới recall. Capture lock
chặn move/use/recall. Không mất instance khi hết pin.

Supply nạp theo rate, clamp cả battery/energy, dừng khi đầy, rời supply,
damage, disconnect, đổi selection, chuyển vật phẩm hoặc bật thiết bị. Workbench
đặt mọi actor cạnh supply; mission adapter phải tự xác thực reach/LOS/damage.
Cell chỉ nạp battery, không sửa durability hoặc reset cooldown; pin đầy reject
không tiêu cell. Scanner không bị soft-lock bởi pin.

## Giao dịch và chống duplication

Client chỉ gửi `{sessionId, sequence, expectedRevision, action}`. Actions:
`move` (pickup/drop/equip/unequip/split/merge/transfer/swap), `bind`, `select`,
`use`, `stop`, `recharge`. Preparation `addActor`, disconnect `removeActor` và
fixed-step resource updates là authority lifecycle, không mở client endpoint.

1. Xác thực schema, session, active/connected actor và sequence của actor.
2. Lệnh mới phải khớp revision ledger. Revision thay đổi sau command/lifecycle
   commit; resource clock không đổi revision, mọi use vẫn kiểm tra resource
   hiện tại tại thời điểm thực thi.
3. Tạo isolated draft. Kiểm tra custody, quantity, khoảng cách/LOS,
   consent recipient, hand, capture lock, slot, stacking, capacity và tải.
4. Use kiểm tra durability/cooldown/charge/deployment trước khi tiêu resource;
   trusted world port chỉ đọc facts, không gọi side effect trong transaction.
5. Validate toàn draft, rồi commit một lần. Bất cứ reject nào giữ nguyên ledger,
   ID counter và effects. Không có trạng thái debit mà chưa credit.
6. Mỗi actor giữ high-water sequence và receipt/fingerprint lệnh gần nhất.
   Gửi lại đúng lệnh gần nhất trả receipt cũ; cùng sequence khác payload hoặc
   sequence cũ reject. High-water không bị evict khi item bị consume/xóa.
7. Response luôn kèm receipt và snapshot authoritative mới. UI giữ pending
   một lệnh; stale hiển thị lý do và snapshot, không tự retry consume/transfer.

`originAccountId` bất biến; location là custody hiện tại duy nhất. Trong lab,
chủ gốc là ID actor/session, chưa phải account đã xác thực. Chuyển tay là mượn,
không chuyển sở hữu bền vững hoặc giao dịch account. Recipient phải active,
connected, chấp nhận nhận đồ, cùng reach/LOS. Bench mặc định chấp nhận nhận.

Disconnect thả các instance cũ tại vị trí authority, không reset resources,
không để quick reference trên actor khác. Kit không được cấp lại cho cùng ID
actor đã được cấp trong một ledger. Socket mới là actor lab mới, có baseline
mới; đây không phải account inventory. Chưa có reconnect khôi phục session.
Khi phòng/process dừng, ledger biến mất. Production persistence cần transaction
DB/outbox, durable idempotency và account authentication; in-memory rules này
không bảo đảm chống mất dữ liệu khi server crash.

## UI và kiểm chứng

Desktop drag-and-drop hoặc pointer handle (touch-action none), cùng đường
command với chọn item rồi chạm/Enter vào đích. Escape bỏ chọn, arrow điều hướng
ô, Tab truy cập actions; input số để split, quick binding và bỏ binding.
VI/EN, status aria-live, focus ring, không phụ thuộc hover/chớp sáng, volume
và cue chữ. Inventory giữ nguyên khi đổi màn/menu tab trong app; khởi động lại
workbench hoặc tải lại trang tạo phiên solo mới.

- Core unit tests: exact capacity/weight, bag shrink rollback, split/merge cap,
  invalid quantity/index, transfer origin/ownership/reach/LOS/consent, stale,
  duplicate pickup, cooldown, durability, recharge và deployment lock.
- Content/protocol tests: invalid references/resources và forged authority.
- `InventorySystem.test.ts`: tám device definitions thật và authority readings.
- `InventoryRoom.test.ts`: hai WebSocket client thật tranh pickup, forged actor,
  transfer replay, disconnect và conservation ID.
- `inventory-system.spec.ts`: keyboard, drag/drop, stack/transfer, menu persistence,
  VI/EN, mobile touch emulation và hai browser client server transfer.

Browser emulation không thay thế QA screen reader, mobile/tablet thật, WAN hoặc
performance/load test. Cấu hình thiết bị, pin, cooldown và tải chưa playtest.
