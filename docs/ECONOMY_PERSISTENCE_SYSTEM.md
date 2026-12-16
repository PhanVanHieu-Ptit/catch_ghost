# Economy, Crafting & Persistence runtime

**Security 16/12/2026:** [Audit và remediation](SECURITY_REMEDIATION_REPORT.md),
[threat model](SECURITY_THREAT_MODEL.md), [checklist](SECURITY_CHECKLIST.md) và
[privacy/retention](SECURITY_PRIVACY.md) bổ sung protocol v4, server mute/block,
report giới hạn, lobby moderation, default communication off, nickname opt-in,
account deletion và hardening authority/settlement. Capture/Inventory/Diagnostics
và standalone `mission` chỉ đăng ký development/test; `nightshift` vẫn settlement
trong bộ nhớ. Chưa nghiệm thu public production, durable co-op hoặc M1/M2/M3.

Ngày 10/12/2026. Runtime theo yêu cầu mới; tuning chưa playtest.
Mở `/#economy` hoặc nút **Cửa hàng · Chế tạo · Sưu tập** trên Bàn trực.

## Phạm vi và ranh giới

- `RewardCalculator`, `CurrencyLedger`, `ShopCatalog`, `CraftingRecipes`,
  `UpgradeCosts`, `ResourceTransactions` ở `packages/game-core/src/economy.ts`.
  Domain thuần, không phụ thuộc renderer, React, WebSocket hay database.
- `packages/content/src/economy.default.json` là nguồn catalog; Zod validate
  catalog và save. `pnpm content:economy:sync` sinh bản design, JSON Schema,
  registry; `pnpm content:economy:check` phát hiện drift.
- `SaveGameService`/`IndexedDbSaveStore` sở hữu transaction IndexedDB solo;
  `LocalEconomyController` publish Zustand khi giao dịch hoàn thành.
- `PostgresEconomy` sở hữu repository, SQL migrations, accounts, journal và
  settlement roster. Colyseus chỉ nhận intent; không có endpoint import ví online.
- Shop/Crafting/Collection UI có VI/EN, giá, quantity, số dư, output, ingredient,
  số lượng kho, ownership, trưng bày, cấp/giá nâng cấp, pending/error/retry và
  export/import solo. Cấp ánh sáng thay đổi tủ thật; biển hồ sơ chế tạo hiện trên tủ.

Đây là **kho tiếp vận và tủ hồ sơ**. Ví/ngân sách, kỹ năng và research projects
của các runtime Character/Base đã tồn tại vẫn độc lập; không cộng dồn hoặc
chuyển tài nguyên giữa ba hệ thống. Không migrate/import save Character/Base
sang ví này để tránh nhân đôi các grant lịch sử. Các save cũ được giữ nguyên.
Stock pin ở đây dùng làm ingredient cho biển hồ sơ; **chưa chuyển vào mission
loadout hoặc tiêu pin trong mission**. Chưa có shared base, đăng nhập email,
khôi phục danh tính qua email, hoặc persistent XP/kỹ năng online. M3 chưa hoàn tất.

## Economy contract

| Tài nguyên           | Nguồn                                                          | Sinks                             |
| -------------------- | -------------------------------------------------------------- | --------------------------------- |
| Credits              | Mission settlement theo rules snapshot hiện có; starter 60     | Shop, crafting, ánh sáng tủ       |
| Research Points      | Capture và first paid evidence theo mission rules              | Biển hồ sơ và ánh sáng            |
| Anomaly Fragments    | 1/spirit đã đưa ra với người Extracted                         | Biển hồ sơ, cấp ánh sáng cuối     |
| Crafting Materials   | Starter 6; 2/artifact đã đưa ra; gói 3 giá 15 Credits          | Crafting, ánh sáng                |
| Artifact Collections | Loại cargo `bell`/`special-case` đã đưa ra với người Extracted | Mở quyền trưng bày; không bị tiêu |

Mission Credits/Research giữ nguyên công thức của Mission System; tính bằng
`RewardCalculator`, dùng chung với MemoryMissionSettlement. Success nhận loot,
contract, optional và returned bonus hợp lệ; Withdrawn chỉ nhận phần thực được
đưa ra + returned bonus; Lost/Abandoned không credits/capture/material/fragment,
chỉ evidence research theo cap. Training/SystemAbort không cấp tài nguyên hoặc
collection. Evidence trả nguyên đơn vị code, chỉ đánh paid những code thực trả;
code đã paid không farm lại trong nhiệm vụ sau. Collection không cộng tiền hay
bị nhân bản khi thu hồi cùng loại. Mỗi mission/account có một receipt.

Giá catalog cố định, số nguyên, đơn vị hiển thị trước xác nhận. Pin: shop 20
Credits hoặc craft 5 Credits + 2 vật liệu. Biển: 10 Credits + 5 Research + 1
Fragment + 3 vật liệu + 1 pin, output 1. Ánh sáng tủ: ba cấp với cost table
cụ thể trong JSON, chỉ đổi presentation, không tăng sức mạnh. Tối đa 999/item,
1 tỷ/resource; vượt cap bị reject nguyên transaction, không clamp/mất một phần.

Không bán tài nguyên lấy tiền thật, loot box trả phí, login streak, giới hạn
lượt theo ngày, phí vào nhiệm vụ, nợ, offline decay hoặc reward phạt accessibility.
Dụng cụ baseline nhiệm vụ vẫn miễn phí. Chơi lại mission hợp lệ vẫn có thưởng;
không cần login theo lịch. Thất bại không trừ ví/kho/nâng cấp.

## Transaction và authority

Client gửi `{ id, expectedRevision, action }` với action buy/craft/upgrade/display.
Không nhận price, delta, reward, accountId, balance hoặc arbitrary item grants.
Server định danh từ capability được kiểm tra, không từ trường ID của client.

`ResourceTransactions` tạo draft, kiểm tra quantity 1–99, catalog, nguyên liệu,
số dư, cap, max level và collection ownership rồi commit tất cả cùng một lần.
Cùng ID + cùng action trả kết quả đã commit kể cả revision cũ; cùng ID/action
khác reject `duplicate`; hai ID/revision cũ cạnh tranh chỉ một thành công.
Transaction reward namespace dành riêng cho authority, không mua được bằng
request giả. Failed transaction không tăng revision hoặc ghi receipt.

IndexedDB dùng một `readwrite` transaction cho read/validate/draft/write gồm
main, backup và quarantine. Publish saved **sau oncomplete**. Khóa IndexedDB
serialize các tab; revision chặn cập nhật dựa trên snapshot cũ. Solo Mission
Operations tự retry kết toán và chỉ vào Settlement sau commit tài nguyên.
Reload trong trận không resume world và không cấp thưởng cho trận chưa commit.

PostgreSQL dùng một connection cho BEGIN/COMMIT/ROLLBACK, SELECT FOR UPDATE
account row, unique `(account_id,transaction_id)`. Settlement khóa account theo
thứ tự ổn định, commit ví/kho/paid evidence/collections/receipt của **toàn roster**
trong một transaction. Outbox `economy_mission_jobs` ghi immutable manifest và
recipients trước grant; giá trị nhận từ authority và config snapshot của trận.
Retry/restart đọc chính manifest đã ghi, không tính theo catalog mission mới.
Room chờ DB commit rồi mới publish Settlement; DB lỗi không báo đã cấp thưởng.

Worker retry pending jobs lúc startup và mỗi 5 giây. Room vẫn retry khi còn sống.
Một job lỗi không chặn thử các job khác. Nếu DB không thể ghi **cả manifest**, process
crash trước khi DB phục hồi có thể mất kết quả chưa journal; không hứa chống mất
trận trong cửa sổ đó. Không lưu world frame/input để giả lập crash-resume.

Account đang ở mission bị khóa chi tiêu; room heartbeat mỗi 20s, lease 90s để
crash không khóa tài khoản vô hạn. Rời lobby hoặc kết toán/dispose hợp lệ mở khóa.
Reconnect dùng cùng Colyseus session và account. Chưa có cơ chế account mission
resume sau khi mất cả process; lease chỉ giải phóng khóa.

## Save schema, migration, backup và recovery

Schema v2 gồm `schemaVersion`, `contentVersion`, `revision`, `economy` với wallet,
stock, upgrade levels, unique collections, display, paidDiscoveries và ledger.
Ledger có ID, action/manifest fingerprint, revision, signed currency delta và
MissionReward receipt nếu có. Không lưu position, velocity, input, AI state,
physics, animation, timers, mission phases, cargo tạm hoặc socket state.

Zod strict validation + semantic validation: số nguyên/cap, ID, version, item
và collection có trong catalog, max cấp, display sở hữu, IDs không trùng,
revision liên tiếp, tổng ledger bằng wallet. JSON Schema sinh ra chỉ mô tả shape;
semantic validation runtime vẫn bắt buộc.

`SaveMigration` hỗ trợ **economy v1** explicit gồm `schemaVersion:1`,
`contentVersion:economy-1.0.0`, `revision:0`, `credits`, `research`, `materials`;
v2 thêm fragments=0 và một migration receipt cho số dư. Không đoán version,
không tự chuyển từ save module khác, không tự cấp starter lần nữa. Unknown
version/contentVersion bị reject. Bản cũ giữ ở backup trước khi overwrite.
Kiểm tra QA 16/12/2026 bổ sung phân biệt save không tương thích với dữ liệu hỏng:
`UnsupportedSaveVersionError` phải truyền ra khỏi recovery, không fallback về
backup/journal cũ rồi overwrite. Áp dụng cho autosave, restore bundle và SQL load/
command; giữ nguyên main/backup/quarantine khi từ chối. Corruption ở phiên bản
được hỗ trợ vẫn được recovery như dưới đây. Không đổi schema hoặc balance.
SQL schema có bảng `economy_schema`, append-only migration và advisory transaction
lock để nhiều startup không chạy DDL trùng; version DB mới hơn runtime bị reject.

Safe autosave: khởi tạo/migrate, sau settlement, purchase/craft/upgrade/display,
explicit restore. Không có autosave mỗi frame hoặc mid-mission snapshot. Import
là thao tác thay thế solo có chủ ý; online không có import. Export JSON gồm main,
backup và quarantine; import nhận save v1/v2 hoặc chính bundle export.

Main lỗi: solo thử backup hợp lệ, giữ nguyên bản lỗi ở quarantine và hiển thị
recovered. Backup là bản hợp lệ trước lần thay đổi gần nhất, nên có thể mất thay
đổi đó khi recovery; UI thông báo rõ. Cả hai lỗi: giữ nguyên dữ liệu, khóa giao
dịch, không âm thầm reset; vẫn export raw/import hợp lệ được. Storage/quota lỗi:
rollback, báo lỗi, không publish số dư chưa commit.

Online recovery không lùi về ví trước purchase: nếu main invalid, lấy snapshot
hợp lệ **mới nhất** trong journal committed, cách ly bản lỗi trong SQL, sửa main
trong transaction. Nếu journal cũng invalid, fail closed; không tự cấp ví mới.
Backup JSON trước commit vẫn có để đối chiếu. Snapshot journal/receipt hiện được
giữ đầy đủ, chưa compact/prune: cần normalization/retention trước quy mô lớn.
Backup application không thay backup cả database; vận hành dùng pg_dump/WAL.

## Chạy PostgreSQL và kiểm tra

Development/test không có DATABASE_URL: room mission vẫn ephemeral theo runtime cũ; room economy
online không được đăng ký. Solo luôn dùng IndexedDB. Có DATABASE_URL: startup
chạy migrations trước listen, đăng ký authenticated economy room và durable
mission settlement. Không fallback sang ví trong bộ nhớ khi DB đã cấu hình lỗi. Production bắt buộc
có DATABASE_URL PostgreSQL; thiếu cấu hình sẽ từ chối khởi động.

Local development:

```sh
docker compose --profile persistence up -d postgres
# Trong apps/server/.env (dựa trên .env.example):
# DATABASE_URL=postgresql://da_hanh:da_hanh_dev@127.0.0.1:5432/da_hanh
pnpm dev
```

Compose PostgreSQL là service local tùy chọn, credentials dành cho phát triển,
port chỉ bind loopback. Container dev cần URL host `postgres` nếu chạy cùng
Compose network; truyền DATABASE_URL tương ứng vào container. Không bật Redis
vì task hiện không cần cache/coordination bổ sung.

Guest account được server cấp token ngẫu nhiên 256 bit; DB chỉ giữ SHA-256 hash.
Browser giữ token, không giữ authoritative online wallet. Mission và economy
room kiểm token này; nếu chưa có thì cấp tài khoản khách mới. Xóa browser token
làm mất khả năng vào lại tài khoản khách; chưa có account recovery/rotation.
Dùng HTTPS/WSS khi triển khai ngoài localhost; token là credential, không share
và không đặt trong URL/log. Không nhập save solo hoặc ID tùy ý để nhận ví người khác.

```sh
pnpm content:economy:check
pnpm lint
pnpm typecheck
ECONOMY_TEST_DATABASE_URL=postgresql://... pnpm test
pnpm build
ECONOMY_E2E_DATABASE_URL=postgresql://... pnpm exec playwright test tests/e2e/economy-system.spec.ts
```

Postgres tests tạo schema ngẫu nhiên riêng và drop sau test, không truncate dữ
liệu ứng dụng. Thiếu ECONOMY_TEST_DATABASE_URL thì suite DB skip có chủ ý;
không được diễn giải là DB đã pass. E2E online cần ECONOMY_E2E_DATABASE_URL.
Các test gồm race, rollback SQL lỗi, whole-roster atomicity, retry/restart,
corruption recovery, spoofed payload và settlement qua WebSocket thật.
Playwright kiểm IndexedDB thật, import/export/recovery và viewport 390px;
chưa chứng nhận thiết bị mobile/tablet thật, WAN hoặc production scale.

Tham khảo API triển khai: [node-postgres transactions](https://node-postgres.com/features/transactions),
[IndexedDB transaction](https://developer.mozilla.org/en-US/docs/Web/API/IDBTransaction),
[Colyseus room auth](https://docs.colyseus.io/auth/room),
[PostgreSQL Docker image](https://hub.docker.com/_/postgres).
