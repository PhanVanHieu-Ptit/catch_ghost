# Multiplayer gameplay và authority

**Security 16/12/2026:** [Audit và remediation](../SECURITY_REMEDIATION_REPORT.md),
[threat model](../SECURITY_THREAT_MODEL.md), [checklist](../SECURITY_CHECKLIST.md) và
[privacy/retention](../SECURITY_PRIVACY.md) bổ sung protocol v4, server mute/block,
report giới hạn, lobby moderation, default communication off, nickname opt-in,
account deletion và hardening authority/settlement. Capture/Inventory/Diagnostics
và standalone `mission` chỉ đăng ký development/test; `nightshift` vẫn settlement
trong bộ nhớ. Chưa nghiệm thu public production, durable co-op hoặc M1/M2/M3.


**Runtime 12/12/2026 — Cooperative gameplay:** [Contract](../COOPERATIVE_GAMEPLAY_SYSTEM.md)
đã nối ping/quick chat ưu tiên, shared objectives, mang đôi có lời mời, cộng
hưởng/cứu hộ, shared extraction, HUD đội, spectator, bốn kỹ năng hỗ trợ và
hiệu ứng hài có TTL vào room `nightshift` 1–4 người. Có AFK/disconnect và luật
chống cản trở; không voice hoặc giả giọng người chơi. Protocol v3, tuning
`multiplayer.cooperation`. Phạm vi buồng 3D theo node; chưa full map Rapier,
durable account settlement hoặc nghiệm thu M1/M2/M3.

**Runtime 10/12/2026 — Multiplayer rooms:** [Contract triển khai](../MULTIPLAYER_SYSTEM.md)
đã có guest authentication, room/session 1–4 người, public/private, mã mời,
ready/role/equipment, countdown, reconnect và lifecycle Waiting → Preparing →
Loading → Playing → Extracting → Results → Closed. UI `/#lobby` dùng server
Colyseus thật và MissionSystem trên bản đồ node. Tuning `multiplayerRuntime`
thay proposal lobby/network trong phạm vi này; chưa mission 3D/Rapier co-op,
account login, Redis multi-process hoặc durable settlement cho room mới.
Không đánh dấu M1/M2/M3 hoàn tất.

**Ưu tiên:** P1 MVP; P0 chạy cùng simulation contract qua local adapter; P2 voice,
public matchmaking và advanced replication. Tuning: `cfg.network`, session/party profiles.
Phụ thuộc: [contract](design-contract.md), [custody](physics-and-artifacts.md),
[persistence](progression-and-economy.md). Giữ nguyên stack Colyseus/WebSocket/Node.js.

## Roster, phòng và quyền

Phòng invite-only, cùng protocol/content version, tối đa theo session config.
Host điều khiển chọn mission/difficulty và kick **trong Lobby/Preparation**;
mọi thay đổi briefing xóa ready. Deploy cần tất cả connected members ready,
đợi `cfg.session.briefingReadyCountdownSec` không có thay đổi; mất ready thì hủy countdown,
chốt roster và không thêm tài khoản mới giữa trận. Reconnect cùng player/session
được nhận lại entity; không coi là late join mới.

Host chỉ là quyền điều hành, không là máy chạy authoritative world. Host rời
chuyển vai trò cho connected member sớm nhất theo roster order; simulation
không reset hoặc host-migrate qua browser. Không kick giữa trận trong MVP.
Không có body-block player, friendly-fire hoặc cướp inventory ngoài consent.

## Server authority

| Client gửi | Server kiểm tra | Server quyết định |
| --- | --- | --- |
| Move/look intent, input sequence | Identity, rate, expiry, tốc độ và collision | Transform/HP/stamina hợp lệ. |
| Interact/use/skill | Actor state, reach/LOS, target version, slot/charge/cooldown | Custody, consume, channel progress. |
| Frequency/cadence/hypothesis | Kiểu/range hữu hạn, evidence đã xác nhận | Recipe validity, coherence và seal. |
| Deposit/launch/cancel | Manifest version, zone, primary, warning consent | Countdown, boarding và outcome. |
| Purchase/care/research | Outside-mission, owned data, wallet/version/permission | Durable grant/consume một lần. |

Command có mission/session ID, actor binding từ authenticated connection,
command ID, sequence và payload tối thiểu. Không nhận playerId tùy ý để điều
khiển người khác. Invalid/NaN/oversized/unknown IDs/rate excess bị reject,
không broadcast payload không kiểm soát. Không gửi seed/RNG secrets nếu future
anti-cheat cần ẩn; P1 không dựa vào việc client không đọc được world data.

Physics/rules chạy server theo fixed tick, snapshot theo network profile.
Client có interpolation và local camera response, correction không tự quyết
interaction. Input stale mất hiệu lực, không giữ sprint/use vô hạn khi mất packet.
Compensation bị cap, chỉ phục vụ interaction timestamp trong history hợp lệ;
không rewind rewards, sealed custody hoặc deadline để tin kết quả client.

## Cơ chế phối hợp

- Chia scan/ghi hồ sơ, dẫn ghost, cầm emitter, mang cargo và trông đường thoát.
- Helpers tăng capture rate có cap; rời channel không làm primary reset vô cớ.
- Pair carry chia load, không là điều kiện primary; baseline solo vẫn mang được.
- Ping semantic gồm evidence/cargo/rút lui/nguy hiểm, shared notebook đủ chơi
  không voice. Text có giới hạn độ dài/rate và không render markup tùy ý.
- Revive có recipient token; không vòng revive vô hạn giữa hai người.
- Launch không cần unanimous vote nhưng caller phải xác nhận bỏ người/thiếu
  primary; ai Active trong zone cũng có thể cancel theo extraction spec.

## Disconnect và reconnect

Khi socket mất: release input/channel; cargo carry hạ an toàn, pair chuyển theo
physics spec; capsule/tool đang gắn người vẫn giữ custody. Avatar đứng tại
last authoritative pose, không teleport về spawn. Protection ngắn khỏi trở thành
**target mới** dùng disconnectTargetGraceSec, tối đa một lần mỗi actor/mission;
attack đang Windup vẫn được revalidate/hit bình thường. Sau đó avatar chịu
nguy hiểm như người đang đứng yên, không invulnerability do chập mạng.

Reconnect trong grace khôi phục HP/state/slot/pin/token/cooldown/position hiện
tại, kể cả Downed/Lost; không trả vật world đã có teammate nhặt. Countdown của
operator disconnect bị hủy, không ngầm chuyển operator.

Hết reconnectGrace: actor Abandoned, thả capsule cargo tại pose hợp lệ, vô hiệu
hóa command, baseline tools còn lại không biến thành vật phẩm persistent bán
được. Người đó không reconnect vào roster trong mission này; chỉ xem kết quả
sau khi debrief. Deadlines/wipe có thể kết thúc mission trước grace.

Không còn connected clients: room vẫn chạy timer/AI trong abandonedRoomGrace;
đủ thời hạn mà chưa có terminal outcome thì Abandoned, đóng room. Nếu wipe/
deadline xảy ra trước thì Lost. Tất cả bấm Leave chủ động là Abandoned ngay,
không chờ grace. Server process chết là lỗi hạ tầng, dùng SystemAbort/journal,
không quy mất mạng browser thành SystemAbort.

## Replication, versioning và settlement

Entity IDs/custody version/mission state có sequence; client bỏ snapshot cũ,
resync full snapshot khi gap hoặc topology mismatch. Visual events có ID để
không phát SFX/capture popup lặp. Rate/snapshot targets là mục tiêu đo, chưa
phải bảo đảm hạ tầng. Latency cao hiển thị warning và interpolation, không
thay hit damage/quota riêng cho một client.

PostgreSQL lưu mission journal/settlement khi P1 persistence có; Redis phục vụ
presence/coordination, không wallet authority. Single server room là authority
của world; không cho hai process cùng ghi simulation của cùng room instance.
Trận resolved giữ manifest để reconnect đọc, không cho gửi interaction mới.

## Edge cases và acceptance

- **MP-01:** hai/bốn context cùng nhặt/consume/seal một instance chỉ một owner
  và một grant; entity/version conflict không làm mất item.
- **MP-02:** host rời giữa capture và launch: quyền lobby chuyển, world/cooldown/
  quota giữ nguyên; operator disconnect hủy countdown đúng extraction contract.
- **MP-03:** reconnect trước/sau grace, all-disconnected, avatar Downed và
  manifest đã freeze đều cho state đúng, không cấp lại kit/token/reward.
- **MP-04:** forged HP, position, credits, ghost ID/hypothesis/evidence, out-of-range
  frequency và command flood không thay authority state ngoài luật cho phép.
- **MP-05:** QA baseline và profile RTT 100/200 ms, jitter 50 ms, loss 2%;
  không duplicate/race/soft-lock. Ghi correction rate và completion failures;
  không tuyên bố hỗ trợ mạng cao hơn chỉ vì socket vẫn kết nối.
- **MP-06:** server crash sau manifest/giữa transaction/before settlement xử lý
  bằng journal/idempotency: hoặc hoàn nguyên SystemAbort hoặc replay grant đã commit,
  không vừa refund consumable vừa grant reward.
