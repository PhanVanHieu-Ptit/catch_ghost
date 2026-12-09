# Extraction System

**Runtime 08/12/2026:** [Mission & Extraction System](../MISSION_SYSTEM.md) có
board nhiệm vụ chơi được, tám loại contract + training, lifecycle theo yêu cầu
mới, required/optional/hidden/timed/cooperative objectives, capture-to-cargo,
partial extraction/rescue/reconnect và settlement idempotent trong bộ nhớ.
Tuning `cfg.missionsRuntime` / `config/missions.*` được snapshot riêng. Chưa
nối mission 3D, physics/inventory labs, tài khoản hoặc PostgreSQL. Phần proposal
v0.1 bên dưới vẫn được giữ; khác biệt runtime theo tài liệu mới.


**Ưu tiên:** P0 cargo/launch/manifest/outcomes; P1 team readiness/rescue/reconnect;
P2 nhiều điểm rút lựa chọn. Tuning: `cfg.extraction`, `cfg.session.missionDurationSec`.
Phụ thuộc: [contract](design-contract.md), [settlement](progression-and-economy.md).

## Cargo escrow

Một extraction zone cố định, luôn có đường đi được và được đánh dấu từ briefing.
Deposit cần Active, reach/LOS và channel đủ cargoHoldSec; artifact/sealed capsule
phải là custody của actor hoặc pair có đồng ý. Commit chuyển item sang
`CargoEscrow`, tháo collider dynamic và cập nhật objective ledger.

Escrow là hàng đã nạp, **chưa an toàn**. Không credits, research hoặc collection
cho đến khi launch thành công. Wipe/deadline không tự cứu escrow. Rút lại trước
Resolving cần slot/tải hợp lệ, trừ ledger atomic; lấy seal ra làm capture primary
chưa delivered. Không thể lấy item sau manifest freeze.

## Launch protocol

1. Active ở bảng và trong zone yêu cầu Launch; UI hiển thị quota/capture,
   boarded roster, người ngoài và hàng còn ngoài.
2. Nếu thiếu primary hoặc có người chưa onboard, cần xác nhận **Rút sớm / Để
   người ở lại**. Xác nhận gắn roster/ledger version; có thay đổi thì yêu cầu lại.
3. Giữ launch theo config để bắt đầu countdown. Không cần tất cả đồng ý nhằm
   tránh một người AFK khóa cả đội; người ngoài có cảnh báo/ping khẩn.
4. Countdown chạy cùng mission time. Bất kỳ Active trong zone có thể Cancel;
   chuyển Active, không hoàn timer/pin. Command cancel rate limited như interact.
5. Operator có thể di chuyển trong zone. Operator ra ngoài/down/disconnect
   thì countdown hủy; Active khác phải chủ động launch lại, không ngầm nhận quyền.
6. Khi countdown đủ, revalidate zone/Active/time rồi atomic freeze manifest.
   Downed trong zone được rescue, Active ngoài zone LeftBehind; Lost không rescue.

P1 muốn tránh grief: phòng invite-only, chỉ cho launch nếu caller là operator
đã tự giữ action và xác nhận current state; hiển thị danh tính caller và cancel.
Không có public matchmaking/kick giữa trận trong MVP. Block/report/matchmaking
nếu thêm sẽ là yêu cầu P2 riêng, không mặc nhiên được coi đã hỗ trợ.

## Win/lose và deadline

Success/Withdrawn/Lost theo contract. Cargo value điều chỉnh integrity trước
quota, không nhân difficulty reward; seal phải là ghost mục tiêu của mission.
Đứng sẵn trong zone lúc deadline nhưng chưa launch không thành công.
Countdown dài hơn thời gian còn lại vẫn được bắt đầu sau cảnh báo, nhưng UI
phải nói không kịp; không gia hạn deadline hoặc fast-forward launch.

Khi launch commit đúng deadline được chấp nhận, sau deadline thì Lost. Damage
cùng tick có thể làm không đủ Active; artifact deposit trong cùng tick chỉ
được tính nếu hoàn tất channel trước pha manifest theo design contract.

## Edge cases

- **Tất cả Downed trong zone:** không launch mới được. Nếu không có người đủ
  điều kiện tự hồi trước deadline thì Lost. Một người self-revive xong có thể launch.
- **Chỉ người đang Downed còn kết nối:** không tự nhận operator; bị giới hạn
  theo revive tokens và thời gian. Grace reconnect không đóng băng timer.
- **Người disconnect trong zone:** entity vẫn ở vị trí hợp lệ, có thể Extracted
  nếu còn Active/Downed eligible tại commit; settlement được lưu và phát lại sau.
  Grace hết trước commit làm người đó Abandoned, không tính như onboard.
- **Capsule nằm trong carry slot bên người:** chưa deposit thì không tính capture
  quota, dù người đó onboard; UI cảnh báo hàng chưa nạp, không tự chuyển custody.
- **Không còn mạng sau commit:** dùng saved manifest, không hủy Success vì UI
  chưa nhận packet. Replay settle không nhân đôi reward.
- **Launch và rút cargo cùng tick:** tuần tự theo sequence; manifest đóng rồi
  command sau bị reject; không bán item đã lấy lại.

## Acceptance criteria

- **EX-01 (P0):** đủ quota/seal + launch đúng hạn → Success; thiếu một primary
  → Withdrawn; cargo-only không launch hoặc wipe → Lost.
- **EX-02 (P0):** deposit/rút cùng ID cập nhật quota đúng; không cho credits
  trước manifest; seal chưa deposit không tính primary.
- **EX-03 (P0/P1):** launch đúng/trước/sau deadline và operator bị hit đúng tick
  cho kết quả theo contract, không theo animation client.
- **EX-04 (P1):** Downed trong zone được cứu với Active onboard; người ngoài
  LeftBehind; disconnect trong grace có manifest đúng entity, không miễn phí cứu.
- **EX-05 (P1):** caller xác nhận current state; chuyển operator/cancel không
  reset timer; mất network sau freeze không duplicate settlement.

## Artifact extraction lab — 04/12/2026

[Artifact runtime](../ARTIFACT_SYSTEM.md) triển khai deposit channel, escrow,
withdraw, launch countdown/cancel, deadline/wipe và manifest một lần cho
artifact-only solo lab. Nạp hàng chưa an toàn; rút cargo đổi revision sẽ hủy
countdown. Chỉ item escrow hợp lệ trong manifest mới tăng recovered Codex;
đồ còn trên tay và escrow của lượt thất bại không được tính. Safe withdrawal
giữ ID/độ bền; geometry bị chắn giữ escrow. Đây không là implementation đầy đủ
capsule/capture, mission outcomes, roster rescue, economy hoặc network ở trên.
