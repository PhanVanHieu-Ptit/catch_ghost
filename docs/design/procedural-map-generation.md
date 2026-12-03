# Procedural Map Generation

**Ưu tiên:** P0 modular graph và seed validation cho Ga tàu số 0; P1 nhiều kit,
nhánh swap; P2 biome/multi-floor mở rộng. Tuning: `cfg.map`, quota/party snapshot.
Phụ thuộc: [artifacts](physics-and-artifacts.md), [evidence](ghost-ai.md).

**Hiện trạng 03/12/2026:** yêu cầu mới chọn Ga tàu số 0 làm bản đồ đầu tiên,
thay Bến Sương trong proposal. [Runtime kỹ thuật](../MAP_SYSTEM.md) đã có kit
modular một tầng, 9 khu vực/18 template, seeded streams, placement, nav/geometry/
spawn validator, retry/fallback và viewer. Baseline kỹ thuật:
`config/map-generation.default.json`; kit schema: `config/map-kit.schema.json`.
Các ràng buộc mission quota/evidence, dynamic topology và multiplayer bên dưới
vẫn là mục tiêu, chưa được thực thi hoặc nghiệm thu bởi blockout này.

## Input/output contract

Input: seed, generation algorithm version, content/balance version, location
kit, difficulty và roster snapshot. Output: room graph, module transforms,
door/corridor connections, nav graph, spawn/exit/supply/calibration sockets,
ghost home, evidence/cargo instances và validation report/hash.

Cùng toàn bộ input tạo cùng layout/catalog choices. RNG streams riêng cho
layout, loot, ghost, ambient, director để đổi SFX không đổi map. Physics runtime
không được xem là deterministic replay bit-identical.

## Pipeline

1. Chọn module kit có bounds/collider/nav metadata và portal tương thích.
2. Dựng critical path từ spawn tới investigation zone và extraction; thêm ít
   nhất loop count cấu hình, rồi optional branches trong room budget.
3. Đặt các phòng, kiểm collision/portal alignment và nav connectivity.
4. Đặt supply gần spawn nhưng không miễn nguy hiểm; đặt calibration và ghost
   home ngoài spawn-safe radius, không trong extraction cargo tray.
5. Chọn ghost từ allowed IDs; đặt đủ evidence type tại sockets reachable.
   Evidence distance là shortest-path từ điểm vào investigation zone.
6. Spawn ít nhất artifactCountMin, rồi bổ sung tới khi worst-case loot budget
   đạt `quota × artifactBudgetSafetyMultiplier`, không quá artifactCountMax.
7. Đặt lore/props không chặn nav/carry. Validate toàn bộ constraints bên dưới.
8. Nếu fail, bỏ candidate trước timer/consumable commit và dùng deterministic
   next attempt. Quá generationMaxAttempts chuyển fallback cùng profile.

## Constraints bắt buộc

- Spawn, extraction, supply, anchor surface và primary sockets nối nhau trong
  reachable graph. Không cần jump, pair carry, nghề, paid consumable hoặc tool
  chưa có trong baseline để tới primary.
- Corridor/door clearance theo config, cộng author bounds của cargo lớn nhất;
  cargo kiểm bằng swept bounds trên route, không chỉ một nav point của người.
- Critical path không là nhánh event có thể bị đóng. Cửa có nút mở reachable
  từ cả hai phía; không chìa khóa ở sau chính cửa khóa.
- Loot budget dùng **floor value ở integrity tệ nhất**, không base value. Không
  tính optional locked room hoặc artifact chưa có carry route hợp lệ vào budget.
- Đủ evidence khác type để xác định duy nhất loài được chọn; placement không
  bị ambient event xóa. Evidence có guarantee socket trong accessible zone.
- Ghost spawn và capture zone có route; không spawn trong mặt người hoặc safe
  radius. Không overlap supply/cargo/actor socket hay hidden inside mesh.
- Critical payload của fixed fallback phải đáp ứng roster quota riêng, không
  tái sử dụng fallback solo nghèo loot cho đội đủ người.

P0 có một location kit và nhiều variant layout bounded; geometry author theo
module, không runtime mesh synthesis. Số phòng là scope tunable nhưng đổi cao
hơn kit hỗ trợ phải fail validation, không tự chồng phòng để đủ count.

## Dynamic topology

P0 Echo Door chỉ đụng nhánh phụ; P1 Folded Corridor dùng variant graph đã
prevalidate. Mutation atomic: reserve region → telegraph → kiểm occupied →
commit topologyVersion hoặc cancel. Không di chuyển node đang giữ primary,
cargo, player hoặc anchor. Snapshot delta cũ bị loại theo topologyVersion.

## Edge cases

- Không đủ cargo socket/loot budget trước cap: retry, rồi fallback; không giảm quota.
- Module pack thiếu hoặc hash sai: chặn Deploy, SystemAbort nếu phiên đã commit
  consumables; không dùng model vô hình/collider placeholder trong trận thật.
- Fallback không hợp lệ với profile: SystemAbort, hiển thị seed/report để tái hiện.
- Actor/cargo kẹt sau môi trường động: rollback mutation, dùng recovery cùng ID
  nếu cần; đây vẫn là lỗi QA cần ghi, không coi recovery là map validation pass.
- P1 client load chậm: server giữ Deploying, timer chưa chạy. Không hiện người
  đó ở world để AI đánh trước khi ready.

## Acceptance criteria

- **PM-01 (P0):** seed/config/content giống nhau tạo cùng graph và placement hash;
  đổi ambient RNG không đổi graph/primary placement.
- **PM-02 (P0):** validation chạy trên seed suite mô tả trong acceptance matrix,
  kiểm toàn bộ primary/cargo routes và worst-case value cho mọi roster profile.
- **PM-03 (P0):** ép candidate fail tới cap dùng fallback hợp lệ; ép fallback
  fail tạo SystemAbort trước gameplay, không tiêu vật/tiền.
- **PM-04 (P1):** topology event không đổi critical reachability; stale topology
  interaction bị reject, không đặt actor/cargo vào mesh sau swap.
