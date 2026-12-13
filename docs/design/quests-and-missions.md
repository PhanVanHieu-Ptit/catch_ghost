# Quest và Mission System

**Runtime 13/12/2026 — Story & Game Modes:** [Contract](../STORY_GAME_MODES_SYSTEM.md)
triển khai sáu chương/12 mission, 36 hồ sơ và 18 câu thoại VI/EN; skip/replay,
archive search và save/cursor solo có version. `GameModeRegistry` snapshot bảy
mode với gameplay/reward gates riêng; sáu mode ngoài Story hỗ trợ room
`mission` Colyseus 1–4 người, gồm Custom Room thật. Gameplay dùng map node;
chưa campaign sáu map 3D hoặc Story account/co-op persistence. Không nghiệm thu
M1/M2/M3. Tuning runtime `story.default.json`, gate `content:story:check`.


**Runtime 08/12/2026:** [Mission & Extraction System](../MISSION_SYSTEM.md) có
board nhiệm vụ chơi được, tám loại contract + training, lifecycle theo yêu cầu
mới, required/optional/hidden/timed/cooperative objectives, capture-to-cargo,
partial extraction/rescue/reconnect và settlement idempotent trong bộ nhớ.
Tuning `cfg.missionsRuntime` / `config/missions.*` được snapshot riêng. Chưa
nối mission 3D, physics/inventory labs, tài khoản hoặc PostgreSQL. Phần proposal
v0.1 bên dưới vẫn được giữ; khác biệt runtime theo tài liệu mới.


**Ưu tiên:** P0 tutorial và recovery/capture; P1 story chapter/contract địa điểm kế;
P2 objective templates mới, nhánh quest/contract modifiers. Tuning: `cfg.missions`, session/party profiles,
`content.missions`, `content.storyNodes`.

## Mission definition và lifecycle

Definition gồm ID, priority, location, allowed content, difficulty allow-list,
primary predicates, optional predicates, quota sources, story node, reward
policy, seed policy và i18n keys. Catalog v0.1 chứa lựa chọn cốt lõi; hợp đồng
đầy đủ ở đây là đặc tả cho implementation, chưa có runtime loader.

Lifecycle dùng design contract. Khi Deploy chốt instance ID, seed, party quota,
baseline capsule budget và rules. Timer bắt đầu sau map/load gate. Objective
state derived từ ledger; không set completed trực tiếp từ nút UI.

## Mission templates

| Template | Priority | Primary | Reward/story |
| --- | --- | --- | --- |
| Guided Orientation | P0 | Các bước walk → scan → tune → deposit → launch với hướng dẫn | Không grants economy/research/canon; có thể lặp miễn phí. |
| Bến Sương Recovery | P0 | `escrowArtifactValue ≥ partyQuota` AND `escrowTargetSeals ≥ captureCount` AND launch hợp lệ | Theo economy, node hs13_001 khi Success và cá nhân Extracted. |
| Kênh Vắng Recovery | P1 | Cùng predicates recovery/capture, allowed pool rộng hơn | Cần hs13_002 của host, Success mở hs13_003 nếu đủ prerequisite cá nhân. |
| Investigation Contract | P2 | Evidence codes theo definition và đưa data recorder ra | Chưa thuộc luật primary MVP; cần spec/definition mở rộng trước implementation. |
| Transport Contract | P2 | Đưa artifact instance đánh dấu ra, có floor quota | Chưa thuộc MVP; phải giữ solo viability và cargo safety khi bổ sung. |

Catalog hiện có hai entry P0 và contract Kênh Vắng P1. Investigation/transport
là hướng mở rộng P2, chưa có mission data, không được chọn trong MVP. Objective
evaluator triển khai predicates của contract hiện có, không tạo content giả trong UI.

## Objectives và progress

Objective states `Pending → Satisfied → Committed` hoặc trở lại Pending trước
extraction nếu cargo bị rút. `Impossible` chỉ dùng cho objective tùy chọn hoặc
mục tiêu không thể cứu sau sự kiện có thật; UI nói rõ lý do, vẫn cho Withdrawn.
Primary P0 không bị impossible vì phá hủy artifact: giá trị có sàn, vật có recovery.

Optional P0, tối đa theo config:

- `record_all_channels`: đã xác nhận shape/cadence/residue của ghost mục tiêu.
- `no_cargo_recovery`: không artifact/capsule nào dùng automatic recovery trong
  trận. Player unstuck không tính là cargo recovery trừ khi đã recovery item.

Optional bonus chỉ cấp khi Success; không đạt optional không làm mất contract.
Optional không tự tạo thêm primary hoặc thay quota. Objective progress snapshot
gửi số hiện tại/mục tiêu/reason, tránh client tự đoán từ renderer.

## Evidence và mission sharing

Evidence xác nhận được share notebook ngay trong trận; gồm type, code, ghost
instance, actor và event ID. Scan lại không tạo code mới. Team đọc notebook
không cần đứng cùng phòng, nhưng phải là roster member còn mission eligible.
Lost spectator chỉ đọc notebook đã tồn tại, không quan sát/đánh dấu dấu mới.

Progression/rewards quyết định khi settle riêng theo người, không theo người
nhặt cuối. Người đã Abandoned không nhận các evidence event xảy ra sau rời.
Host mở mission nhờ unlock của mình, khách không cần đã mở địa điểm; canon
node của khách vẫn kiểm prerequisites cá nhân và cần replay sau nếu chưa đủ.

## Edge cases

- Thay loadout/difficulty trước Deploy xóa ready và hiển thị quota mới.
- Đội có người disconnect trước chốt roster: quay Preparation, yêu cầu ready
  lại; sau Deploy thì giữ quota và không thêm người mới.
- Bắt đầu nhiệm vụ mà dependency ID thiếu, capsule budget không đủ hoặc budget
  map không đạt: chặn Deploy, không bỏ predicate để cho chơi tiếp.
- Tutorial exit/repeat: không farming hoặc unlock thực. Có nhãn training rõ.
- Objective được satisfy rồi cargo lấy lại: Pending ngay; launch UI yêu cầu
  xác nhận lại nếu manifest/roster thay sau xác nhận cũ.
- Quit/retry tạo mission instance mới; không khởi động lại outcome đã Resolving.

## Acceptance criteria

- **QM-01 (P0):** primary phản ánh escrow ledger; rút seal/cargo làm progress
  giảm đúng; UI không tuyên bố Success trước launch.
- **QM-02 (P0):** optional fail không chặn Withdrawn/Success; tutorial không
  credits/research/unlock dù lặp hoặc sửa completion packet client.
- **QM-03 (P1):** party khác story progression chơi cùng được, không skip node;
  mỗi người nhận đúng eligibility và rewards khi kết quả khác nhau.
- **QM-04 (P0/P1):** invalid ID/quota/capsule budget fail trước timer/consumable
  commit; các config bị snapshot không đổi giữa trận.
