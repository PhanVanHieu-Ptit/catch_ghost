# Ghost AI và hành vi linh thể

**Ưu tiên:** P0 hai archetype, một ghost hoạt động mỗi trận; P1 thêm hai loài;
P2 phối hợp nhiều linh thể. Tuning: `cfg.ghost`, `content.spirits`.
Phụ thuộc: [map](procedural-map-generation.md), [capture](resonance-capture.md).

## State machine và điều kiện chuyển

| State | Hành vi | Chuyển trạng thái |
| --- | --- | --- |
| Dormant | Chưa tấn công, phát dấu ambient đã author | Người rời spawn/khởi động scan hợp lệ → Roam. |
| Roam | Đi patrol graph, để dấu theo archetype | Stimulus hợp lệ → Investigate; gặp target rõ → Manifest. |
| Investigate | Đi tới last known stimulus, không theo tọa độ hidden | Thấy target → Manifest; hết memory → Roam. |
| Manifest | Hiện silhouette và cue nhận diện; chưa hit tức thì | Có target và đường đi → Pursue; mất dấu → Investigate. |
| Pursue | Dùng nav graph và LOS; target position là last observed | Vào attack range/LOS → Windup; hết memory → Investigate. |
| Windup | Telegraph âm/thị giác/caption, chốt hướng | Sau duration, revalidate range/LOS → Attack hoặc Recover. |
| Attack | Một damage event trên một target hợp lệ | Luôn → Recover; không damage theo frame. |
| Recover | Hở cửa sổ tránh/capture, attack cooldown vẫn chạy | Cooldown/recovery đủ → Roam/Pursue theo perception mới. |
| Contested | Trong trường neo và có channel đúng, phát pulse theo lịch | Coherence đủ → Sealed; không ai channel hết grace → Investigate. |
| Sealed | Không AI/attack/evidence mới; capsule giữ custody | Không quay về world trong cùng mission. |

Không teleport xuyên cửa để sửa pathfinding. Nav failure chuyển Investigate
tại điểm đi được sau timeout; ghost không tấn công qua vật cản. Mọi transition
ghi reason/event ID để debug, không phụ thuộc render animation kết thúc hay FPS.

## Senses và target scoring

Vision: distance + cone + physics LOS từ sensor tới target, chặn bởi kiến trúc;
không chặn bởi UI, không nhìn xuyên tường do model trong suốt. Hearing: noise
event do simulation sinh, lọc bằng room graph attenuation: effective noise radius
bằng source radius nhân `cfg.ghost.noiseTransmissionPerPortal` mũ số portal
trên đường ngắn nhất; không đọc microphone.
Mùi/cảm giác siêu nhiên không cho phép tự biết mọi vị trí người chơi.

Score là weighted sum của proximity normalized, recent noise normalized,
carried-artifact flag và đang phát resonance flag. Proximity dùng khoảng cách
tới **last perceived position**, `1 − clamp(distance / sightRange, 0, 1)`;
recent noise dùng `1 − clamp(noiseAge / hearingMemory, 0, 1)`. Hai flag chỉ
được cập nhật khi sense event quan sát được, không đọc trạng thái người sau
tường. Noise không có owner hợp lệ chỉ tạo vị trí Investigate, không target
một người ngẫu nhiên. Chỉ xét người đã được cảm
nhận còn trong memory. Weights từ config và tổng bằng một; đổi target chỉ khi
score mới hơn score hiện tại quá retarget margin. Tie theo entity ID ổn định.
Downed không phải attack target; không camping người vừa revive trong grace.

Spawn bảo vệ ban đầu ngừng khi từng người rời vùng, bắt đầu scan/emit/tương tác
gameplay hoặc hết `cfg.player.spawnGraceSec`, tùy điều kiện nào tới trước;
extraction/supply không được hưởng bảo vệ vĩnh viễn. Sau capture có grace
event director theo config, không xuất hiện ghost thay thế trong P0/P1.

## Hai loài P0 và evidence

| Loài | Ưu tiên stimulus | Chữ ký hình / nhịp / residue |
| --- | --- | --- |
| Bóng Khâu Giờ | Lặp cùng interaction hợp lệ trên cùng target trong cửa sổ catalog tạo stimulus | Đường chỉ song song / nhịp đều / vệt ngưng tụ khô. |
| Người Gấp Lối | Pickup hoặc chuyển phòng của cổ vật trong attention radius | Viền gấp / nhịp lệch / sợi giấy. |

Evidence là code có type và provenance, không chỉ một tiếng động có thể bỏ lỡ.
Scan hợp lệ đủ duration ghi vào shared notebook; kênh âm luôn có visual/caption
tương đương. Loài khác nhau phải có cặp evidence bắt buộc đủ phân biệt.
Anomaly được gây nhiễu ambiance nhưng không thay code true evidence.

Evidence guarantee: nếu player scan trong vùng evidence hợp lệ, chưa đủ kênh
để nhận diện sau `cfg.ghost.evidenceGuaranteeSec` simulation time, phát dấu còn
thiếu ở socket đi được. Timer tính khi có cơ hội quan sát chứ không sau loading;
không spawn vật phẩm/mục tiêu mới hay làm lộ vị trí ghost ngoài vùng.

## Archetypes P1

| Loài | Hành vi ưu tiên | Evidence hình / nhịp / residue | Recipe |
| --- | --- | --- | --- |
| Kẻ Hứng Mưa | Điều tra noise trên tuyến sàn ẩm trong attention radius; mọi tuyến vẫn là walkable floor, không bơi | Cung rỗng / nhịp cuộn / giọt hướng vào trong | `rolling`, center theo catalog. |
| Khách Trễ Đèn | Điều tra phòng vừa tối trong light memory; không được tự biết actor ngoài senses | Bóng trễ / nhịp giữ / sợi lạnh | `held`, center theo catalog. |

Cả hai dùng cùng state machine/telegraph/baseline equipment. Khác stimulus không
cho phép skip LOS hoặc gây hit tức thời. Người chơi không bắt buộc bật/tắt đèn
nhanh, tạo flash hoặc tắt reduced effects để dẫn ghost; noise/cargo vẫn là lure.
Cadence preview dạng âm + pattern/caption, không cần nghe cao độ hoặc bấm theo nhịp.

## Công bằng và edge cases

- Attack bắt buộc có windup và cooldown; target chạy khỏi range/LOS thì miss,
  không homing hit từ windup cũ. Một pulse không được biến thành attack lặp.
- Wrong recipe không cho AI bỏ qua telegraph. Contested có thể pulse/ngắt
  emitter; attack cần thoát Contested qua telegraph, không cùng tick gây hai hit.
- Hết target: last known position rồi Roam, không đứng canh extraction vĩnh viễn.
- Không còn Active nhưng còn khả năng self-revive: AI không đánh Downed;
  anomaly/timer tiếp tục, người dậy có grace; không tự thành Success.
- Lỗi nav không được đẩy ghost vào anchor để tặng capture. Không tới được
  primary zone là validation bug; timeout/log/recovery chỉ đưa tới nav node
  hợp lệ gần nhất chưa vi phạm tầm nhìn an toàn.

## Acceptance criteria

- **GA-01 (P0):** tường chắn vision/attack; noise đi theo topology, ghost không
  chase tọa độ chưa được cảm nhận. Spectator không tạo stimulus.
- **GA-02 (P0):** telegraph đủ duration, rời range/LOS làm miss; một attack event
  chỉ trừ HP một lần ở nhiều FPS.
- **GA-03 (P0):** mỗi archetype thể hiện stimulus riêng và cung cấp đủ evidence
  trong guarantee window khi người chơi thực hiện scan hợp lệ.
- **GA-04 (P0):** target mất đường đi/hết memory quay về behavior hợp lệ; không
  teleport sát người hoặc khóa route extraction duy nhất.
- **GA-05 (P1):** mọi client nhận cùng ghost state/target outcome từ server;
  reconnect không làm respawn ghost đã seal hoặc phát evidence thưởng lại.
