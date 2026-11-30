# Anomaly System và môi trường động

**Ưu tiên:** P0 meter/director/light/cửa vọng; P1 corridor swap; P2 event chains.
Phụ thuộc: [AI](ghost-ai.md), [map safety](procedural-map-generation.md).
Tuning: `cfg.anomaly`, difficulty profile của session.

## Meter và công thức

Một meter `A` chung toàn đội, khởi tạo theo config. Positive drift/action gain
nhân `difficulty.anomalyMultiplier`; negative relief không nhân khó khăn.
`A_next = clamp(A + (passiveGain × dt + positiveActionSum) × difficultyMultiplier
− quietDecay × quietDt − completedRelief, min, max)`.

Quiet được tính khi hết quietDelay từ **noise/anomaly-positive action cuối**
và không Pursue/Contested/capture channel đang bật; passive gain không tự reset
quiet. Stamina regen, đọc hồ sơ và dừng đi không phát noise. Sprint continuous
cost lấy tổng duration từng actor chia roster size, không tính như action mỗi
render frame; walking không cộng action anomaly riêng.

| Action | Nguồn | Chống spam |
| --- | --- | --- |
| Pickup artifact | Custody World → carry đầu tiên hoặc sau action cooldown | Theo item ID, không theo owner mới. |
| Artifact pulse | Hành vi thực phát noise | Theo instance cooldown trong catalog, không per frame. |
| Sprint | Thời lượng sprint hợp lệ | Tích phân simulation time, normalized theo roster. |
| Ghost hit | Damage event hợp lệ | Event ID, không contact lặp. |
| Wrong recipe | Emit sai liên tục quá grace | Theo ghost/capture session và action cooldown. |
| Capture complete | Seal commit thành công | Theo ghost instance, một lần. |
| Revive | Người nhận revive xong | Theo revive event, không lúc start/cancel. |
| Calibration | Hold tại socket được map cung cấp | Hữu hạn số lượt toàn đội, chỉ tiêu khi hoàn tất. |

Recovery/unstuck dùng cost riêng từ physics/interaction, cũng qua cùng meter.
Calibration socket có LOS/reach, yêu cầu không Pursue, không mang hai tay;
cancel không tiêu lượt. Không thể giữ bằng macro để tạo credits/research.

## Bands và hysteresis

Thresholds tăng dần; ban đầu band thấp. Tăng band khi qua threshold tương ứng;
giảm chỉ khi thấp hơn threshold trừ hysteresis. Max chỉ là saturation band,
không có auto-kill, auto-fail hoặc damage không báo trước. Mission deadline
không thay theo meter để người chơi luôn hiểu còn bao lâu.

Meter không trực tiếp nhân thêm damage/speed AI ở v0.1; chỉ mở event pool và
tạo stimulus đã telegraph. Tránh vừa event dày vừa AI buff ngầm gây snowball.

## Director và event safety

Director chỉ chọn khi cooldown xong và số concurrent dưới cap. Filter events
theo band/content stage và safety predicate, sau đó weighted draw bằng RNG
stream riêng. Không event hợp lệ thì bỏ lần chọn, không ép event ở vị trí sai.
Telegraph phải hoàn tất trước effect; giảm flash chỉ thay presentation.

| Event | Eligible band | Tác dụng | Điều kiện bảo vệ |
| --- | --- | --- | --- |
| Light Drift (P0) | Từ threshold đầu | Ánh sáng phòng lệch màu/hướng và âm vọng, không tắt flashlight | Không đổi true evidence; có icon/caption, bản reduced effects giữ độ đọc. |
| Echo Door (P0) | Từ threshold thứ hai | Một cửa nhánh phụ khép tạm, mở lại theo duration | Không khóa primary path duy nhất, không kẹp actor/cargo; sweep phải clear. |
| Folded Corridor (P1) | Từ threshold thứ ba | Đổi nhánh phụ sang variant đã author và validated | Khu vực rỗng, không chứa cargo/anchor/evidence bắt buộc; critical connectivity bất biến. |

Eligibility thresholds là vị trí index trong `bandThresholds`, không hardcode
giá trị meter trong component. Tại saturation chỉ dùng cùng pool/cooldown,
không override concurrency hoặc map safety.

## Edge cases và failure handling

- Meter max: gain vẫn được ghi reason nhưng clamp, negative relief hoạt động.
- Hai calibration completion tranh lượt cuối: atomic counter, một thắng; còn
  lại không consume lượt và UI cập nhật.
- Bước vào vùng swap sau telegraph: revalidate ngay trước commit; hủy event,
  không teleport người để giữ kế hoạch đã chọn.
- Event hết hạn khi room đang occupied: visual kết thúc ngay; geometry restore
  phải chờ safe pose, trong lúc đó giữ route dự phòng đã validate, không kẹp.
- Room/host disconnect: server timer tiếp tục; solo pause dừng meter và events.
- Event rollback không làm hoàn toàn reset cooldown để spam reroll; ghi abort reason.

## Acceptance criteria

- **AN-01 (P0):** cùng action/time log cho cùng A/band; đổi FPS không đổi gain;
  quiet có hiệu quả và passive drift không vô hiệu hóa quiet vô tình.
- **AN-02 (P0):** pickup/drop spam không tạo pulse ngoài cooldown; calibration
  hữu hạn, không tiêu lượt khi cancel hoặc thua custody race.
- **AN-03 (P0/P1):** không event khóa route mandatory, kẹp actor/cargo hoặc
  sửa true evidence. Max meter không tự kết thúc trận.
- **AN-04 (P1):** actor bước vào nhánh ngay trước swap khiến swap cancel;
  các client nhận cùng topology version và cue tương đương reduced effects.
