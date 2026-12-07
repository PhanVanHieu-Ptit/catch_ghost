# Resonance Capture System

**Runtime 06/12/2026:** [Resonance Capture System](../RESONANCE_CAPTURE_SYSTEM.md)
có bảy bước và năm mini-game theo yêu cầu mới trong solo/Colyseus lab 1–4
người. Tuning `config/capture.*`, không load `cfg.capture` proposal bên dưới.
Runtime giữ khóa đã hoàn thành, decay partial lock; chưa có pulse/mission AI,
map/extraction/settlement. Ghost Lab cũ vẫn là gate riêng; proposal v0.1 bên
dưới không thay thế contract runtime mới.

**Ưu tiên:** P0 đủ vòng nhận diện/neo/tune/seal solo; P1 trợ giúp co-op;
P2 pattern nâng cao. Tuning: `cfg.capture`, `content.spirits`.
Phụ thuộc: [AI](ghost-ai.md), [equipment](inventory-and-equipment.md), [contract](design-contract.md).

## State machine

`Unknown → Observed → Identified → Anchored → Locking → Channeling → Sealed`.
Locking/Channeling có thể trở về Anchored; thu neo về Identified. Sealed là
terminal cho ghost instance. Notebook retained sau mất channel, không scan lại
để phạt thao tác chạm nhầm. Unknown/Observed vẫn có thể đặt neo thử, nhưng
không gain coherence trước Identified.

## Nhận diện và chuẩn bị

1. Ghi ít nhất `cfg.capture.minimumEvidenceTypes` type khác nhau của cùng
   ghost: shape/cadence/residue. Scan lặp một code không tăng số type.
2. Chọn hypothesis; phù hợp evidence và duy nhất trong catalog mới Identified.
   Thiết bị nêu xung đột nếu chọn sai; không cho biết hidden ghost ID từ client.
3. Chọn cadence recipe rời rạc và chỉnh frequency normalized trong miền config.
   Notebook trình bày khoảng gợi ý/recipe từ profile đã nhận diện; không bắt
   học thuộc tần số hoặc mua research mới có thể bắt loài.
4. Deploy anchor trên floor socket clear, trong reach, ngoài cửa/zone động/
   cargo tray. Một anchor dựng đủ vòng tự động cho solo; không cần ba người
   đứng ở ba góc. Đặt sai vị trí bị reject, không mất item/pin.
5. Reserve capsule trống của primary operator và ghost instance khi lock bắt
   đầu. Capsule có thể đeo bên người; không cần bỏ xuống rồi nhặt lại để seal.

## Điều kiện và công thức

Primary là người bắt đầu channel còn lock; một ghost chỉ có một capture session.
Điều kiện `valid`: đã Identified; cadence đúng; `abs(f − target) ≤ tolerance`;
ghost trong anchor range; operator trong emitter range và có LOS; cả hai cùng
session; operator Active, đủ pin, không mang vật hai tay; capsule còn reserve.

Khi valid liên tục đủ lock duration, bắt đầu gain. Mất valid ngắn hơn
interruption grace giữ lock time nhưng **không gain trong thời gian invalid**.
Mất valid lâu hơn reset lock, decay coherence theo giây invalid; số đã gain
không lập tức về không. Đặt lại anchor hoặc đổi recipe chủ động reset coherence
và lock time, có UI xác nhận; không reset AI/anomaly/cooldown.

`gainRate = cfg.capture.gainPerSec × party.captureRateMultiplier ×
(1 + min(validHelpers × helperGainPerPlayer, helperGainCap))`.
`coherence = clamp(previous + rate × validDt − decayPerSec × invalidDt,
0, coherenceMax)`; không cộng dt hai lần. Gain chỉ dùng dt sau lock hoàn tất.

Helpers phải Active, emitter đúng recipe/tần số/phạm vi/LOS, đủ pin, không
mang hai tay. Một actor không vừa primary vừa helper. Co-op bonus bị cap;
không cộng nhân nghề để xóa thử thách. Helper mất kết nối chỉ giảm bonus,
không reset session nếu primary còn hợp lệ.

Ghost bắt đầu pulse timer khi lần đầu vào Channeling (không phải từ Deploy);
giữ timer của ghost khi reset lock/đổi primary để không spam start tránh pulse.
Ghost phát pulse theo simulation interval; pulse ngắt channel trong config
duration và có cue trước. Soften Pulse có thể chặn gián đoạn cho actor đang
được bảo vệ; không chặn damage hoặc bỏ qua invalid range. Hết pin làm invalid;
không drain khi emitter đã tắt, menu solo pause hoặc lệnh bị reject.

## Seal và hủy

Chạm max coherence khi valid: atomic chuyển ghost từ WorldAI sang reserved
capsule, giải phóng AI, tạo sealed ID/event, cộng anomaly một lần. Capsule không
được trade/drop cùng tick ngoài custody transaction. Khi đó mục tiêu capture
**chưa** được xem là extracted; phải deposit seal và rút lui.

Primary Downed/disconnect trước seal: hủy reservation sau release; coherence
giữ và decay, người khác có thể bắt đầu session mới bằng capsule trống/recipe
đúng sau cooldown. Ghost không được spawn lại, nhân bản hoặc biến mất.

Sai recipe kéo dài hơn grace tạo anomaly action với cooldown; không trừ pin
từ rejected start, nhưng emitter đã đang bật vẫn drain bình thường. Khi hết
coherence, trở lại Anchored với cooldown trước thử mới, không phá anchor.

## Edge cases

- Hai người start/seal cùng tick: một primary lock thắng; helpers tham gia
  bằng command riêng, không có hai capsule chứa cùng spirit instance.
- Capsule đầy/hết reserve/rơi khỏi owner: start bị chặn hoặc session hủy
  có reason; không mất ghost sau max coherence nếu commit validation fail.
- Ghost ra khỏi field/cửa đóng/AI hit: invalid và decay; không tiếp tục gain
  do UI hold, lost focus hoặc packet input cũ.
- Perfect frequency ở biên tolerance: inclusive. NaN/out-of-range bị reject,
  không clamp lệnh gian lận để tự tune đúng.
- Down hoặc deadline cùng tick: contract quyết định; popup thành công client
  không cấp unlock nếu server chưa có seal và extraction.

## Acceptance criteria

- **RC-01 (P0):** baseline solo nhận diện và capture được từng loài P0;
  không yêu cầu microphone, rhythm reflex hoặc knowledge unlock trước đó.
- **RC-02 (P0):** thiếu evidence, sai cadence, tần số ngoài tolerance, thiếu
  LOS/pin hoặc hai tay bận đều không gain; UI phân biệt đúng lý do.
- **RC-03 (P0):** grace không tạo gain khi invalid; decay/gain độc lập FPS và
  clamp; pulse/skill có cùng semantics giữa mouse và touch.
- **RC-04 (P1):** helper bonus có cap, disconnect không duplicate/reserve capsule
  mãi; chỉ một sealed custody transition cho ghost.
- **RC-05 (P0/P1):** capture cuối timer nhưng chưa deposit/extract không được
  tính Success hoặc cấp collection; hit/launch đồng tick tuân contract.

## Runtime AI gate — 05/12/2026

[Ghost Lab](../GHOST_AI_SYSTEM.md) đã có eligibility/channel/capsule transaction
để thử sáu loài theo yêu cầu mới. Profile riêng trong `config/ghosts.*`; các state
AI Weakened/Capturable/Captured và ngưỡng 40/80/100 là contract của lab. Full
state machine nhận diện/Locking/pulse/helpers/extraction ở trên vẫn là proposal,
chưa được coi đã triển khai bởi module này. Capsule lab không cấp collection,
mission Success hoặc rewards. Xem GAI acceptance riêng.
