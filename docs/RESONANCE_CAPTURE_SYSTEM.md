# Resonance Capture — runtime 06/12/2026

Đã có bảy bước và năm mini-game trong **buồng kiểm định độc lập**, chạy solo
hoặc phòng Colyseus thật 1–4 người. Chưa nối map, AI chiến đấu, inventory mission,
extraction, PostgreSQL/Redis hoặc tiến trình tài khoản; chưa hoàn thành P0/P1.
Ghost Lab cũ vẫn là lab AI riêng. Tuning là baseline để playtest.

## Chạy thử

`pnpm dev`, chọn **Thu phục cộng hưởng** hoặc mở `/#capture`. Solo không cần
server. Co-op: tạo phòng, nhập mã ở các client khác trước khi start resonance.
Server phải truy cập được từ mọi client; cấu hình `VITE_SERVER_URL` theo địa
chỉ host nếu chơi LAN. Không dùng localhost của từng thiết bị làm địa chỉ host.

Loài, rarity, Anomaly Level 0–1, thiết bị, trạng thái linh thể và chế độ nhịp
được chọn trước khi tạo room. Đây là tình huống của lab, không phải client
tự khai facts trong trận. Người tham gia không thể thay cấu hình room.

1. Detect xác lập linh thể trong trường cảm biến.
2. Scan đủ thời gian hợp lệ ghi ba evidence type: shape/cadence/residue.
3. Identify chọn giả thuyết đúng từ evidence; sai tăng lỗi, chưa lộ target.
4. Stabilize bật neo và tích lũy thời gian hợp lệ.
5. Tune theo hồ sơ; start hợp lệ reserve hộp trống của primary.
6. Hoàn thành lần lượt năm khóa dưới đây.
7. Seal kiểm tra và commit custody vào Hộp Lưu Ảnh một lần.

## Mini-game và accessibility

| Khóa                        | Điều kiện authority                                                             | Feedback và alternative                                                                                                                          |
| --------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Frequency Matching          | Giữ `abs(f − target) ≤ tolerance` đủ lock time                                  | Số target/dung sai, trace liền/đứt, progress; bàn phím hoặc slider cảm ứng                                                                       |
| Waveform Synchronization    | Frequency và phase cùng đúng, giữ đủ lock time                                  | Hai đường SVG khác pattern, target phase bằng số; không yêu cầu màu                                                                              |
| Symbol Sequence             | Bấm đúng thứ tự chuỗi sinh từ profile + attempt                                 | Hình △ □ ◇ ○ kèm tên/số thứ tự; chuỗi luôn hiện, không cần nhớ hoặc nghe                                                                         |
| Rhythm Matching             | Timed: server receipt time trong ±window. Assisted: tap cách nhau ≥`2 × window` | Countdown bằng số, border/chữ trong cửa sổ, beat count và oscillator tùy chọn; assisted mặc định không có deadline phản xạ hoặc phạt missed beat |
| Cooperative Synchronization | Mọi người còn trong roster đều hợp lệ, tune đúng, ready và giữ đủ thời gian     | Mỗi người có bộ phát riêng; roster/ready bằng chữ. Solo một emitter giải được                                                                    |

Âm thanh Web Audio tổng hợp được bật bằng gesture, volume 0–1; không microphone.
Mọi cue cần giải đều có chữ/số/hình. VI/EN, focus outline, progress có accessible
name, Enter/Space và vùng chạm ≥44 px, reduced motion qua preference/OS,
high contrast theo tokens. Orbit SVG quay chậm, không chớp sáng. Pause solo
dừng simulation/đồng hồ/orbit/audio; tab ẩn không chạy solo. Co-op server vẫn chạy.

## Domain và authority

- `shared/capture.ts`: CaptureRules, CaptureProgress, CaptureResult,
  CaptureReward, CaptureWorld và typed intent/snapshot.
- `game-core/resonance.ts`: CaptureSession thuần, tick ≤100 ms; adapters dùng
  30 Hz, snapshot 10 Hz. Không React state mỗi frame.
- `game-core/capture-bench.ts`: fixture stationary thật, quản lý một reservation
  và một custody. Actor có sẵn Active/tay trống/range/LOS; pin drain 0.2/s khi
  vận hành scan/stabilize/tune/challenge/seal. Không giả combat/movement.
  Khi nối mission, adapter phải lấy facts/equipment từ world authority.
- `content/capture.default.json` + Zod loader là nguồn tuning; mirror/schema
  `docs/design/config/capture.*` sinh bằng `pnpm content:capture:sync`, kiểm
  drift bằng `pnpm content:capture:check` trong `pnpm check`. Cross-field
  validation timing ở Zod, ngoài các bounds của JSON Schema.
- `protocol/capture.ts`: strict schemas, chỉ intent và scenario có bounds;
  không nhận actor ID, vị trí, progress hoặc reward từ client.
- `server/rooms/CaptureRoom.ts`: room `resonance-capture`, max 4, max 40
  messages/s/client. Actor ID lấy từ socket; room ID/attempt/sequence chống
  lệnh cũ/lặp. Reserve khóa roster. Không persistence hoặc account settlement.
- `client/runtime/ResonanceController.ts`: local authority hoặc SDK, slider
  mạng coalesce 80 ms, flush trước action rời rạc; dispose frame/socket/timer.
  Zustand nhận snapshot; local slider draft không cấp progress.

## Difficulty và progress

Chốt tại reserve:

`difficulty = clamp(1 + species[ability] + rarity[rarity] + anomaly × anomalyWeight

- equipment[equipment] + spiritState[state] + (partySize − 1) × partyWeight,
  1, maxDifficulty)`.

Tolerance chia difficulty; lock time nhân difficulty; symbol count tăng
`floor(difficulty − 1)`; beat window chia `sqrt(difficulty)`. Helpers hợp lệ/tune
đúng thêm rate có cap. Difficulty không giảm khi disconnect. Rarity/state là
scenario riêng vì catalog Ghost AI chưa có rarity runtime; không gán canon loài.

Mỗi khóa xong thêm 20% coherence. Scan/stability/partial lock không tăng khi
invalid. Mất range/LOS/hands dừng khóa; qua grace thì decay partial lock. Khóa
đã hoàn thành/notebook được giữ. Đây là contract của mini-game mới, khác
gain/pulse proposal v0.1 và gate AI 40/80/100. Chưa triển khai pulse/đổi recipe.

## Vòng đời và kết quả

- Deadline 180 s simulation từ detect; tick tới deadline chốt timeout trước
  gain. Không gia hạn qua start/ready. Cancel vẫn hợp lệ khi mất LOS/tay bận.
- Timeout, pin hết, inactive, lỗi vượt budget, primary disconnect hoặc custody
  reject không có seal/reward; release reservation. Ghost giữ world custody.
- Cooldown 2 s rồi người hợp lệ còn lại retry: attempt mới, giữ notebook và
  identification, làm lại ổn định và năm khóa; không refill pin/respawn ghost.
  Lệnh attempt cũ bị reject. Không retry sau thành công.
- Helper leave chỉ giảm bonus/roster; primary leave hủy. Người còn lại phải
  retry và reserve hộp của mình. Transport drop xử lý như leave; không tự resume
  held input/channel. Có thể vào lại room bằng mã nếu room còn người và đã
  kết thúc thất bại. Hết client thì dispose; server restart mất lab state.
- Một primary, một reservation. Seal revalidate facts và giao dịch adapter;
  thất bại giữ world custody, thành công sinh ID/result/reward đúng một lần.
- CaptureReward có ID theo seal, credits nguyên theo difficulty và research
  theo config, luôn **pending-extraction**. Chưa cộng tài khoản hoặc unlock.
  Settlement tương lai phải dựa manifest extraction và design contract.

## Kiểm chứng

`ResonanceSystem.test.ts`: sáu loài ở 30/60/120 render Hz, năm khóa, inclusive
tolerance, missing facts, grace/decay, timed/assisted rhythm, cancel/timeout/
retry, stale commands, custody fail, helper barrier và disconnect.
Content/protocol tests kiểm malformed tuning và forged state.

`CaptureRoom.test.ts`: WebSocket thật, hai client capture, bốn client vào room,
khóa roster, forged rewards/seal, primary leave và helper retry.
`capture-system.spec.ts`: UI solo không audio, co-op hai browser context,
helper leave, touch viewport, pause/cancel/retry và screenshots.
Chưa chứng minh WAN/latency cao, thiết bị thật, screen reader hoặc release
performance; assisted rhythm giúp tránh yêu cầu timing chặt trên mạng trễ.
