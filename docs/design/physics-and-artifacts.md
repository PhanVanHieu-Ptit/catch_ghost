# Vật lý, Living Artifacts và vận chuyển

**Ưu tiên:** P0 vật lý/carry/recovery/ba loại cổ vật; P1 hai người mang; P2 vật đa pha.
Phụ thuộc: [map](procedural-map-generation.md), [inventory](inventory-and-equipment.md),
[extraction](extraction-system.md). Tuning: `cfg.physics`, `cfg.player`, `content.artifacts`.

## Physical contract

Đơn vị thế giới là mét. Rapier chạy fixed step theo profile, có bounded catch-up;
render nội suy riêng. Server quyết định final transform/custody trong co-op;
không dùng client ragdoll transform làm input damage hoặc định giá.

Character controller không bị item nhỏ bắn văng. Collider của đồng đội không
block nhau; người vẫn va với kiến trúc và cargo. Cửa có giới hạn lực, không
gây damage bằng kẹp collider. Cargo chỉ gây integrity loss khi impact đủ ngưỡng,
không damage người chơi hoặc ghost. Không tích lũy vô hạn lực khi object mắc tường.

Carry dùng target spring trước người với stiffness, damping, max force từ config.
Không đặt transform xuyên collider mỗi frame. Hạ vật cần vị trí clear, nếu bị
chặn thì hạ tại last valid pose, không đẩy sâu qua tường. Throw chỉ là hạ có
vận tốc thấp bị clamp; không có weaponization.

## Custody state machine

`World ↔ CarriedSolo ↔ CarriedPair → World | CargoEscrow → Extracted`.
`RecoveryPending → World` dùng cho instance ngoài bounds/invalid pose.

- Pickup kiểm tra reach/LOS, tay và hard load cap, rồi atomic reserve item.
- Vật đang CarriedSolo có thể mời người thứ hai; cả hai chấp thuận, trong
  khoảng ghép, cùng Active và mỗi người có carry slot rỗng.
- Pair share là `cfg.physics.pairCarrierShare` mỗi người. Các phần chia phải
  cộng đúng toàn bộ cargo mass; không cho cấu hình tạo mass miễn phí.
- Khoảng cách vượt giới hạn, một người down/disconnect/buông: thử chuyển solo
  cho người còn lại nếu load/tay hợp lệ và họ đã chọn auto-takeover; nếu không
  hạ World tại last valid pose. Không teleport theo người rời đi.
- Không thể deposit một phần vật pair; người tương tác gần thùng yêu cầu
  đồng mang xác nhận, hai custody owners cùng release trong một transaction.

## Tải và tốc độ

`load = sum(tool mass + consumable mass × quantity + packed anchor/capsule
mass + carried cargo share)`; vật đã đặt xuống/escrow không tính vào load.
Capsule sealed có mass nền của capsule, không cộng thêm ghost mass.

Đặt `x = clamp((load − softLoad) / (hardLoad − softLoad), 0, 1)`;
`penalty = x × (1 − minLoadSpeedMultiplier)`.
`walkSpeed = baseWalk × (1 − penalty × (1 − boundedPenaltyReduction))`.
Reduction bao gồm profession/upgrade theo cap ở balance spec. Crouch dùng cùng
multiplier. Trên hard cap reject pickup/equipment transfer; không xóa item.
Không sprint với vật hai tay hoặc load trên soft cap, dù có upgrade.

## Integrity và giá trị

Với impact mới vượt threshold: `loss = (normalImpactSpeed − threshold) ×
impactIntegrityLossPerMps`; clamp integrity trong khoảng hợp lệ của instance.
Tính mỗi contact-impact, không damage lại từ contact đứng yên từng tick.
Duplicate contact event ID không trừ hai lần.

`value = floor(baseValue × max(integrity / maxIntegrity, artifactValueFloorRatio))`.
Không repair trong trận, không bán một vật nhiều lần. Khi integrity đã thấp
nhất, vật vẫn carry/deposit được và vẫn có sàn giá trị; không phá primary chỉ
vì simulation jitter. Damage từ hành vi và collision dùng cùng ledger.

## Catalog P0

| Cổ vật | Hành vi | Counterplay / tính công bằng |
| --- | --- | --- |
| Chuông Lệch | Sprint khi đang mang làm chuông rung, phát noise và anomaly pulse có cooldown | Walk/crouch; ring có caption. Không pulse lặp bằng pickup/drop spam. |
| Hộp Thư Ngược | Khi carry và còn cooldown hợp lệ, lực nhẹ kéo về cửa phòng vừa rời | Đi chậm, neo góc mang; clamp lực thấp hơn carry max, không kéo qua tường. |
| Khung Mưa | Mesh khung tạm khuất trong khoảng hành vi, chỉ còn vệt phản chiếu | Silhouette/outline và collider vẫn rõ; accessibility có pattern thay hiệu ứng; không trở thành vật vô hình gây kẹt. |

## Catalog P1

| Cổ vật | Hành vi / counterplay | Ràng buộc |
| --- | --- | --- |
| Bản Đồ Thở | Thở dài khi người mang đứng yên; đi bộ hoặc đặt xuống để tránh tiếng gọi | Noise có cooldown, không bắt phải liên tục vận động để sống; pause solo không pulse. |
| Gương Ngoài Khung | Vọng lại noise ghost gần đó, tạo thêm stimulus; giữ xa vùng manifest để giảm kích hoạt | Echo không sinh true evidence; không echo lại event có source là artifact echo, tránh vòng phản hồi vô hạn. |
| Cuộn Chỉ Ngược | Vẽ vệt đường sai tạm thời khi mang, khiến định hướng khó hơn | Vệt khác pattern ping thật; notebook/map đã ghi không bị sửa, caption cảnh báo nguồn từ cổ vật; không đổi nav/collider. |

Thông số mỗi loại nằm trong catalog; timer theo instance, tiếp tục khi thả
để không reset cooldown. Brace Cargo ngăn hiệu ứng kéo/rung trong thời gian
skill; không reset cooldown hoặc xóa pulse đã phát.

## Recovery và edge cases

- Ngoài bounds, lọt floor hoặc pose không thể tiếp cận được hệ thống xác nhận:
  suspend lực, giữ instance ID/custody lock, sau delay trả về last valid floor
  socket trong cùng component, cộng anomaly một lần. Không tăng integrity.
- Không recovery chỉ vì vật nặng, khó đi hoặc bị người khác nhìn; kiểm tra
  path/penetration thật. Không cho chọn vị trí recovery tùy ý.
- Cargo đã escrow không còn dynamic collider gameplay, không bị AI/physics
  làm văng. Rút lại tạo cùng instance ở pose clear và giảm escrow ngay.
- Hai người drop/pickup cùng tick: resolve custody trước physics bước kế tiếp,
  không spawn hai rigid bodies. World state là một nguồn sở hữu.
- Ghost/corridor event không được đẩy cargo qua map; nếu bất hợp lệ xảy ra,
  recovery giữ giá trị cũ và event bị rollback.

## Acceptance criteria

- **PA-01 (P0):** baseline kit cộng vật nặng nhất vẫn không vượt hard cap;
  mọi primary cargo đi được từ socket đến extraction qua route đã validate.
- **PA-02 (P0):** cùng impact log cho cùng integrity/value ở nhiều FPS; contact
  đứng yên không làm cạn integrity; không có sát thương lên teammate từ cargo.
- **PA-03 (P0):** vật ngoài bounds quay lại đúng ID/integrity, chưa escrow,
  không gần extraction hơn điểm hợp lệ đã ghi bằng một đường tắt xuyên khóa.
- **PA-04 (P1):** pair carry mất một người không nhân item, không giữ force
  vô hạn; người còn lại chỉ takeover nếu load hợp lệ.
- **PA-05 (P0):** cả ba Living Artifacts có cue/counterplay quan sát được,
  cooldown không reset bằng đổi owner và không chặn solo completion.


## Bổ sung hiện trạng M0 — 01/12/2026

[Sandbox engine M0](../ENGINE_FOUNDATION.md) dùng Rapier capsule KCC, kiến trúc/
vật dụng fixed, cửa trượt kinematic với công tắc hai phía và kiểm tra aperture
trước khi đóng xuống. Chưa có dynamic cargo, custody/carry/integrity/recovery;
pickup chỉ gỡ collider của mẫu kiểm định một lần.

## Physics objects sandbox — 02/12/2026

[Contract triển khai](../INTERACTION_SYSTEM.md) bổ sung dynamic cargo có mass,
custody, spring/cap/sweep/CCD, place/rotate, impact durability và recovery về
socket gốc. Motor nhận load thực và drain khi mang đi bộ. Pair domain chia
50/50, chờ đủ người mới nâng và hạ khi mất owner; chưa có co-op qua mạng.
Baseline: `config/interaction-objects.default.json` + schema; runtime Zod ở
content package. Impact dùng max relative normal speed/vật/tick và cooldown,
chưa là event ledger/value mission đề xuất phía trên. Không nghiệm thu PA-05
Living Artifacts, escrow, nav recovery hoặc network PA-04 từ sandbox này.

## Living Artifact runtime — 04/12/2026

[Artifact System](../ARTIFACT_SYSTEM.md) hiện có 30 mẫu/6 rarity và cả 9 loại
behavior trong catalog runtime mới. Sáu tên đề xuất cũ được giữ làm ID nhưng
mô tả/hành vi runtime theo catalog mới, chưa dùng recipe behavior trong
`content.catalog.json` cũ. Mass hiệu dụng cập nhật cả load của motor và Rapier;
lease hết/suppress/dispose trả baseline. Self-move/teleport chỉ world, kiểm tra
sweep/support/bounds và không vào extraction. Primitive/collider dùng cấu hình
size riêng. Stimulus attraction chờ AI thật; không nghiệm thu ghost integration
hay full mission PA-05 từ lab. Baseline: `config/artifacts.default.json` cùng
schema sinh từ runtime Zod; acceptance AS bên matrix.
