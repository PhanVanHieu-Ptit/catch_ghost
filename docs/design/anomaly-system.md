# Anomaly System và môi trường động

**Cập nhật 07/12/2026:** [runtime contract](../ANOMALY_SYSTEM.md) thay proposal
quiet decay/hysteresis/saturation trước đây theo yêu cầu trực tiếp mới.
Meter/director và graph lab đã có; corridor 3D mission/co-op chưa nối.

## Luật meter

Một meter chung toàn đội, clamp 0–100. Band 0–24 Ổn định, 25–49 Nhiễu động,
50–74 Dị thường, 75–99 Hỗn loạn, 100 Kết thúc chu kỳ không gian.
Giá trị liên tục dùng biên 25/50/75/100, không lệch nhãn vì hysteresis.
100 terminal một lần; không hồi phục sau terminal. Cảnh báo Hỗn loạn nêu rõ
mốc kết thúc; không có sát thương ngầm do band.

Thời gian khám phá và exposure cổ vật tăng theo simulation time; pickup,
ghost wake, environment commit tăng theo nguồn có danh tính. Capture seal
và kích hoạt neo thành công giảm áp lực. Positive nhân difficulty gain;
negative relief không nhân. Pickup/wake/capture/anchor chỉ một lần mỗi
instance/socket; environment có cooldown. Drop/redeploy không farm relief.
Baseline/schema: [anomaly.default.json](config/anomaly.default.json),
[anomaly.schema.json](config/anomaly.schema.json), đồng bộ `cfg.anomaly`.

## Director và safety

Director dùng weight, min band/progress, difficulty và roster 1–4. RNG stream
riêng theo seed/version. Event budget hồi hữu hạn, cooldown toàn cục và theo
loại; cap đồng thời tính cả telegraph và deferred restoration. Pool rỗng thì
bỏ lượt. Cảnh báo trước effect; safety check lại ngay trước apply atomic.
Cancel không hoàn budget/cooldown hoặc reroll ngay.

Tám event: mất điện, cửa tự đóng, hành lang thay đổi, nhiễu thiết bị, nguồn
sáng giả, cổ vật thức tỉnh, thay đổi hành vi linh thể, mở khu vực bí mật.
[Bảng hiệu lực/bảo vệ](../ANOMALY_SYSTEM.md#tám-sự-kiện-và-safety) là contract.
Không cắt route mandatory/extraction; không kẹp hoặc đổi geometry qua người,
cargo/anchor; không tạo evidence giả, mất artifact hoặc respawn ghost captured.
Secret latches open; restore corridor chờ vùng trống, giữ slot concurrent.

## Acceptance

- **AN-01:** cùng fixed-tick input/seed/config/context log cho cùng meter,
  event IDs/target/timing và RNG state; 30/60/120 FPS tương đương; pause không drift.
- **AN-02:** source commit theo instance; environment cooldown; relief đúng dấu,
  không theo difficulty; 100 terminal duy nhất, không launch/reward sau đó.
- **AN-03:** mọi mục tiêu/cargo/actor có route extraction, không kẹp hoặc sửa
  true evidence; các event có lease/cleanup và warning bằng chữ.
- **AN-04:** occupancy thay sau telegraph làm cancel; restore trì hoãn khi
  không an toàn; secret không nhốt người; snapshot topology có version.
- **AN-05:** budget/cooldown/concurrency chịu mọi difficulty/roster/progress;
  không ép event khi pool rỗng; config invalid reject; VI/EN/keyboard/touch.

Graph acceptance không chứng nhận collider mission 3D hoặc đồng bộ nhiều client.
