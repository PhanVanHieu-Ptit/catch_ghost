# Web Lite — kết quả kiểm chứng

Phạm vi: [profile solo](LITE_GAMEPLAY.md), trên nền commit `ce6fbfb` với các
thay đổi Lite trong working tree. Không chứng nhận co-op, thiết bị thật hoặc
cân bằng người chơi.

| Kiểm tra             | Kết quả                                                                                                                                       |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm check` cuối    | PASS: format, lint/boundaries, assets/provenance, content/schema/config, typecheck, tests và build                                            |
| Vitest               | 76 file pass, 1 file PostgreSQL skip; **576 test pass, 11 skip**, 0 fail                                                                      |
| Node asset tests     | 4 pass                                                                                                                                        |
| Unit/physics Lite    | 18 test: terminal/custody, pickup, slots/kg/drop, hiding/LOS, AI attack, deadline, seed/nav, Rapier/cửa, pause/dispose và bỏ lượt lúc loading |
| E2E cuối, một worker | **7 pass**: 5 ca Lite và 2 ca base/engine chạy lại                                                                                            |
| Local Markdown links | 201 đường dẫn tồn tại; 6 path trong manifest Lite tồn tại                                                                                     |
| `git diff --check`   | PASS                                                                                                                                          |

Năm ca Lite dùng production client + server localhost thật trong Chromium:

1. Đi qua cửa, thu 80 điểm tại hai phía kho bắc, quay về và đạt Success.
2. Nhặt cổ vật, xác nhận rút sớm, nhận đúng 25 điểm và replay sạch.
3. Bật audio, pause/resume trả focus về canvas, khôi phục WebGL và bỏ lượt.
4. Hai pointer joystick/look độc lập, cancel nhả input; VI/EN, 390×844,
   844×390, 768×1024 và ảnh kiểm tra bố cục.
5. Giữ chunk renderer chưa tải xong, bỏ lượt và nhận kết quả không tạo canvas.

## E2E toàn bộ và phần chưa giải quyết

Lượt toàn bộ hai workers trước các chỉnh sửa test cuối có **86 pass, 3 fail,
3 skip**. Fail gồm:

- Base: đường đi bằng thời gian cố định không tới prompt Workshop.
- Engine: kỳ vọng đứng lên sau crouch chưa đạt.
- Lite rút sớm: ngắm theo góc cố định trượt collider khi vị trí dừng khác nhau.

Test Lite đã đổi sang điều khiển và ngắm theo pose thực, không đổi quyền
pickup/geometry để làm test pass. Hai ca base/engine pass trong lượt chạy riêng
cùng 5 ca Lite cuối. Lượt song song chưa sạch; chưa xác định đầy đủ nguyên nhân
hai ca cũ và không coi chúng là đã sửa chỉ vì chạy lại pass. Không sửa gameplay
của base/engine hoặc nới assertion của chúng trong nhiệm vụ này.

Một lượt E2E sớm hơn kéo dài bất thường khoảng 3,6 giờ, có 29 fail; giữ riêng
log, không dùng làm bằng chứng PASS hoặc quy nguyên nhân cho code/môi trường
khi chưa đủ dữ liệu. Lượt toàn bộ tiếp theo mất khoảng 3,8 phút như trên.

11 unit/integration PostgreSQL skip vì không cấu hình test DB. Ba E2E skip
gồm native Pointer Lock headless và hai ca cần PostgreSQL. Không gọi các ca
skip là đã kiểm chứng. Build còn cảnh báo chunk lớn, đặc biệt Rapier.

Log trong phiên làm việc: `/tmp/lite-check-final.log`,
`/tmp/lite-targeted-final.log`, `/tmp/lite-all-e2e-final.log` và
`/tmp/lite-all-e2e.log`. Screenshot/trace nằm trong `test-results/` và có thể
bị lần chạy Playwright kế tiếp thay thế.

Chưa có mobile/controller thật, benchmark whole-run trên máy yếu, heap soak,
playtest/balance hoặc full-suite PASS trên bản cuối. Đây là các gate tiếp theo.

## Hướng dẫn và tạo hình ma — 23/12/2026

Phạm vi kiểm tra bổ sung: hướng dẫn hiện trên màn chuẩn bị, menu Cách chơi
tạm dừng/resume, VI/EN, phím đổi qua Cài đặt, gợi ý theo snapshot, model áo rủ
và pose theo state. Không đổi tuning/seed/custody; không nghiệm thu art final.

- `pnpm lint`, `pnpm typecheck`, kiểm tra Prettier trên các file mã thay đổi,
  `pnpm assets:visual:check` và `pnpm build`: pass. Build còn cảnh báo chunk lớn
  và annotation trong dependency Zod.
- `pnpm test`: 619 Vitest pass, 11 PostgreSQL skip; các Node tool tests pass.
  Lượt đầu sandbox chặn localhost (`EPERM`); lượt chạy lại có quyền mở cổng pass.
- `tests/e2e/lite-game.spec.ts`: 13 pass, gồm quota/extraction thật, touch
  giả lập và recovery. Sau đó đổi regression remap sang thao tác Cài đặt thật;
  chạy riêng regression này cùng `visual-quality.spec.ts`: 3 pass.
- Chromium duyệt model ở Low/Medium/High/Ultra, OS reduced motion, pause,
  viewport hẹp và đổi route; không ghi nhận lỗi renderer trong các ca kiểm tra.

Log phiên: `/tmp/da-hanh-tests.log`, `/tmp/da-hanh-typecheck.log`,
`/tmp/da-hanh-build.log`; ảnh Playwright nằm trong `test-results/` (có thể bị
lần chạy tiếp theo thay thế). Chưa kiểm tra thiết bị thật, FPS/VRAM cả lượt hoặc
playtest thẩm mỹ/người mới. Kết quả này chỉ xác nhận phạm vi thay đổi nêu trên.

### Art pass tiếp theo — DH-ART-SPIRIT-002

Mặt/cowl/tay nhiều khớp, map màu/bump nội bộ, LOD và góc xem cận cảnh được
kiểm tra sau phản hồi thẩm mỹ tiếp theo trong cùng ngày. Lint/boundaries,
typecheck, Prettier cho file mã thay đổi, asset provenance/check và build pass.
Build vẫn có cảnh báo chunk lớn và annotation Zod.

37 test liên quan pass (geometry/material maps, visual presets, GPU pipeline,
GhostSession và LiteSession). Playwright 4 ca pass: cận cảnh pause có hai ảnh
canvas giống nhau, Captured làm model biến mất, Low/Medium/High/Ultra không lỗi
renderer, giảm chuyển động/viewport hẹp/recovery và lượt thu hồi đủ quota rồi
rút Success. Phạm vi thực thi mới không bao gồm toàn bộ server/DB suite.

Log build: `/tmp/da-hanh-spirit-build.log`. Ảnh model Low và truy đuổi trong
`test-results/visual-quality-*/spirit-portrait-*.png`; ảnh review giữ riêng tại
`/tmp/da-hanh-spirit-review-low.png`. Đây là ảnh render engine, không phải concept
thay thế gameplay. Chưa benchmark GPU yếu, chứng nhận thiết bị thật hoặc có
đánh giá mới của người dùng về mức độ đẹp/đáng sợ.

### Ma 2D có hoạt ảnh — DH-ART-SPRITE-001

Thực hiện theo phép chuyển sang 2D phẳng có di chuyển của người dùng. Atlas
RGBA 1254 px do image_gen tích hợp tạo, 4 khung, khoảng 1,12 MB; prompt/PNG và
SHA-256 có trong manifest. Bản 2D dùng cùng pose thế giới/AI, tường vẫn che ma;
đang tải/lỗi ảnh có hình fallback. Một atlas dùng chung, chưa có góc lưng riêng.

Kiểm tra mã: 88 unit tests liên quan (sprite frames/UV, geometry fallback,
LiteSession, GhostSession/GhostSystem) pass. Lint/boundaries, typecheck,
Prettier cho file thay đổi, asset checks (gồm PNG/provenance/hash gate mới) và
build pass; build giữ cảnh báo chunk lớn/annotation Zod.

Hai lượt đầu chạy 17 E2E có 16 pass/1 fail do helper đi bộ. Trace đầu cho thấy
người chơi đi lố đích x=-7 tới x=-11,53 sát tường; lượt sửa đầu còn sai số 0,63 m.
Helper cuối đọc pose cùng snapshot, nhả phím trước đích và dùng những lần nhấn
phím ngắn/cúi để tiếp cận thật. Chạy lại ba ca dùng helper (quota/extraction,
đổi phím và nhặt/rút sớm/replay) đều pass. Không đổi tuning hoặc motor để làm
test qua. Các ca Lite còn lại đã pass trong hai lượt trên; đây không phải tuyên
bố một lượt full-suite toàn repository pass.

Browser decode xác nhận cả bốn cell có alpha thật và phần thân đủ opaque.
Sprite pause giữ ảnh canvas, Captured ẩn, reduced motion giữ cue, đổi Low/High
và lỗi tải ảnh giữ model fallback; regression xưởng gồm các preset và 390 px.
Suite `visual-quality.spec.ts` cuối: 4/4 pass sau khi thêm fallback lúc đang tải.
Ảnh render review: `/tmp/da-hanh-spirit-2d.png`,
`/tmp/da-hanh-spirit-2d-chase.png`. Log build/typecheck:
`/tmp/da-hanh-sprite-build.log`, `/tmp/da-hanh-sprite-types.log`; trace đi lố
được giữ ở `/tmp/da-hanh-sprite-walk-first.zip`.

Chưa kiểm tra thiết bị thật, VRAM/FPS cả lượt hoặc art riêng cho mọi loài.
