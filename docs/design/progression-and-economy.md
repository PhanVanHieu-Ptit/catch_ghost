# Progression và Economy System

**Runtime 10/12/2026 — Economy & Persistence:** [Contract triển khai](../ECONOMY_PERSISTENCE_SYSTEM.md)
có bốn resource balances, Artifact Collections, Shop/Crafting/Upgrade/Collection UI,
ledger idempotent, IndexedDB solo với migration/backup/recovery và PostgreSQL
server-side tùy chọn qua DATABASE_URL. Guest capability do server cấp; settlement
roster atomic, journal/retry và row locking. Tuning `economy.default.json` thay
proposal economy trong phạm vi kho tiếp vận. Ngân sách Character/Base và loadout
cũ vẫn độc lập; chưa persistent XP/skills online hoặc hoàn tất M3. Các ghi chú
runtime cũ bên dưới mô tả hiện trạng tại ngày viết và được cập nhật bởi mục này.

**Runtime 09/12/2026:** [Character & Progression System](../CHARACTER_PROGRESSION_SYSTEM.md)
đã nối Mission Operations: Trinh sát, Kỹ thuật viên, Nhà nghiên cứu, Người vận
chuyển; XP/level, research rank, mastery, achievement, unlock, skill upgrade và
respec, UI VI/EN, save solo có version và server-owned room-session profiles.
Tuning `cfg.charactersRuntime` / `config/characters.*` là nguồn runtime. Nghề,
skill và công thức progression của proposal cũ bên dưới được lưu làm lịch sử,
không ghi đè runtime này. Chưa account/DB hoặc nối mission 3D; chưa playtest balance.


**Runtime 08/12/2026:** [Mission & Extraction System](../MISSION_SYSTEM.md) có
board nhiệm vụ chơi được, tám loại contract + training, lifecycle theo yêu cầu
mới, required/optional/hidden/timed/cooperative objectives, capture-to-cargo,
partial extraction/rescue/reconnect và settlement idempotent trong bộ nhớ.
Tuning `cfg.missionsRuntime` / `config/missions.*` được snapshot riêng. Chưa
nối mission 3D, physics/inventory labs, tài khoản hoặc PostgreSQL. Phần proposal
v0.1 bên dưới vẫn được giữ; khác biệt runtime theo tài liệu mới.


**Ưu tiên:** P0 local debrief/upgrade có version; P1 persistent authoritative,
research/rank đầy đủ; P2 sidegrades/cosmetics. Tuning: `cfg.economy`, `cfg.missions`,
`content.upgrades`. Phụ thuộc: [extraction](extraction-system.md), [care](base-building-and-ghost-care.md).

## Tài nguyên và ownership

- **Credits:** số nguyên không âm, mua upgrade và consumable tùy chọn. Không
  trade/transfer/cash-out, không là phần thưởng cho baseline item miễn phí.
- **Research:** tổng tri thức bền vững; rank là `floor(totalResearch / researchPerRank)`.
  Research dùng làm ngưỡng unlock, **không tiêu hao** khi mua module.
- **Evidence archive:** biết code và tập code đã được trả research là hai tập
  riêng, để failure cap không xóa phần thưởng first discovery chưa được trả.
- **Species links:** hồ sơ/liên kết loài từ captured seal đã extracted; không
  inventory item để bán. Capture lần sau vẫn có research mission hợp lệ nhưng
  không tăng số bản sao cùng loài trong collection.

Các tài nguyên là cá nhân; manifest của đội chung. Mỗi người Extracted nhận
cùng reward basis từ manifest, không chia theo người chạm cargo cuối hoặc số
giây channel. Đội đông có quota cao hơn, không giảm quota khi người rời trận.
Đây là grant hợp đồng per player, không duplicate world item. Không có referral,
daily streak, debt, interest hoặc real-money currency trong v0.1.

## Reward formulas

Đặt `L = sum(integrity-adjusted value của artifact trong committed manifest)`;
`B = contractBonus` nếu Success, nếu không là zero;
`O = optionalBonus × min(satisfiedOptionalCount, maxOptionalBonuses)` chỉ Success.

`creditsForExtracted = floor((L + B + O) × difficulty.rewardMultiplier /
creditRoundingUnit) × creditRoundingUnit`.
Round một lần ở cuối, không round từng người/tick. Credit rounding unit cần
là số nguyên dương. Guided cùng reward multiplier chuẩn, không phạt người
dùng accessibility. Tutorial không grant dù có manifest training.

Research của Extracted gồm `captureResearch × targetSealsDelivered` cộng evidence
first-discovery hợp lệ. Không nhân difficulty, không research từ loose capsule
bỏ ngoài cargo. Species link yêu cầu cùng targetSealDelivered, không phụ thuộc
đội đủ artifact quota; Withdrawn vẫn nhận link nếu đã đưa seal về thật.

Evidence research:

1. Xét code thật người đó đủ eligibility tại thời điểm event; archive biết code
   được cập nhật nhưng code đã paid không trả lại qua reconnect/repeat mission.
2. Sắp code chưa paid theo `(speciesId, evidenceType, evidenceCode)` để kết quả
   ổn định; giới hạn mỗi loài/trận bằng rewardedEvidenceTypesPerSpeciesMax.
3. Mỗi code trả evidenceResearch. Lost/Abandoned/LeftBehind thêm total cap
   failureConfirmedEvidenceResearchCap; chỉ trả trọn đơn vị code nằm trong cap.
   Không đánh paid cho code chưa được cấp đủ đơn vị, nên không mất tri thức/reward.
4. Withdrawn cần ít nhất minimumResearchEvidenceForWithdrawal code xác nhận
   trong notebook của mission để trả evidence research; không chặn capture research
   từ seal thật. Success dùng cùng first-discovery policy.

SystemAbort không reward kể cả evidence/capture; archive bền vững từ mission
đó cũng không commit. Failure thường giữ confirmed archive và capped research,
không credits/capture unlock. Không thể farm một code đã paid bằng intentional wipe.

## Sinks và nâng cấp

Upgrade level mới `l` có cost `ceil(minimumUpgradeCostCredits ×
upgradeCostMultiplierPerLevel^(l−1))`; tối đa upgradeMaxLevel. Effect mỗi level
từ catalog; cộng rồi cap, không exponential stacking. P0 có Steady Harness,
P1 thêm Efficient Coil và base modules. UI preview cost, effect, cap và số dư.

Consumable tùy chọn có paidConsumableCostCredits; không bắt buộc mua, không
bán lại baseline. Purchased consumable mua vào kho với transaction; Deploy
chuyển quantity sang mission escrow sau load gate. Không tiêu lại lúc dùng;
unused paid consumables trở về kho của `originAccountId` nếu instance nằm trong
inventory của một người Extracted tại commit; không chuyển sang tài khoản người
mượn. Đồng đội có thể cứu lại vật tư chưa dùng dù chủ gốc LeftBehind. Consumables
đã dùng không hoàn; vật tư còn ở world hoặc người không Extracted bị mất. Không
mất đồ chưa Deploy trong kho, không có mua/bán/chuyển quyền sở hữu vĩnh viễn giữa người chơi.
SystemAbort hoàn toàn bộ quantity đã commit cho mission một lần.

Không phí vào cửa, không sửa chữa thiết bị bền vững, không nợ. Failure không
trừ wallet hoặc upgrade; tiền thiếu chỉ giới hạn sidegrade/pin dự phòng, vẫn
chơi được baseline. Dùng lại một loài vẫn kiếm capture research nhưng cần một
mission thật hoàn tất, không free-loop care hoặc scan.

## Persistence và settlement

P0 save local versioned, export/reset rõ ràng; không tuyên bố chống sửa local.
P1 tài khoản server, PostgreSQL là nguồn thật, local chỉ settings/cache. Không
import wallet/upgrades local vào online. Migrate save cần explicit version và
backup dữ liệu cũ; không silently reset progression khi parse lỗi.

Settlement nhận immutable manifest/outcome/config hash từ authority, không
request số credits từ client. Transaction gồm reward ledger, wallet increment,
paid evidence IDs, species links, story flags, consumable return và mission
settled record. Unique mission/player key bảo đảm retry không grant lại.
Research/rank derived trong cùng transaction, không có số dư âm hoặc paid ID
đã ghi nhưng grant bị rollback. DB unavailable: UI `Đang đồng bộ`, không nói
đã lưu; retry theo cùng key. Redis không thay durable reward ledger.

## Edge cases

- Hai purchase cùng wallet: optimistic version/row lock, không âm; request ID
  chống retry. Max level reject trước trừ tiền.
- Collection full không đổi seal value/research; archive link vẫn được ghi.
- Người Extracted disconnect sau commit vẫn được grant; người Abandoned trước
  commit không nhận reward đội. Story prerequisites kiểm riêng.
- Config mới giữa settle/retry: dùng reward rules/version snapshot của mission,
  không tính theo server config mới hoặc tỷ lệ client gửi.
- Local save corruption: bản sao cách ly và lựa chọn reset/import, không dùng
  lỗi parse để tự cấp tất cả upgrades.

## Acceptance criteria

- **PE-01 (P0):** Success/Withdrawn/Lost/tutorial/SystemAbort cho reward đúng
  bảng; integrity floor và rounding thống nhất với quota/extraction.
- **PE-02 (P0):** failure không gây phá sản; first discovery không paid lặp;
  cap không đánh dấu paid cho code chưa được trả.
- **PE-03 (P1):** gửi settle/purchase/deploy retry và xử lý race song song không
  nhân credits, item, research hoặc story grants; rollback không partial grant.
- **PE-04 (P1):** DB lỗi có pending status và phục hồi đúng một lần; Redis mất
  không làm mất wallet đã commit; client sửa local không đổi online balance.
- **PE-05 (P0/P1):** upgrade đủ tiền/level hợp lệ mới mua được; effect cộng có
  cap, không phá baseline recipe hoặc cần mua mới làm primary.
