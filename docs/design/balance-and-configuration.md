# Game balancing và configuration contract

**Ưu tiên:** P0 dữ liệu/validation/tuning; P1 online config snapshot/telemetry;
P2 live experiments có kiểm soát. **Trạng thái:** mọi giá trị chưa playtest.

## Nguồn dữ liệu

- [balance.default.json](config/balance.default.json): giá trị toàn hệ thống,
  difficulty/party profiles, cap và defaults trải nghiệm.
- [balance.schema.json](config/balance.schema.json): cấu trúc, kiểu và ràng
  buộc từng trường; không thay thế cross-field/content validation dưới đây.
- [content.catalog.json](config/content.catalog.json): thông số riêng theo
  artifact/ghost/profession/equipment và các ID nhiệm vụ/story/module.

Đây là **design configuration**, chưa có loader, gameplay hoặc backend. JSON
được phép đổi khi tuning, không viết logic tính toán/React trong dữ liệu.
Mỗi content definition có priority; P1 chưa được đưa vào P0 pool. Kit/fallback
IDs là asset contracts chưa được sản xuất, không phải file đang tồn tại. Không
cho active mission tham chiếu definition thiếu hoặc asset chưa author.

Ký hiệu tài liệu: `cfg.<path>` là đường dẫn từ root balance; `content.<path>`
là đường dẫn root catalog. Tên biến trong công thức là shorthand của trường
cùng hệ thống đã chỉ rõ, không phải giá trị hardcode mới.

## Registry theo nhóm

| Nhóm | Vai trò | Đơn vị / ràng buộc chính |
| --- | --- | --- |
| session | Roster, deadline, ready countdown, difficulty/party | Players nguyên; thời gian giây; multiplier dương; party profile cho mọi roster cho phép. |
| player | HP, movement, load, revive, noise | HP/stamina theo điểm; m/s; kg; duration giây; hard load lớn hơn soft load. |
| interaction | Reach/holds/drop/ping/unstuck | m, m/s, giây, anomaly points; hold dương, cooldown không âm. |
| physics | Gravity, tick/carry/impact/recovery | m/s²; Hz; stiffness N/m; damping N·s/m; force N; integrity points; ratio. |
| ghost | Senses, movement, attack, evidence, scoring | m, độ, giây, damage points; weights tổng bằng một; portal transmission trong miền tỉ lệ. |
| capture | Frequency, range, lock, coherence, helpers, pulses | Frequency normalized; coherence points/s; duration giây; helper ratio có cap. |
| anomaly | Meter, actions, bands, director | Điểm, điểm/s, giây, weighted draw không phải xác suất phần trăm. |
| map | Rooms, clearance, spawn/budget/attempts | Count nguyên, m, budget multiplier; optional-room chance là tỉ lệ. |
| extraction | Zone, holds, countdown, rescue | m/giây/count/boolean; không tự gia hạn deadline. |
| inventory | Slots, stack, battery, supply, flare | Count nguyên, battery points/s, m/giây; supply không là vùng an toàn. |
| missions | Quota/capture/evidence/optionals | Credits nguyên, count; quota không dựa vào reward multiplier. |
| economy | Grants, prices, rank, caps | Credits/research nguyên; ratio/cost multiplier; trade tắt. |
| base | Modules, comfort, care, research | Count/credits/research/giây; comfort points; offline loss bằng zero. |
| network | Tick/snapshot/input/reconnect | Hz, giây, commands/s; là target để đo, không bảo đảm hiệu năng. |
| ux | Locale, toggles, targets, UI/FOV/quality | CSS px, tỉ lệ, độ, boolean; không là authority của gameplay. |

Hằng số ý nghĩa như state enum, phép cộng, giá trị zero trong clamp hay định
nghĩa boolean không phải tuning. Max party 4, no-trade, no-offline-penalty,
baseline solo viability là invariant: muốn đổi phải sửa design, không chỉ JSON.

## Validation bắt buộc trước Deploy

1. Parse JSON; không key trùng/unknown, không NaN/Infinity, version hợp lệ,
   kiểu đúng schema; IDs và i18n keys ổn định. Không dùng truthy string cho boolean.
2. Time/range/count/weights hữu hạn trong miền; stack/slot/count nguyên;
   positive rates khi hệ thống cần tiến được. Band thresholds tăng nghiêm ngặt,
   anomaly runtime giữ exact bands 25/50/75/100, terminal 100;
   source sign, telegraph, unique event types và event cost ≤ budget capacity.
3. Health/revive/stamina/speed có thứ tự hợp lệ; hardLoad > softLoad; total
   baseline + heaviest artifact ≤ hardLoad; minLoadSpeedMultiplier không về zero.
4. physics.fixedStepHzTarget = network.simulationHzTarget; snapshot không cao
   hơn simulation; bounded catch-up và input expiry không âm/zero gây giữ lệnh.
5. Các party key liên tục từ minPlayers đến maxPlayers. Chốt profile khi Deploy,
   quota ceil từ base; ghost cooldown nhân party.attackCooldownMultiplier.
6. Frequency min < max, center/tolerance trong miền; cadence enum hợp lệ;
   evidence type count đủ, mọi cặp loài có signature đủ phân biệt bằng các kênh
   được spawn. Không tăng minimumEvidenceTypes vượt kênh sẵn có.
7. Required capture không vượt số ghost spawn và tổng capsule baseline. Active
   limit v0.1 giữ một; tăng số loài active là thay đổi thiết kế P2.
8. Inventory slot types chứa được baseline kit, quantity/weight hợp lệ; scanner
   baseline không drain, supply có recharge dương và không safe bubble.
9. Map min ≤ max, room budget chứa critical path + loop, sockets đủ placement;
   computed worst-case loot budget đạt mọi party quota trong cap artifact count.
   Đây chỉ là preflight toán; vẫn cần layout/physics validation ở runtime sau này.
10. Credits/research không âm, rounding unit dương nguyên, upgrade costs dương,
    power cap hợp lệ; reward paid-code tracking/idempotency là luật, không bỏ bằng config.
11. Comfort min ≤ initial ≤ max; care/session costs không làm vượt miền; offline
    decay/care cost/release reward giữ zero trong v0.1. Module duration instant,
    không âm; muốn có timers phải sửa design tránh timegate.
12. Active mission/content/story refs có đích, không cycle prerequisite; P0
    pool không kéo P1 profession/geometry/event chưa author vào runtime.

Schema kiểm tra local field shape/bounds. Các phép tính, reference và khả năng
di chuyển thật là validator nội dung/world riêng, không tự nhận schema JSON
có thể chứng minh map giải được.

## Công thức chuẩn và thứ tự modifiers

- Artifact value: công thức integrity floor trong [physics](physics-and-artifacts.md).
- Party quota: `ceil(baseQuota × frozenParty.quotaMultiplier)`.
- Ghost attack cooldown: `baseAttackCooldown × frozenParty.attackCooldownMultiplier`;
  damage nhân difficulty.damageMultiplier, không làm tròn HP trước cuối event.
- Profession giảm penalty/drain/duration: chuyển multiplier thành reduction;
  cộng reduction upgrade tương thích, clamp tổng ở upgradePowerCapRatio; rồi
  áp một lần. Chỉ effect cùng stat stack, không ghép scan passive vào load.
- Capture: helper factor có cap; party multiplier áp một lần vào gain rate,
  không vào lock duration, tolerance hoặc evidence requirement.
- Anomaly: positive gain nhân difficulty; relief giữ nguyên; clamp sau tổng.
- Rewards: artifact floors trước sum; difficulty nhân credits sau sum grants,
  round theo unit; research không nhân difficulty. Theo [economy](progression-and-economy.md).

## Worked examples với baseline v0.1

Các số trong ví dụ là kết quả đọc JSON hiện tại; khi sửa JSON phải cập nhật ví dụ.

- Free kit mass: scanner + emitter + light + anchor + capsule + flare = **5,6 kg**.
  Thêm Khung Mưa = **19,6 kg**, dưới hard cap **28 kg**; không sprint vì hai tay.
- Solo quota **160**, party bốn người **280**. Ba artifact gốc nguyên vẹn có
  tổng **380**, tại sàn integrity còn **190**. Solo cần safety budget **176**,
  còn đội bốn cần **308**, nên generation phải bổ sung instances thay vì giữ
  cứng ba vật cho mọi roster. Không dùng base 380 để giả đã đạt worst-case.
- Solo capture đúng liên tục: lock **2 s**, gain **100 / 12,5 = 8 s**, tổng
  **10 s** sau khi bắt đầu lock; chưa tính deploy/đưa ghost vào/interruptions.
  Pulse timer bắt đầu khi Channeling, nên pulse đầu không phá mốc baseline này.
- Một Success solo đưa đủ cả ba artifact nguyên vẹn và đạt hai optional trên
  standard: **380 + 120 + 80 = 580 credits**. Đây là trường hợp minh họa tối
  đa của ba vật gốc, không phải payout đảm bảo hoặc measurement playtest.
- Upgrade level đầu **200 credits**, level tiếp theo **350 credits** với cùng
  base upgrade. Base module dùng cost base riêng, không lẫn giá equipment.

## Playtest và quyết định tuning

Mỗi report ghi config/content/algorithm version, seed, roster, device/input,
difficulty, session outcome và reason. Không thu microphone hoặc thông tin
cá nhân không cần thiết. P0 dùng local debug export; P1 telemetry opt-in/minimal.

| Giả thuyết | Chỉ số cần đo | Điều chỉnh thử trước |
| --- | --- | --- |
| Evidence đủ dễ đọc | Thời gian first/second evidence, lượt scan sai | Placement/cue/guarantee trước khi buff recipe tự đúng. |
| Solo capture khả thi | Lock uptime, pin còn lại, interruptions | Range/telegraph/grace và path; không bắt mua class. |
| Mang đồ là lựa chọn thú vị | Route/time/load, số recovery | Clearance/spring/behavior; không che vật bằng bóng tối. |
| Áp lực có nguyên nhân | Band/positive reasons, Withdrawn/Lost reason | Gain/cooldown/relief trước khi đổi deadline bất ngờ. |
| Economy không grind bắt buộc | Net credits, first upgrade mission count | Cost/sidegrade cap; không cắt free baseline. |
| Co-op không xóa nguy hiểm | Completion/cargo mỗi roster, helper usage | Party quota/gain/cooldown, không inflate HP ghost vô nghĩa. |

Chạy cùng seed suite và thay một nhóm biến mỗi lần. Ghi nhận kết quả thật,
không đặt success rate tuyên bố khi chưa có mẫu. Accessibility settings được
giữ trong test, không xem mute/reduced effects là hành vi cần phạt.

## Config lifecycle và acceptance

P0 config được bundle/validate trước session; P1 server snapshot hash và gửi
phần client cần biết. Không hot-change active mission, không client override
server balance. Save/debrief lưu version để giải thích payout sau thay đổi.
Schema/content version mismatch chặn ready và yêu cầu update, không im lặng merge.

- **BCF-01 (P0):** config sai kiểu/range/reference/cross-field bị phát hiện trước
  Deploy; error chỉ path và nguyên nhân, không fallback âm thầm để tiếp tục.
- **BCF-02 (P0):** sửa một thông số JSON hợp lệ thay tuning trận mới mà không
  sửa React/simulation; regression data cases vẫn khớp công thức.
- **BCF-03 (P1):** config đổi sau Deploy không đổi quota/rate/rewards của trận
  đó; reconnect/DB retry dùng version snapshot cũ.
- **BCF-04 (P0):** examples mass/quota/value/capture/reward được kiểm tra bằng
  tính toán độc lập; không gọi chúng là test gameplay đã pass.

## Tuning player motor kỹ thuật

[Baseline motor](config/player-controller.default.json) và [schema](config/player-controller.schema.json)
đồng bộ section `controller` trong runtime `packages/content/src/prototype.json`.
Walk/sprint/crouch/stamina/load giữ baseline `cfg.player` ở balance.default.json;
jump, stance, KCC và camera dùng contract [Player Controller M0](../PLAYER_CONTROLLER.md).
Zod runtime kiểm tra cả quan hệ giữa các field trước tạo physics world.

## Artifact runtime tuning — 04/12/2026

`packages/content/src/artifacts.default.json` là nguồn runtime cho 30 mẫu,
rarity weights/value multipliers, value floor, từng spawn/interaction/behavior,
model/audio và extraction timing/quota. Không dùng phần artifacts proposal cũ
trong `content.catalog.json` để cân bằng runtime. Mirror thiết kế ở
`config/artifacts.default.json`, schema ở `config/artifacts.schema.json`;
`pnpm content:artifacts:sync` cập nhật và `pnpm content:artifacts:check` kiểm tra.
Zod bổ sung cross-field validation mà JSON Schema không biểu diễn đầy đủ.
Catalog được freeze/snapshot mỗi session; config mới chỉ áp lượt sau. Các giá
trị là baseline chưa playtest; chi tiết đơn vị/công thức trong
[Artifact System](../ARTIFACT_SYSTEM.md).

## Anomaly runtime

`packages/content/src/anomaly.default.json` là nguồn runtime đã parse bằng Zod;
`anomaly-site.default.json` chứa topology fixture. `content:anomaly:sync` sinh
`config/anomaly.*`, `config/anomaly-site.*` và đồng bộ `balance.anomaly`;
`content:anomaly:check` là gate CI. Các phần còn lại của full balance vẫn proposal.
Difficulty riêng trong anomaly runtime thay `session.difficultyProfiles.*.anomalyMultiplier`
cho subsystem này. Bản config được giữ cho phiên; chưa có hot reload online.

## Story và modes runtime

`packages/content/src/story.default.json` là nguồn riêng cho sáu chương, 36 entry,
localization và bảy mode. [Contract](../STORY_GAME_MODES_SYSTEM.md) quy định rates,
source unlock và wave banking. `pnpm content:story:sync/check` đồng bộ baseline
`config/story.default.json`, `story.schema.json` và `story-save.schema.json`.
Không sửa proposal `cfg.missions` để điều khiển hệ này; MissionSystem nhận bản
clone catalog đã snapshot từ GameModeRegistry. Chưa playtest balance.
