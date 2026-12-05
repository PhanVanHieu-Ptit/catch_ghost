# Artifact System — runtime 04/12/2026

Phạm vi đã triển khai: catalog 30 cổ vật nguyên bản (5 mỗi Common, Uncommon,
Rare, Epic, Legendary, Anomalous), core simulation độc lập renderer, kiểm định
solo có Rapier, presentation/audio tổng hợp và Artifact Codex lưu local.
Truy cập **Hồ sơ cổ vật** ở trạm hoặc `/#artifacts`, chọn mẫu hay bốc loot theo
rarity, vào kiểm định, mang tới bảng xanh, nạp hàng rồi rút lui. Mỗi lượt lab
chạy một mẫu; catalog không bị giới hạn ở một mẫu cho world/mission khác.
Nút nhặt theo ngữ cảnh hỗ trợ mẫu nhỏ/cảm ứng, vẫn revalidate reach, LOS,
trạng thái actor và tải bằng physics authority tại tick xử lý command.

Đây là acceptance cho artifact, chưa phải toàn bộ mission P0: chưa nối capture,
quest, economy, authoritative Colyseus, PostgreSQL hay AI linh thể. Map debug
Ga tàu số 0 vẫn dùng spawn fixtures cũ, chưa chạy catalog/behavior này. Model
là primitive tự tạo và collider hộp bảo thủ, chưa có artwork cuối cùng.

## Nguồn dữ liệu và module

| Module                                           | Vai trò                                                                           |
| ------------------------------------------------ | --------------------------------------------------------------------------------- |
| `packages/shared/src/artifacts.ts`               | Definition, instance, rarity, behavior và tuning contracts                        |
| `packages/content/src/artifacts.default.json`    | Nguồn runtime duy nhất: 30 definition, VI/EN strings, rarity và extraction tuning |
| `packages/content/src/artifacts.ts`              | Zod loader, kiểm tra tham chiếu, constraints và deep freeze                       |
| `packages/game-core/src/artifacts/registry.ts`   | ArtifactRegistry, ArtifactFactory, LootTable, RaritySystem, seeded RNG            |
| `packages/game-core/src/artifacts/behaviors.ts`  | Fixed-step ArtifactBehaviorSystem, transient effects và gameplay queries          |
| `packages/game-core/src/artifacts/extraction.ts` | Escrow/deposit/withdraw/launch, immutable manifest, ArtifactCodex                 |
| `apps/client/src/runtime/ArtifactSession.ts`     | Composition adapter cho sandbox, physics authority và local persistence           |
| `apps/client/src/rendering/ArtifactEffects.tsx`  | Soft light và ảnh vọng không có collider/interaction                              |
| `docs/design/config/artifacts.default.json`      | Mirror baseline runtime, không sửa trực tiếp                                      |
| `docs/design/config/artifacts.schema.json`       | JSON Schema sinh từ Zod; cross-field invariants vẫn được Zod kiểm tra             |

Sau chỉnh catalog, chạy `pnpm content:artifacts:sync`. CI/local check dùng
`pnpm content:artifacts:check` để phát hiện mirror/schema cũ. Số lượng content
không hardcode trong core; bộ test yêu cầu baseline hiện tại ít nhất 30 mẫu,
đủ cả 6 rarity và 9 behavior. Không thêm dependency mới.

## Definition, instance và tuning

Definition bất biến có `id`, `name`/`description` là i18n keys, `rarity`, `value`
(credits danh nghĩa, chưa cấp credits), `weight` (kg), `size` (m), `durability`,
`anomalyContribution` (đơn vị/s khi ở world/carried), `behaviorType` (primary),
`behaviors` (có thể nhiều loại), `spawnRules`, `model`, `audio`, `interactionRules`.

Instance có ID duy nhất `missionId:socketId`, definitionId, origin, position,
durability, mass hiện tại, custody và owners. Factory kiểm duplicate/socket,
spawn cap và tọa độ hữu hạn. Mission ID của lab tạo mới mỗi lần restart;
không chứa definition state dùng chung giữa hai instance. Origin không đổi.

Spawn rules lọc location/area (`any` là wildcard area), anomaly min/max, roster
minPlayers, kích thước socket/giới hạn tải và maxPerMission. Cap tính số đã
spawn, không giảm khi item bị mất. LootTable trước hết chọn rarity theo trọng
số trong các rarity còn candidate, rồi chọn definition theo spawn weight.
Rarity bị weight=0 không được chọn; không còn candidate trả null để caller
xử lý generation, không tự thay objective hoặc giảm quota. Cùng seed, input,
thứ tự gọi và content version cho cùng kết quả; không hứa physics bit-identical.

`RaritySystem.value` = floor(baseValue × rarityMultiplier ×
(valueFloor + (1 − valueFloor) × clamp(durability/maxDurability, 0, 1))).
Giá trị sàn, rarity multiplier và spawn weight độc lập. Không có bonus rarity
hardcode trong renderer. Catalog cho chỉnh giới hạn durability được extraction,
số tay/carriers, khả năng inspect/pickup và thời gian deposit theo từng mẫu.
Pair rules được kiểm tra domain; lab là solo và baseline chỉ spawn solo items.

## Living behaviors

Mỗi behavior có interval min/max, chance mỗi lần thử, duration và whileCarried.
Random stream tách theo seed/instance/type. Simulation step hữu hạn trong
(0, maxStepSeconds], được gọi qua clock fixed-step hiện có (30 Hz baseline).
Cooldown thuộc instance, không reset khi đổi owner, thả hoặc rút hàng khỏi
escrow. Tất cả behavior ngừng trong escrow/extracted/lost; transient mass được
khôi phục khi hết hạn, bị suppress hoặc dispose.

| Behavior        | Runtime/counterplay                                                                                                         |
| --------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `randomAudio`   | Âm tổng hợp từ waveform/frequency/gain/duration của mẫu; gain giảm theo khoảng cách trong radius; caption độc lập mute      |
| `selfMove`      | Đi ngang liên tục trong duration, giới hạn speed và radius từ origin; giữ/mang thì không tự chạy                            |
| `weightShift`   | Đổi mass trong multiplier range; cập nhật cả load/carry cap và Rapier mass; hết lease trả mass gốc                          |
| `light`         | Point light màu/intensity/radius cấu hình; fade mềm, không strobe                                                           |
| `attractSpirit` | Lease stimulus có source/radius/strength/expiry, AI tương lai đọc `effects()`; chưa có ghost AI thật để nhận stimulus       |
| `interference`  | `interferenceAt(position)` tổng strength clamp 0..1 trong radius; lab xóa đọc scanner trong lease và báo không đáng tin     |
| `illusion`      | Tối đa count ảnh vọng wireframe trong radius; không tạo artifact instance, evidence, collider hoặc loot                     |
| `teleport`      | Thử tối đa attempts vị trí trong radius cả từ hiện tại và origin; không dịch vật đang có owner                              |
| `environment`   | `lightDim` thay ambient nhẹ khi người nhìn trong radius, hoặc `pipeKnock` tổng hợp tiếng gõ; không sửa graph/khóa lối thoát |

Adapter chuyển động dùng sweep full-size, clearance và support dưới bốn góc;
teleport cũng phải có đường quét không bị chắn, không xuyên tường/cửa đóng,
không vào vùng extraction, không nhận pose do UI khai báo. Trong lab, tự động
di chuyển có thể bị chặn trên bệ hẹp; dùng carry/place để đưa xuống sàn. Không
recovery hay behavior nào được gọi settlement. Anomaly ở lab là tích lũy kỹ
thuật; chưa là anomaly director/hazard/mission difficulty.

## Extraction và Codex

`world → carried → escrow → extracted`; thất bại chuyển cargo còn lại sang
`lost`. Deposit cần actor Active và boarded, cargo có custody/đủ owners, LOS,
reach/vị trí hợp lệ, durability hợp lệ; phải giữ đủ depositSeconds. Mất điều
kiện hủy channel, thử lại bắt đầu từ đầu. Escrow tháo dynamic body và khóa
behavior, chưa cấp chiến lợi phẩm. Withdraw kiểm tra active/zone, slot/load và
safe spawn; giữ ID/durability, hoàn body đúng một lần. Tạo body bị chắn giữ escrow.

Launch cần operator Active trong zone, đủ quota hoặc xác nhận rút thiếu quota.
Countdown dùng simulation time; rời zone/down hủy launch, không tự chuyển
operator. Nạp/rút cargo thay revision sẽ hủy countdown để re-confirm ledger.
Sau pha physics/damage/custody, chỉ commit nếu vẫn hợp lệ và time ≤ deadline;
commit đúng boundary thắng deadline. Wipe thắng commit cùng tick. Cargo trên
tay hoặc ngoài world không được tự đưa vào manifest. Không launch khi đứng
trong zone lúc deadline vẫn là Lost. Lab không kiểm capture/mission story;
`quotaMet` của manifest chỉ nói về artifact quota, không gọi là mission Success.

Manifest được freeze với missionId/contentVersion, committedAt, instance IDs,
độ bền và tổng giá trị. Commit một lần; gửi launch/deposit/withdraw lại không
sinh rewards. Local Codex ghi discovery khi inspect/pickup và knowledge giữ
khi thất bại; chỉ manifest hợp lệ tăng extractedCount/extractedValue. Ledger
missionId chống ghi lại cùng kết quả. Chưa nối credits/wallet/physical inventory.

Codex lưu version 1 tại localStorage `da-hanh.artifact-codex.v1`, chỉ serialize
khi revision thay đổi. Restore kiểm tra ID, số hữu hạn, giới hạn độ bền,
duplicate và version trước khi áp toàn bộ. Dữ liệu hỏng/không truy cập được
không chặn play; lỗi ghi hiển thị rõ. Đây là local knowledge có thể sửa bởi
người dùng, không được import như tiến trình authoritative khi triển khai P1.
Reset Codex hiện bằng xóa key trên thiết bị; không xóa qua restart nhiệm vụ.

## Kiểm chứng và giới hạn

Vitest: loader, rarity/loot, factory, cả 9 behavior, lease/mass cleanup,
escrow/manifest/idempotency, deadline/wipe, stale ledger và save round-trip.
Playwright: preflight 30 mẫu, VI/EN, khám phá/thu hồi thật qua Rapier, reload
Codex và hồi quy engine. Accessibility dùng captions, volume, pause và chuyển
động/ánh sáng không strobe; touch/viewport được kiểm tra riêng, không suy ra
hỗ trợ mọi thiết bị từ Chromium. Chưa có playtest balance, mobile GPU budget,
AI consumption, network authority hoặc durable economy settlement.
