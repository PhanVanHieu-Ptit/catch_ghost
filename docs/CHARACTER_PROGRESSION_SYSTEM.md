# Character & Progression System

Ngày triển khai: **09/12/2026**. Runtime tại `/#characters` (hoặc Nhân vật),
đồng thời có hồ sơ trước Deploy, kỹ năng trong trận và tiến trình trong debrief
của `/#missions`. Đây là module nối Mission Operations graph, chưa nối motor,
map/physics 3D, inventory workbench hoặc tài khoản PostgreSQL. Không đánh dấu
P0/P1 hoặc balance playtest hoàn tất.

## Bốn vai trò ban đầu

Cả bốn mở sẵn ở level 1, không cần mua, không bắt buộc đội hình. Mọi vai trò
đều dùng toàn bộ kit và làm mọi objective; đội trùng vai trò hợp lệ. Base stats
trong catalog: battery capacity 100, travel/research/deposit multiplier 1.
Trong runtime hiện tại, base multipliers được giữ bằng 1; lợi thế nghề tính qua
passive, không tăng HP, stamina, capacity hoặc base speed của motor 3D.

| Vai trò          | Passive                           | Active                                                                                                        | Thiết bị gợi ý              |
| ---------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------- | --------------------------- |
| Trinh sát        | Giảm travel channel 5%            | Vệt đường về, 8 s / cooldown 45 s; BFS chỉ qua nút chính người đó đã đến, không reveal node/evidence/ghost ẩn | Máy quét, đèn               |
| Kỹ thuật viên    | Giảm emitter drain 10%            | Pin dự phòng: hồi 20 pin bản thân, clamp capacity; cooldown 60 s, không tạo item                              | Pin, máy phát âm            |
| Nhà nghiên cứu   | Giảm survey tại research node 10% | Tập trung hồ sơ: thêm reduction 10% trong 6 s, cooldown 55 s; chỉ ở research node chưa hoàn tất               | Máy quét, hộp lưu ảnh       |
| Người vận chuyển | Giảm deposit channel 10%          | Giữ chắc tay: thêm deposit reduction 10% trong 6 s, cooldown 50 s; yêu cầu carried cargo                      | Túi vận chuyển, hộp lưu ảnh |

Các số trên là baseline đề xuất, đọc từ JSON; chưa có playtest chứng minh cân
bằng. Preference chỉ là gợi ý bằng ID thật từ inventory catalog, không tự cấp
item hoặc khóa thiết bị của người khác. Active không tự giải mini-game/recipe,
không tăng tolerance, reward, integrity, cargo value, capacity hay bất tử.

Passive và skill cùng trục cộng tuyến tính rồi clamp `powerCap` (baseline 0.20).
Cooldown reduction cũng có cap. Active focus/steady cộng vào cùng cap của
research/deposit, chỉ áp khi bắt đầu channel trong active window, duration của
channel được chốt khi bắt đầu. Lệnh cast vô ích không tiêu cooldown. Cast khi
đang channel/capture, hết Active, Extraction hoặc cooldown chưa xong bị từ chối.
Double send cùng sequence trả receipt cũ. Down/disconnect hủy window/trail,
không hoàn cooldown; reconnect giữ timer theo simulation time. Không cộng bonus
của đồng đội cùng nghề lên bản thân. Đổi hồ sơ trước Deploy xóa ready của đội.

## Tiến trình, cây kỹ năng và unlock

- Level bắt đầu 1; `levelXp` là tổng XP tới từng level, đầu tiên 0. Level được
  derive, không nhận con số level từ client. Hết curve vẫn lưu tổng XP nhưng
  không sinh điểm vượt level cap.
- XP chỉ từ settlement thực: Extracted + Success nhận `successXp` cộng optional
  đã Committed có cap, Extracted + Withdrawn nhận `withdrawalXp`; clamp bằng
  `maxXpPerMission`. Không nhân theo rarity/difficulty hoặc nghề. Training,
  SystemAbort, Lost/Abandoned/LeftBehind không XP/mastery.
- Research dùng reward đã được mission authority tính, không tiêu khi upgrade.
  Rank derive từ các threshold tăng dần `researchRanks` (khác công thức proposal
  rank tuyến tính cũ). First-discovery paid IDs lưu cùng save solo; reload không
  trả lại code cũ. Failure vẫn nhận research có cap từ mission rules.
- Mastery XP riêng cho vai trò đã khóa khi Deploy, bằng floor(XP × masteryRatio).
  Mastery bắt đầu 0, threshold riêng `masteryXp`, không reset khi đổi nghề/respec.
- Mỗi lần lên level nhận `pointsPerLevel` điểm chung toàn tài khoản solo/phiên.
  Mỗi vai trò có hai nhánh: Practice → Specialist; Recovery → Working Window.
  Tier sau cần level 3, rank 1, mastery 1 và parent rank ≥1 ở baseline. Mỗi node
  có từng rank effect/cost trong config; không nhân lũy thừa. Điểm chung có hạn
  để chọn chuyên môn, không tự max cả bốn nghề.
- Upgrade kiểm role đang chọn, max, điều kiện, prerequisite, điểm và tín dụng
  trước commit. Không partial debit; không số dư âm. UI hiện giá, effect hiện
  tại/mức sau, điều kiện và cap trước thao tác.
- Respec chỉ trước Deploy, cho vai trò đang chọn. Hoàn toàn bộ điểm đã dùng của
  vai trò, refund = floor(tổng chi phí từng rank × refundRatio), trừ phí cố định
  `respec.credits`; có preview và xác nhận. Refund có thể trả phí, không gây nợ.
  Không reset XP/research/mastery/achievement/nghề khác, không respec rỗng hoặc
  hoàn tiền lặp. Baseline refund 100%, phí 20 tín dụng.
- Achievement dựa vào số lần extraction/success, số code khám phá mới đã paid,
  và số vai trò khác nhau đã Success. Không cấp tiền/XP từ nút Claim; không loop
  thưởng achievement. Unlock được derive từ level/rank/mastery/achievement.
- Mỗi nghề có uniform mở sẵn, field trim và night insignia có gate. Chọn cosmetic
  đổi màu phù hiệu trên Character Selection, không collider/stat/detection. Đây
  là preview giao diện; chưa có model/trang phục 3D.

Không real-money currency, pay-to-win, gacha, loot box trả phí, daily streak hoặc
paid random reward. Skill chơi và kit baseline luôn đủ cho primary.

## Ownership, save và network

`shared/characters.ts` chứa contracts; `content/characters.*` chứa JSON và Zod
preflight; game-core `CharacterProgression`/`CharacterAuthority` xử lý transactions
thuần, không DOM/React/network. `MissionSystem` nhận authority tùy chọn, giữ
cooldown/visited nodes theo fixed timestep, snapshot chỉ cấp dữ liệu presentation.
`MemoryMissionSettlement` là reward receipt ledger hiện có; callback paid IDs
đọc archive solo để giữ first-discovery policy sau reload.

Client solo dùng `LocalCharacterProgression` + Zustand theo revision, không ghi
save mỗi frame. Save `da-hanh.characters.v1` có schema/config version và paid
mission/discovery IDs. Validate shape rồi semantic validate atomic: rank, points,
prerequisite, cosmetics, version. Save lỗi giữ nguyên raw, chặn solo tới khi nhập
save hợp lệ hoặc xác nhận reset. Có export JSON, import, reset, thông báo lỗi
storage; local save có thể chỉnh tay và không phải cơ chế anti-cheat.

Mission command chứa character **intent**, không chứa balances/XP/rewards/actor
ID. Schema strict từ chối trường lạ, server lấy actor từ socket. Revision/sequence
của mission chống stale/retry. Room server tạo profiles riêng, không import save
solo và không nhận grant command. Sau Deploy chỉ còn ability, không đổi role,
upgrade/respec/cosmetic. Settlement stage các profile trước khi commit, mission
ID dedup cho từng người; retry không grant XP/credits/mastery lại. Room reconnect
giữ cùng session, profile và cooldown.

**Giới hạn:** online chỉ lưu trong phiên phòng và mất khi phòng/process kết
thúc; chưa authentication, account IDs, persistence/transactions PostgreSQL,
Redis hay migration giữa config versions. Solo save không lưu một trận đang
chạy; reload rời trận, chỉ tiến trình đã settle được lưu. Không tự gắn profile
local lên online hoặc tuyên bố bảo đảm DB atomicity. Hồ sơ solo và reward ledger
trong bộ nhớ cùng process không phải durable economy service.

## Configuration và kiểm tra

Nguồn duy nhất: `packages/content/src/characters.default.json`.
Các curve, rank threshold, point allocation, XP rewards, respec costs/refund,
base stats, passive/active parameters, per-rank effects/costs, gates, cosmetic
colors và chuỗi VI/EN đều ở đó. Zod kiểm duplicate/missing refs, equipment IDs,
curve tăng dần, prerequisite cycle, unreachable gates, translations, cap ≤20%,
không permanent uptime, baseline roles/cosmetics luôn mở. Hard ceiling 20% là
invariant an toàn balance, không phải tham số tăng trưởng đặt trong component.

```sh
pnpm content:characters:sync
pnpm content:characters:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright test tests/e2e/character-system.spec.ts tests/e2e/mission-system.spec.ts tests/e2e/design-system.spec.ts
```

Sync tạo `docs/design/config/characters.default.json`, JSON schema và
`cfg.charactersRuntime` trong aggregate balance/content manifest; `pnpm check`
kiểm drift. Test simulation không thay playtest balance, screen reader, tablet/
mobile thật, WAN hoặc mission world 3D.

Acceptance chi tiết tại [ma trận](design/acceptance-matrix.md), nhóm CHP-01…08.

## Kết quả kiểm tra triển khai — 09/12/2026

- `pnpm check` đã qua: format, lint/boundaries, tất cả content drift checks,
  typecheck, 342 test Vitest và production build. Test HTTP/WebSocket cần quyền
  mở loopback ngoài sandbox mặc định; đã chạy thực với quyền đó.
- 19 ca Playwright trong `character-system.spec.ts`, `mission-system.spec.ts`
  và `design-system.spec.ts` đã qua với `--workers=2`. Có một lần ca co-op cũ
  timeout khi chạy chung 5 workers; chạy riêng và chạy cả nhóm với 2 workers
  đã qua. Chưa xác định chắc chắn nguyên nhân timeout.
- Đã xem ảnh Character Selection, Skill Tree và Progression ở viewport 390 px;
  kiểm keyboard tabs/dialog, lưu/reload, earned XP → upgrade → respec và tách
  local/online. Đây là Chromium/touch emulation, chưa QA thiết bị thật.
- Build còn cảnh báo annotation của Zod và chunk trên 500 kB; không phải lỗi
  build. Chưa đo performance hoặc playtest balance. Paths của manifest và các
  liên kết tài liệu thay đổi đã được kiểm tra tồn tại.
