# Cooperative gameplay — runtime 12/12/2026

Triển khai trong room Colyseus `nightshift` tại `/#lobby`, từ 1 đến 4 người.
Dùng MissionSystem, GhostSystem, WorldSimulation và replication hiện có; không
phải multiplayer giả hoặc một world thứ hai. Phạm vi là buồng 3D theo node;
chưa tích hợp bản đồ Ga tàu số 0/Rapier hoặc durable account settlement.
Không nghiệm thu toàn bộ gate M1/M2/M3 qua thay đổi này.

## Giao tiếp ưu tiên

- Sáu ping: ở đây, nguy hiểm, cổ vật, cộng hưởng, rút lui, cầu cứu. `P` ping tại
  đây và `H` cầu cứu khi focus khung 3D; cũng có nút keyboard/touch.
- Tám quick chat định sẵn: đồng ý, không, cảm ơn, theo tôi, chờ, giúp đỡ,
  sẵn sàng, về điểm rút lui. Không nhận văn bản tự do hoặc tọa độ từ client.
- Ba emote: vẫy tay, cúi chào, ăn mừng. Pose đơn giản, không nhấp nháy;
  reduced motion bỏ chuyển động chân và phần nâng người khi ăn mừng.
- Server lấy danh tính từ socket, vị trí/node từ authority. Zod strict,
  sequence riêng cho kênh team, room/version checks, cooldown chung ping/chat/emote.
  Mỗi người có tối đa một ping hiện hành; FIFO feed có cap và TTL.
- Ping có marker 3D cùng nội dung chữ trong feed VI/EN, `aria-live` polite.
  Tắt toàn bộ tín hiệu nhận hoặc mute riêng từng đồng đội tại HUD; áp dụng
  cả feed, marker và emote. Đây là preference trong phiên UI hiện hành.
- Tín hiệu không tăng mission revision, không vô tình hủy consent rút lui.
  Downed được ping/chat; nhân vật terminal chỉ dùng spectator và xem kết quả.
- Không voice chat, microphone, upload recording, clone giọng hoặc giả mạo
  đồng đội. Danh mục câu định sẵn được dùng chung cho mọi lứa tuổi; không có
  kênh liên lạc rộng hơn để lách giới hạn.

## Vận chuyển và mục tiêu chung

Một instance cargo chỉ có một custody/owner và tối đa một `partnerId`.
Người mang chính mở lời mời `carryOffer`; người thứ hai tự nguyện `carryJoin`
khi Active, còn tay trống, cùng node, trong reach và cả hai không bận thao tác.
Không ghép đôi khi chưa được mời hoặc lôi người khác vào cặp bằng ID giả.

Người chính điều hướng; người phụ đi sát bên và không bị input của mình kéo
ngược người chính. Travel theo graph chuyển cả hai atomically. Hai người có
animation Carrying, dùng chung cargo, ghi cả hai vào contributors. Mỗi người
đều có thể hạ vật bằng drop/cancel. Downed/disconnect/AFK cũng hạ vật an toàn,
hủy channel liên quan và xóa partner/invitation; reconnect không tự nhận lại đồ.
Solo vẫn vận chuyển được; tốc độ movement khi mang một mình là tuning, mang
đôi bỏ penalty đó. Prediction client dùng cùng hệ số. Đây là carry kinematic
trong buồng, chưa có lực dây/Rapier pair-carry trên map đầy đủ.

Mục tiêu mission và tiến độ hiển thị chung. Relay cooperative đòi hai channel
có khoảng thời gian chồng nhau; contributors cargo được giữ qua deposit.
Escrow trong room đội chỉ được nộp, không withdraw để phá quota của đội.

## Cộng hưởng và hỗ trợ

Capture vẫn dùng bảy stage/năm challenge của Resonance Capture. Helper phải có
thiết bị, pin, tay trống, đúng range/LOS và tự điều chỉnh emitter/ready. Bonus
helper có cap; party difficulty được freeze khi bắt đầu, không hạ khi người
rời trận. Seal chỉ một lần bởi primary, tạo cargo pending-extraction, chưa trả
thưởng. Primary disconnect/down hủy attempt; helper rời không nhân đôi capsule.

Nếu helper cố tình không ready, primary có nút tiếp tục không cần helpers.
Server loại helper khỏi attempt nhưng giữ nguyên rules/difficulty đã freeze;
helper không thể tự gia nhập lại reservation đó. Attempt sau có thể tham gia
bằng capture intent khi reservation chưa khóa. Chỉ primary Active được loại
helpers; không thể dùng lệnh này để ngắt capture của người khác.

Cứu hộ dùng channel revive hiện có: cùng node/reach, target Downed và có token,
không có hai revive channel cùng target. Token của target chỉ trừ khi hoàn tất.
Downed không được movement/emote; terminal không được tương tác gameplay.

Bốn kỹ năng team có intent riêng; server suy ra nghề, kiểm người nhận, reach,
trạng thái và tác dụng hữu ích trước khi bắt đầu cooldown:

| Nghề             | Tác dụng phối hợp                                                                                                |
| ---------------- | ---------------------------------------------------------------------------------------------------------------- |
| Trinh sát        | Bật đường về qua các node đã đi; HUD cả đội đọc trail chung trong snapshot. Giữ cooldown active nghề hiện có.    |
| Kỹ thuật viên    | Chuyển pin của mình cho đồng đội, cap theo dung lượng và pin thực; bảo toàn tổng pin.                            |
| Nhà nghiên cứu   | Bonus khóa cộng hưởng tạm thời cho primary ở gần; mất hiệu lực khi helper không còn hợp lệ. Cộng vào helper cap. |
| Người vận chuyển | Rút ngắn một channel deposit/revive của đồng đội; mỗi channel chỉ nhận một lần, không stack vô hạn.              |

Team cooldown giữ qua disconnect/reconnect; không tiêu khi lệnh không hữu ích.
Kỹ năng solo hiện có vẫn dùng qua Mission Operations.

## AFK, phá đội, extraction và spectator

- Đồng hồ AFK dùng thời gian simulation. Input mới có movement/rotation hoặc
  tương tác được chấp nhận mới ghi hoạt động; heartbeat neutral/replay không
  tự giữ presence. Khi AFK, hạ cargo và rời capture/channel, giữ avatar có thể
  quay lại chơi. Không tự thưởng, tự đổi quota hoặc tự điều khiển cứu người.
- Reconnect giữ ghế/entity/cooldown trong grace. Grace hết theo luật mission;
  không spawn kit/cargo/token/reward mới. Toàn đội mất kết nối có room timeout.
- Nhân vật không va chạm nhau trong adapter buồng, tránh body blocking. Door
  không đóng lên người/ghost hoặc cắt ngang travel channel. Cửa tự mở khi không
  còn người Active/connected trong buồng hoặc hết safety lease; sau đó có
  khoảng mở bắt buộc trước khi được đóng tiếp. Đồng đội cũng có thể tự mở cửa.
- Rút lui vẫn kiểm hold/countdown, consent revision, cảnh báo người/vật ở ngoài,
  cứu Downed trong zone, LeftBehind và manifest/settlement bất biến.
- Mỗi nonoperator có một lần hủy departure trong trận. Khi có yêu cầu departure
  (kể cả hold), chỉ cho họ tiến gần extraction, nộp/hạ cargo, cứu hộ hoặc hủy
  trong ngân sách; không cho đi ra xa, spam task/ability/launch phá consent.
  Operator hủy thì có thời gian chờ trước khi tự launch lại để người khác
  được khởi hành. Operator disconnect hủy an toàn. Chat/ping/emote vẫn dùng được.
- Sau bleedout/terminal, tự chọn đồng đội Active/connected để quan sát. Có thể
  đổi mục tiêu; server kiểm và tự chọn lại nếu mục tiêu rời/gục. Không còn ai
  thì hiển thị rõ. Camera và interest filtering cùng dùng mục tiêu server chọn;
  spectator không có quyền movement, capture, custody hoặc phát tín hiệu gameplay.

## Tình huống hài và provenance

Cổ vật world tự lắc/di chuyển trong bán kính nhỏ, bị giới hạn trong buồng và
cùng phía partition. Vị trí vừa thả được giữ ở tick thả; khi carried/escrow thì
không wander. Không đổi giá trị, custody hay ghi nhận objective vì hiệu ứng.

Director theo fixed clock luân phiên: hình ảnh giả dạng vòng/tinh thể của
linh thể, mũ lệch pha tạm thời, đèn lồng cúi chào. Lease có TTL; không đổi
identity/hitbox/power hoặc giả tên/giọng đồng đội. Có thông báo chữ VI/EN;
cleanup khi hết lease, kết thúc mission hoặc dispose. Primitive được viết
trực tiếp trong renderer, không tải tài sản ngoài. Hồ sơ DH-DES-COOP-001 tại
[Originality](ORIGINALITY.md) và [manifest](../assets/licenses.json).

## Cấu hình và kiểm thử

`packages/content/src/multiplayer.default.json` → `cooperation` là nguồn tuning.
Zod validate trước khởi tạo; `content:multiplayer:sync/check` sinh baseline,
schema và aggregate design config. `MULTIPLAYER_VERSION = 3` yêu cầu client và
server đồng bộ. Team protocol không có expected mission revision vì không
tranh với luồng gameplay; bản thân gameplay vẫn dùng revision/custody checks.

| Acceptance | Kiểm tra                                                                                                         |
| ---------- | ---------------------------------------------------------------------------------------------------------------- |
| COOP-01    | 1/2/3/4 người, ping authority, shared objectives và toàn đội extraction                                          |
| COOP-02    | Schema, actor spoof, arbitrary text/voice/position, replay, rate/TTL/marker replacement                          |
| COOP-03    | Carry invitation/reach/free hands/cap, shared travel, release và disconnect/reconnect cả hai phía                |
| COOP-04    | Wander bounded, đứng yên khi carried/escrow; escrow chống withdraw phá đội                                       |
| COOP-05    | AFK bỏ tương tác, neutral heartbeat không reset, có thể quay lại                                                 |
| COOP-06    | Shared relay overlapping channels; cứu hộ một token, distress ping, terminal guards                              |
| COOP-07    | Spectator chọn/đổi/fallback và interest filtering đúng perspective                                               |
| COOP-08    | Bốn nghề: hữu ích mới cooldown, bảo toàn pin, capped/nonstacking hỗ trợ, giữ cooldown reconnect                  |
| COOP-09    | Cộng hưởng 1/2/3/4 người, helper bonus, primary-only seal, một capsule, không reward sớm                         |
| COOP-10    | Dismiss helper phá đội giữ difficulty, late helper không nhập reservation                                        |
| COOP-11    | Decoy/cosmetic/environment TTL, identity/objective/reward bất biến                                               |
| COOP-12    | Shared extraction, communication không hủy consent, cancel budget, operator retry/drop và door safety lease      |
| COOP-13    | Socket thật: danh tính, ping/chat, invalid payload, pair custody và reconnect; browser VI/EN, mute, touch 390 px |

COOP-01…12 và spectator interest: `CooperativeInteractions.test.ts` (31 cases).
Socket: `MultiplayerRoom.test.ts`; browser: `multiplayer.spec.ts`. Regression
ResonanceSystem/MissionSystem/network synchronization bảo vệ những luật kế thừa.
PostgreSQL integration cần DB riêng; WAN, tablet/điện thoại vật lý, screen reader,
asset final và balance playtest vẫn cần QA, không suy diễn từ Chromium emulation.
