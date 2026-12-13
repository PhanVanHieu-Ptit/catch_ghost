# Content packs — Dạ Hành

Ngày rà soát: **12/12/2026**. Contract cho catalog mở rộng, không phải nghiệm thu
phiên bản game hoàn chỉnh. Nội dung mới là thiết kế nguyên bản cần duyệt truyện
và playtest balance.

## Kết quả rà soát code trước thay đổi

| Hệ        | Runtime đang tồn tại                                                         | Khoảng hở                                                          |
| --------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Bản đồ    | Một kit Ga tàu số 0, generator, geometry/nav validator, viewer               | Loot/ghost/event table dùng ID minh họa không nối catalog gameplay |
| Linh thể  | 6 loài, 6 abilities, FSM/capture gate, solo lab và room chamber              | Chưa có 24 profile hoặc world adapter cho cơ chế từng loài mới     |
| Cổ vật    | 30 định nghĩa, primitive/audio procedural, behavior registry và loot runtime | Các lab không phải sáu mission world                               |
| Thiết bị  | 8 thiết bị + pin dự phòng trong inventory                                    | Pin là vật tư tiêu hao, không tính là loại thiết bị thứ chín       |
| Vai trò   | 4 nghề: scout, technician, researcher, carrier                               | Đã đủ số lượng; giữ nguyên kỹ năng đang chạy                       |
| Nhiệm vụ  | 7 mẫu thường + 1 mẫu story + training trên node board                        | Mẫu không tương đương 40 contract/12 chương truyện theo địa điểm   |
| Sự kiện   | Anomaly/environment và cooperative surprises thuộc catalog riêng             | Chưa có 30 sự kiện content theo sáu bản đồ                         |
| Trang trí | 3 mẫu ở Base Hub                                                             | Chưa có bộ 50 hiện vật trang trí                                   |

Các runtime cũ tiếp tục dùng `*.default.json`. Catalog mới nằm ở
[`packages/content/src/packs/`](../packages/content/src/packs/manifest.json),
được xuất qua **`@da-hanh/content/packs`** để consumer chủ động opt in. Không
nạp toàn bộ expansion vào mọi màn hình/lab qua root export. `runtimeId` chỉ là
liên kết **danh tính** với catalog cũ, không ghi đè AI, balance, spawn, save,
economy hoặc hiển thị cũ. Pin và training được giữ ở runtime cũ ngoài tổng mới.

## Sáu pack và số lượng

Mỗi pack phụ thuộc pack trước; loader kiểm tra closure và từ chối tham chiếu
ngoài dependency. Vai trò và bộ thiết bị nền tảng được khai báo một lần ở pack 01.

| Pack | Bản đồ               | Linh thể | Cổ vật | Thiết bị | Vai trò | Thường | Story | Event | Trang trí |
| ---- | -------------------- | -------: | -----: | -------: | ------: | -----: | ----: | ----: | --------: |
| 01   | Ga tàu số 0          |        4 |     17 |        8 |       4 |      7 |     2 |     5 |         9 |
| 02   | Trường học không tên |        4 |     17 |        3 |       0 |      7 |     2 |     5 |         9 |
| 03   | Chợ Đêm Vô Tận       |        4 |     17 |        3 |       0 |      7 |     2 |     5 |         8 |
| 04   | Chung cư tầng 13     |        4 |     17 |        3 |       0 |      7 |     2 |     5 |         8 |
| 05   | Nhà hát rối cạn      |        4 |     16 |        3 |       0 |      6 |     2 |     5 |         8 |
| 06   | Làng bên kia sương   |        4 |     16 |        0 |       0 |      6 |     2 |     5 |         8 |
| Tổng | 6                    |       24 |    100 |       20 |       4 |     40 |    12 |    30 |        50 |

Tổng bao gồm 6 linh thể, 30 cổ vật, 8 thiết bị, 4 nghề, 7 mẫu thường, 1 story,
3 trang trí có liên kết danh tính với runtime cũ; không cộng chúng lần thứ hai.
100 cổ vật có handling, giá trị, khối lượng, rarity và rule. 50 trang trí có
khu vực, kiểu đặt, mission unlock, mô tả VI/EN và asset procedural; không buff
chiến đấu. 12 story mission nối thành chuỗi prerequisites từ ga tới làng.

## Đặc trưng bản đồ

Chi tiết tám nhóm yêu cầu đều nằm trong từng `maps[0]`: `visual`, `storytelling`,
`mechanics`, `ecology`, `loot`, `difficulty`, `eventIds`, `extractions`.

| Bản đồ               | Ngôn ngữ hình ảnh và truyện môi trường                       | Cơ chế                                          | Ecology và rút riêng                                                     |
| -------------------- | ------------------------------------------------------------ | ----------------------------------------------- | ------------------------------------------------------------------------ |
| Ga tàu số 0          | Men ngọc/đồng, cột giờ rỗng, cuống vé hai ngày không tồn tại | Căn trụ tín hiệu; sai nhịp tạo waypoint giả     | Loài nghe kim loại, đèn mồi và nhịp ray; xe đẩy bàn giao                 |
| Trường học không tên | Vôi xanh/phấn, số phòng xóa, thẻ sách trả trước ngày mượn    | Điểm ký hiệu ghế trống; sai làm vọng lời đáp    | Loài phản chiếu, giả vật, điểm danh, quét phấn; cổng sau chuông đủ nhịp  |
| Chợ Đêm Vô Tận       | Bạt dầu/tre, cân một phía, sổ nợ tính bằng bước              | Cân kiện và chốt sổ; lệch cân tăng lực mang tạm | Cân bóng, rao ngược, đổi phiếu, dọn chợ; cửa giao hàng                   |
| Chung cư tầng 13     | Terrazzo/cửa sắt, thư gửi hành lang, nước lên tầng chưa xây  | Neo cầu dao bảng tầng; lệch pha gây nhiễu hướng | Loài tối/sương, giờ đảo, gõ cửa, rung ống; thang hàng kiểm pha           |
| Nhà hát rối cạn      | Sơn mài/vải thô, cue khớp gỗ, bóng nước trên sàn khô         | Cân dây phông; sai cảnh dựng rối giả            | Loài mô phỏng cử động, cue sớm, ghế khán giả, bóng màn; cửa hậu theo cue |
| Làng bên kia sương   | Đất/lá/đá rêu, dấu nước ngoài giếng, cọc đò trong sân        | Nối mốc sương; đứt chuỗi làm đèn mờ             | Loài vọng nước, nút dây, hướng gió, đan đường; đò dây neo                |

Mỗi map có chín khu, ba environmental clues, quan hệ tránh/săn giữa loài,
weighted loot theo tier và giới hạn mỗi run. Guided → Standard → Unstable có
ngân sách event, số ghost, loot và áp lực riêng; Standard mở sau contract đầu,
Unstable sau hồ sơ thứ hai của địa điểm. Mỗi map có tuyến rút dự phòng vô điều
kiện, không cần nghề, thiết bị hay đồng đội. Biến thể rút riêng cần fact cơ chế
đã được authority xác nhận. Map kit dùng ID thật của expansion catalog.

Các kit là blockout modular phẳng cùng grammar hình học đã kiểm tra; chưa thể
hiện đầy đủ kiến trúc nhiều tầng, landmark hay vật liệu của từng địa điểm.
Visual identity, landmark và asset recipes là dữ liệu cho bước art/world tiếp.

## 24 loài và điều kiện riêng

Mỗi loài có ba evidence VI/EN thuộc shape/cadence/residue, behavior,
counterplay, capture predicates và thời gian giữ. Identification là điều kiện
chung; fact riêng phải đến từ adapter có thẩm quyền.

| Loài             | Hành vi đặc trưng / điều kiện thu phục bổ sung             |
| ---------------- | ---------------------------------------------------------- |
| Ma Chuông        | Theo kim loại; giữ đồ yên, im lặng sáu giây                |
| Đèn Lạc          | Thả đèn mồi hướng đường vòng; dập đèn mồi đã đánh dấu      |
| Người Soát Vé Âm | Che mốc gần vé chưa bấm; trả cuống vé đã bấm               |
| Kẻ Giữ Nhịp Ray  | Gõ dưới sàn, kéo kiện lúc chạy; đáp ba nhịp ở trụ          |
| Kẻ Trong Gương   | Bóng chậm một động tác; đối chiếu gương thật               |
| Ma Giả Vật       | Giả đồ chưa kiểm; so hai mặt và đánh dấu sai hình          |
| Người Điểm Danh  | Gọi ký hiệu ghế; điền bốn ghế đúng sơ đồ                   |
| Bạn Trực Nhật    | Quét mất dấu phấn; nối nét phấn tới khay bụi               |
| Bà Cân Bóng      | Cân bóng kiện, tăng lực mang; đặt đối trọng rồi buông cân  |
| Người Rao Ngược  | Rao đảo câu, dẫn vòng; phát lại nhịp thuận                 |
| Kẻ Đổi Phiếu     | Đổi dấu phiếu hai quầy; ghép đủ hai nửa phiếu              |
| Người Dọn Chợ    | Gom đèn và dồn loài di cư; đóng ba biển quầy theo dấu chổi |
| Bóng Sương       | Núp tối và tách mép sương; giữ ánh đèn qua khung cửa       |
| Kẻ Đảo Giờ       | Đảo nhãn giờ, nhiễu la bàn; giữ pha sáu giây               |
| Người Gõ Cửa     | Gõ sau cửa không căn hộ; đáp ba nhịp ở tấm gõ              |
| Thợ Bơm Vắng     | Theo rung ống, kéo đồ gần van; xả hai van phụ              |
| Con Rối Bỏ Vai   | Bắt chước động tác nhìn thấy; chùng dây khi cúi chào       |
| Người Nhắc Cue   | Nhắc cảnh sớm, xóa waypoint; bấm ba cue đúng               |
| Bóng Khán Giả    | Đi theo ghế có đạo cụ; dọn dãy ghế và quét dấu tay         |
| Kẻ Kéo Màn       | Kéo bóng theo đèn, che dấu loài khác; cân hai đối trọng    |
| Người Giữ Giếng  | Vọng muộn theo vật soi; đếm ba vọng ở bệ khô               |
| Khách Đò Sương   | Buộc sương vào kiện; thắt hai nút chứng và niêm kiện       |
| Người Gặt Gió    | Dời tiếng bước sang vườn; căn ba chong chóng               |
| Trẻ Đan Lối      | Đan bóng theo vật đặt; nối cọc và đi hết tuyến dây         |

Validator so signature điều kiện/effect mà bỏ qua tên, màu và con số để bắt
clone cơ chế. Đây là hàng rào tự động, không thay review thiết kế/playtest.
Dossier nêu hành vi đầy đủ; rule engine hiện thực trigger/effect lease và
predicate gate, chưa hiện thực mọi hành động nhiều bước trong cột trên.

## Contract dữ liệu và simulation

- Schema strict Zod; JSON schema snapshot ở `design/config/content-pack.schema.json`.
- Loader nhận unknown, validate toàn bộ theo thứ tự, rồi deep freeze; lỗi không
  trả catalog một phần. Không coercion, fallback sang nội dung khác hoặc eval.
- `facts` khai báo range, nguồn world/equipment/notebook và mô tả VI/EN. Rule
  dùng AND predicate `eq/gte/lte`; không cấp sự thật khi thiếu fact.
- `ContentRuleRuntime` trong game-core chạy fixed step tối đa 0,1 giây. Mỗi
  instance cho một subject/session, có clock, cooldown, số cơ hội hữu hạn,
  warning, lease TTL và dispose. Không dùng thời gian thực/Math.random/React.
- Event luôn báo trước ít nhất ba giây trong dữ liệu hiện tại. Runtime đặt
  warning trước effect và kiểm lại trigger khi hết warning. Trigger hết hiệu
  lực thì hủy effect; cơ hội event đã được tiêu thụ, không phát warning lặp.
- `echo/decoy/dim/reveal/waypoint/interference/mark/suppress` là presentation
  leases. Chúng không tạo evidence thật, chặn collision hay xóa biển thoát.
  `cargo-drag/cargo-mass/pressure/stabilize` là đề nghị effect cho world adapter;
  authority áp dụng có giới hạn và hoàn nguyên theo TTL. Runtime tự nó không
  sửa world, cargo custody, reward hay vị trí.
- `rollContentLoot` nhận roll [0,1) và counts do authority giữ; lọc tier/cap rồi
  chọn weighted. `selectContentExtraction` ưu tiên tuyến riêng hợp lệ rồi
  fallback. Predicate capture được dùng với facts đã xác thực; hold/custody
  cần adapter capture hiện có, không nhận boolean từ client.
- Asset hiện tại hoàn toàn procedural: assembly primitive có position/scale/
  color. `assetId` phải resolve; file asset tương lai phải tồn tại, không rỗng,
  ở trong repo sau realpath và có provenance/license trong manifest.

Ví dụ consumer opt in (client bootstrap hoặc server composition root):

```ts
import { expansionPacks, expansionMapKits } from '@da-hanh/content/packs';
import { generateMap, ContentRuleRuntime } from '@da-hanh/game-core';
const pack = expansionPacks[0]!;
const map = generateMap(expansionMapKits[0]!, 'ca-dem-13');
const spirit = pack.ghosts[0]!;
const runtime = new ContentRuleRuntime(spirit.rules, pack.facts);
// Authority adapter cung cấp facts; renderer chỉ nhận leases/snapshot.
const effects = runtime.step(1 / 30, { 'fact.noise': 0.5 });
// Khi hủy session: thu hồi effects đang active rồi giải phóng world adapter.
const outstanding = runtime.dispose();
```

Các pack sau dùng facts của dependency closure, không chỉ `pack.facts` cục bộ.

## Gate triển khai và kiểm thử

Đã thực hiện theo thứ tự: tạo pack 01 → build/validator/tests → pack 02 → gate
→ pack 03 → gate → pack 04 → gate → pack 05 → gate → pack 06 → gate. Số case ở
mỗi checkpoint ban đầu: **12, 18, 24, 30, 36, 42**; sau đó thêm regression cho
cả catalog và rule runtime. Mỗi checkpoint kiểm tám layout seeded cho từng
map đang có, deterministic hash, tham chiếu, capture facts và rule execution.

```sh
pnpm content:packs:check
pnpm test:content
# Gate subset/dependency closure, không áp tổng mục tiêu:
node tools/validate-content-packs.mjs --through pack-03-endless-market
# Sau thay đổi schema có chủ đích:
pnpm content:packs:sync
```

`pnpm check` và CI hiện có tự chạy gate đầy đủ. `--complete` đòi đúng mọi tổng;
`--schema` bắt snapshot stale. Test negative gồm duplicate content/asset ID,
missing asset/translation/runtime binding, invalid ref, dependency/cycle,
quota không thể đạt, capture mâu thuẫn, clone cơ chế, thiếu fallback solo,
fact ngoài range, warning/TTL/dispose, đường file/symlink thoát repo và
provenance anchor sai. Schema và validator lỗi phải chặn pack tiếp theo.

## Phần chưa hoàn thành của phiên bản đầy đủ

Chưa bật các pack trong map viewer, lobby/mission board, GhostSystem,
ArtifactSystem, inventory/base/economy, protocol hoặc save. Chưa có world
adapters cho puzzle nhiều bước, habitat ecology director, event budget
scheduler, hold/capture/extraction authority của từng map, migrations/unlock
bền vững, art/audio hoàn thiện và playtest. Các bảng count là **catalog**;
sáu mission world 3D/co-op hoàn chỉnh vẫn chưa được nghiệm thu.

Để promote pack thành playable: nối facts/effects với authoritative world,
spawn theo loot/tier/cap, tích hợp nhiệm vụ/extraction/custody/reward thật,
chuyển asset recipes thành presentation, migrate versioned save và chạy
unit/integration/E2E + playtest riêng cho pack đó trước khi promote pack sau.

## Kết quả kiểm tra lần triển khai

- Format, lint/boundaries, typecheck và toàn bộ content sync/schema gates: pass.
- Full Vitest: **479 pass**, **7 PostgreSQL cases skip** do chưa cấu hình DB.
  Asset filesystem runner: **2 pass**. Trong đó 48 Vitest cases thuộc content
  packs/rule runtime mới, cộng 2 filesystem cases.
- `pnpm build`: pass; Vite vẫn báo chunk lớn và annotation của dependency Zod.
- Lượt `pnpm check` trong sandbox dừng tại test do `listen EPERM` trên loopback.
  Đã chạy lại `pnpm test` với quyền mở cổng cục bộ thành công, rồi build riêng.
  Không chạy browser E2E vì thay đổi này không nối luồng UI hoặc mission world.
- Đã kiểm import public `@da-hanh/content/packs` từ server workspace và xác nhận
  đúng tổng catalog. Không cài thêm dependency hoặc nhập asset bên ngoài.
