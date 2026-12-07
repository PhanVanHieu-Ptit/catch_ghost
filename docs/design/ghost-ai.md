# Ghost AI và hành vi linh thể

**Runtime cập nhật 05/12/2026 theo yêu cầu mới:** sáu loài đầu tiên là Ma Chuông,
Kẻ Trong Gương, Ma Giả Vật, Đèn Lạc, Bóng Sương và Kẻ Đảo Giờ. FSM dùng đủ
`Dormant`, `Idle`, `Patrol`, `Investigate`, `Alert`, `Chase`, `Interact`, `Retreat`,
`Weakened`, `Capturable`, `Captured`, kết hợp Utility AI chọn intent.

Nguồn contract/thuật toán: [Ghost AI System](../GHOST_AI_SYSTEM.md).
Tuning và content: [ghosts.default.json](config/ghosts.default.json),
[schema](config/ghosts.schema.json), sinh từ `packages/content/src/ghosts.default.json`.
Acceptance module/lab: GAI-01…GAI-08 trong [matrix](acceptance-matrix.md).
Các giá trị chưa playtest; runtime lab chưa chứng minh P0/P1 mission hoàn tất.

## Contract trạng thái và công bằng

| State | Hành vi và guard |
| --- | --- |
| Dormant | Phát spawn warning, ≥2 s trước wake; authored safe node ngoài LOS/radius. |
| Idle | Nghỉ rồi tuần tra; nhận stimulus/target qua perception. |
| Patrol | Đi graph liên tục, sweep chặn vật cản. |
| Investigate | Đi last-perceived position, memory có expiry; không biết actor ẩn. |
| Alert | Cảnh báo nhận diện ≥1.5 s, chưa hit. |
| Chase | Theo path đến vị trí cảm nhận; không chase tọa độ hidden. |
| Interact | Khóa hướng/vị trí target, windup ≥1.5 s; kiểm lại range/LOS/Active trước một hit/effect. |
| Retreat | Recovery ≥2 s, đi về origin nếu có path, không teleport. |
| Weakened | Coherence ≥40, không tấn công/di chuyển khi valid channel. |
| Capturable | Coherence ≥80; chỉ seal khi đạt 100 và transaction hợp lệ. |
| Captured | Terminal, dừng AI/effects, custody capsule; chưa extracted/rewarded. |

Vision/FOV/distance đều cần LOS. Hearing attenuation theo portal hops, không
microphone. Artifact/anomaly là cue vị trí, không hidden actor tracking.
Light sensitivity ảnh hưởng vision/stimulus và Bóng Sương. Spectator, downed,
spawn/revive protected không thành target. Mọi transition có reason/event ID.
Nav failure không bypass vật cản, không warp; effects không khóa route duy nhất.
Caption/hình thay được audio, không bắt flash hoặc phản xạ nhịp.

## Sáu profile runtime

| Loài | Ưu tiên / behavior | Evidence | Counterplay capture |
| --- | --- | --- | --- |
| Ma Chuông | Noise, hearing ×2 | Đồng vòng / chuông rỗng / nhịp rung | Quiet ≥3 s |
| Kẻ Trong Gương | Tạo ảnh vọng vô tương tác | Viền kép / đáp trễ / mặt gương | Scan reflection |
| Ma Giả Vật | Artifact attraction ×1.8; vỏ cổ vật | Ráp ngược / gõ rỗng / vỏ ráp | Scan disguise |
| Đèn Lạc | Nguồn sáng giả | Quầng đứt / nhịp giữ / vệt sáng | Dập lure trong 2 m/LOS |
| Bóng Sương | Darkness zone, speed boost khi tối | Sương tầng / nhịp giảm / hơi sương | Illumination ≥0.65 |
| Kẻ Đảo Giờ | Anomaly ×2; biến đổi ánh sáng/áp lực | Vạch ngược / gõ đôi / vệt kim | Môi trường cục bộ được làm dịu ≥4 s |

Recipe/frequency/evidence code và cue VI/EN cụ thể ở catalog runtime.
Điều kiện riêng không thay thế notebook/identity/recipe/tuning/anchor/LOS/
Active/free hands/battery/capsule guards. Scan decoy không tạo evidence thật.

## Quan hệ với proposal v0.1

Roam/Manifest/Pursue/Windup/Attack/Recover/Contested/Sealed và bốn tên linh thể
Bóng Khâu Giờ, Người Gấp Lối, Kẻ Hứng Mưa, Khách Trễ Đèn trong GDD/catalog cũ
là proposal trước yêu cầu mới, không là sáu definition runtime. Balance cũ
`cfg.ghost`/`content.spirits` chưa load vào lab. Khi làm full mission capture,
giữ các invariants evidence có provenance, attack telegraph, capsule custody,
server authority và extraction; locking/pulses/helpers/evidence guarantee vẫn
là phần chưa triển khai. Không dùng proposal cũ để mô tả runtime đã có.

Anomaly integration 07/12/2026: điều kiện ổn định của Kẻ Đảo Giờ đo thời gian
làm dịu cục bộ, độc lập global meter. Không yêu cầu giảm meter bằng capture
trước khi chính capture có thể bắt đầu; giữ counterplay ở mức dị biến cao.
