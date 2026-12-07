# Anomaly System — runtime

Ngày 07/12/2026. Meter/director thuần TypeScript trong `packages/game-core`,
không phụ thuộc React, renderer, physics hay Colyseus. Mở `/#anomaly` hoặc
**Kiểm định dị biến** tại bàn trực. Đây là lab graph solo, chưa là mission
map 3D/co-op hoàn chỉnh. Quy mô 1–4 trong cấu hình chỉ kiểm thử pressure.

## Meter và nguồn tác động

Meter chung 0–100; bands chính xác 0–24, 25–49, 50–74, 75–99, 100
(giá trị liên tục: các biên là 25/50/75/100). Không dùng hysteresis thay đổi
nhãn band. 100 kết thúc chu kỳ đúng một lần, ngừng exploration và từ chối
gain/relief tiếp theo. Đây là yêu cầu mới thay proposal saturation trước đó.

`A = clamp(A + (explorationRate + artifactExposureRate) × difficulty.gain × dt

- committedSourceDelta, 0, 100)`. Positive source delta cũng nhân gain;
  capture và anchor relief không nhân difficulty/roster. Time dùng fixed ticks,
  pause không catch up. Capture (-15), neo (-12), pickup (+6), wake (+10),
  environment (+4) là baseline chưa playtest, đọc JSON thay vì UI.

`signal(source, identity, context)` chỉ do authority gọi sau commit. Pickup,
wake, seal và neo ghi nhận một lần theo instance/socket; đổi owner/drop hoặc
đặt lại cùng neo không tạo nguồn mới. Environment identity có cooldown riêng.
Không gửi delta/progress/roster từ client để quyết định trạng thái server.
Artifact exposure dùng rate từ catalog đã validate, không lấy số nhập từ HUD.

## Director

Director lọc event theo meter, tiến trình 0–1, budget, cooldown, active target
và `AnomalyWorld.safe`. Weighted draw chọn loại trước, target sau; target count
không nhân weight. RNG Mulberry32 riêng, hash seed + version + stream; target
và loại được sort theo thứ tự xác định, không phụ thuộc layout RNG hoặc locale.

`pressure = difficulty.pressure × (1 + (players−1) × partyPressure

- progress × progressPressure)`. Pressure tăng refill và rút ngắn global
cooldown cơ sở; per-type cooldown giữ nguyên đến `endsAt + cooldown`. Event
  budget cap và concurrency cap không đổi. Telegraph, active và pending restore
  đều giữ slot. Budget tiêu tại scheduling, không hoàn khi safety cancel; không
  reroll trong cùng tick. Pool rỗng thì bỏ lượt, không tiêu RNG hoặc budget.

Telegraph bắt buộc hoàn tất trước apply; revalidate safety rồi apply atomic.
Mỗi event nguy hiểm đã apply phát một environment source. Secret opening
không tăng áp lực. Snapshot chứa value/band/cycle, seed/config version, event
ID/target/phase/times, budget, RNG state và history giới hạn 64 entries. Có thể
serialize để server broadcast; snapshot không phải checkpoint restore, và
seed không bảo đảm physics replay bit-identical. Chưa có room anomaly online.

## Tám sự kiện và safety

| Event            | Hiệu lực trong adapter graph               | Bảo vệ                                                                                        |
| ---------------- | ------------------------------------------ | --------------------------------------------------------------------------------------------- |
| Power outage     | Giảm room light còn cấu hình backup        | Giữ portable light/readability; không chớp sáng.                                              |
| Door closes      | Loại portal khỏi graph tạm thời            | Mọi mandatory/actor/cargo/anchor/artifact/ghost vẫn tới extraction; vùng cửa trống.           |
| Corridor shift   | Đổi endpoint nhánh phụ sang variant có sẵn | Graph variant hợp lệ, endpoints/vùng sweep trống; restore trì hoãn khi có người/cargo/anchor. |
| Device noise     | Scanner trả unavailable (`null`) tạm thời  | Không tạo evidence giả, không tiêu pin; chặn kích hoạt lúc capture đang chạy.                 |
| False light      | Light decoy có lease                       | Không là evidence, pickup hoặc objective.                                                     |
| Artifact awakens | Tăng load theo multiplier có cap           | Không xóa vật/integrity hoặc đổi custody; artifact fixture vẫn mang được solo.                |
| Ghost behavior   | Tăng bán kính nghe stimulus hợp lệ         | Không đọc vị trí ẩn, buff damage/speed hoặc hồi sinh ghost captured; có telegraph.            |
| Secret opens     | Thêm đường vào khu phụ                     | Latch open; primary không nằm sau cửa bí mật.                                                 |

`AnomalyEnvironment` là world adapter topology có movement/scan/load/hearing
queries thật. `occupiedLinks` là reservation sweep do host simulation quản lý.
Graph lab di chuyển atomic giữa phòng; adapter 3D tương lai phải bổ sung Rapier
shape sweeps/cargo clearances, không dùng graph làm bằng chứng collision an toàn.
Dispose session tháo loop và unload world; không cưỡng ép restore geometry đang
occupied khi một world còn đang chạy. Neo trong vùng restore giữ event slot
cho đến khi neo bị tháo hoặc world unload, không cắt route để giải phóng slot.

## Tích hợp hiện có

- Anomaly Lab: collect/wake/anchor kiểm tra room và one-shot; tám environment
  events, di chuyển theo graph đang có hiệu lực, scanner và journal. Diagnostic
  environment pulse được ghi rõ, không là completion nhiệm vụ.
- Artifact Lab: meter nối custody pickup, artifact effects và exposure catalog;
  100 đánh dấu extraction lost trước pending launch, không cấp manifest.
  Lab này chưa hỗ trợ mutation topology của director.
- Ghost Lab: meter nối wake/effects/capture commit/neo; meter normalized 0–1 vẫn có trong snapshot tương thích.
  Capture stability của Kẻ Đảo Giờ dùng calm cục bộ 4 s, độc lập meter chung
  để không khóa vòng capture → relief. Director thực thi outage/scanner/decoy/hearing; arena
  không có safe door/corridor/secret sockets nên không bật các loại đó.
- HUD dùng Zustand snapshots (10 Hz graph/ghost, 4 Hz artifact), chữ/icon/meter,
  warning và caption event. VI/EN cùng keys, không animation/flash, controls
  native hỗ trợ keyboard/touch. Chưa chứng nhận thiết bị thương mại.

## Cấu hình và kiểm tra

Nguồn runtime `packages/content/src/anomaly.default.json` và
`anomaly-site.default.json`; strict Zod kiểm tra unique IDs/types, references,
sign source, telegraph, budget/cost và ranges. Director copy config cho cả phiên.
`content:anomaly:sync` sinh baseline/schema tại `docs/design/config`, đồng bộ
`balance.anomaly`; `content:anomaly:check` nằm trong `pnpm check`. Chưa có loader
cho toàn bộ balance proposal. Baseline mới chưa qua playtest balance.

Vitest: `anomaly.test.ts` trong core/content, `AnomalySession.test.ts` và source
integration trong lab. Playwright: `anomaly-system.spec.ts` kiểm tra HUD, pause,
telegraph, terminal cycle, keyboard/touch và VI/EN. Kết quả chạy báo riêng;
danh sách này mô tả phạm vi kiểm thử, không tự chứng nhận test pass.
