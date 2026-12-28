# DA HANH – NIGHTSHIFT ANOMALY

**28/12/2026 — vòng chơi có xác minh và cao trào:** Entry solo 2D yêu cầu gom bằng chứng, giữ đường dây ở điểm riêng của hồ sơ rồi chạy thoát trong 35–45 giây. Linh thể có báo trước và tốc độ đuổi mới; chưa balance bằng playtest người thật. [Luật và phạm vi](docs/MINI_GAME_2D_PRESSURE.md).

**Bản hiện hành 27/12/2026 — mini-game 2D:** điều khiển Mai Khuê trong ga đêm
vẽ tay, gom ba cổ vật, tránh hai ma và rút lui trong ba phút. Có sáu hồ sơ VI/EN trên cùng một ga, 18 manh mối, lựa chọn và ba kết cục;
[nhật ký và luật mở truyện](docs/MINI_GAME_2D_STORY.md). Chưa có campaign nhiều map/co-op. [Luật và phạm vi](docs/MINI_GAME_2D.md),
[ảnh và kiểm chứng](docs/testing/2026-12-27/mini2d.md). Chạy từ repository đã cài dependency:

```sh
pnpm build:lite
pnpm preview:lite --port 4283 --strictPort
```

Mở <http://127.0.0.1:4283>. Bản này chỉ vào game solo, có **Thiết lập** ngay
màn chuẩn bị và trong menu tạm dừng; không cần chạy backend hoặc database.
Artifact là `dist/lite/`: đưa nguyên nội dung thư mục lên static host tại root
domain, hoặc phục vụ bằng `python3 -m http.server 4283 --bind 127.0.0.1 --directory dist/lite`.
Mở qua HTTP, không mở `index.html` bằng `file://`. `pnpm test:e2e:lite` kiểm
production Lite bằng static server riêng, không khởi động Colyseus.
Phạm vi nghiệm thu: Chromium desktop; mobile thật/co-op chưa được nghiệm thu.

`pnpm dev:lite` dùng khi sửa client; `pnpm dev`/`pnpm build` tiếp tục giữ bản
full/dev với bàn trực và các hệ thống cũ. Trong bản MVP, các hash cũ như
`#station`/`#lobby` vẫn mở solo. [Bàn giao và kiểm tra Sprint 2](docs/testing/sprint-02/README.md).

**Sprint 1 — 24/12/2026:** [Báo cáo engineering và QA web](docs/testing/sprint-01/README.md)
ghi benchmark/soak Lite, regression, diagnostics và phần playtest người mới còn
chờ. [Chạy lại phép đo trên bản web](tools/README.md#benchmark-web-lite--sprint-1).

**Kế hoạch hiện hành:** [ưu tiên chuyển 2D](docs/ROADMAP.md) theo yêu cầu mới.
[Sprint 2 — MVP web solo](docs/sprints/SPRINT_02.md) giữ phạm vi bàn giao cũ.
Ưu tiên vòng chơi hoàn chỉnh, sửa lỗi chặn và bàn giao bản web; tối ưu sau.
[Sprint 1](docs/sprints/SPRINT_01.md) giữ kết quả engineering và phần playtest còn chờ.

**Đánh giá định hướng 23/12/2026:** [Dạ Hành theo hướng web lite](docs/WEB_LITE_REASSESSMENT.md)
đối chiếu Tiểu Đội Quậy Ma với code hiện tại: giữ vòng solo nhỏ, đo độ vui/hiệu
năng, tách build Lite rồi tích hợp co-op hai người cùng map trước khi mở lên bốn.
Đây là đề xuất ưu tiên, chưa thay gameplay hoặc triển khai co-op map Lite.

**Bản full/dev:** `/` và `/#lite` mở mini-game 2D; `/#lite3d` giữ bản kho 3D cũ. Chọn **Về bàn trực** (`/#station`) để truy cập các hệ
thống/công cụ cũ; nút **Vào ca trực** quay lại lượt solo. Lượt chơi 3D cũ có kit/seed,
khám phá kho 3D, ba loại cổ vật/túi
giới hạn, một linh thể có LOS/tiếng động/đòn báo trước, cover/hiding và rút lui
về kết quả/replay. [Thiết kế, module và giới hạn](docs/LITE_GAMEPLAY.md).
Đây là profile solo độc lập, chưa cấp tiến trình online hoặc chứng nhận mobile.
Config drift gate 3D: `pnpm content:lite:check`; 2D: `pnpm content:mini2d:check`.

**Security 16/12/2026:** [Audit và remediation](docs/SECURITY_REMEDIATION_REPORT.md),
[threat model](docs/SECURITY_THREAT_MODEL.md), [checklist](docs/SECURITY_CHECKLIST.md) và
[privacy/retention](docs/SECURITY_PRIVACY.md) bổ sung protocol v4, server mute/block,
report giới hạn, lobby moderation, default communication off, nickname opt-in,
account deletion và hardening authority/settlement. Capture/Inventory/Diagnostics
và standalone `mission` chỉ đăng ký development/test; `nightshift` vẫn settlement
trong bộ nhớ. Chưa nghiệm thu public production, durable co-op hoặc M1/M2/M3.

Story & Game Modes: mở `/#story` để chơi sáu chương, chọn bảy chế độ và đọc lại
hồ sơ Việt/Anh. [Phạm vi, luật thưởng và save](docs/STORY_GAME_MODES_SYSTEM.md).
Campaign hiện dùng bản đồ node; Story lưu solo, các mode khác có room Colyseus.

**Runtime 11/12/2026 — Network synchronization:** [Contract](docs/MULTIPLAYER_SYSTEM.md)
bổ sung movement/rotation/animation trong buồng 3D theo node nhiệm vụ, Ghost AI,
Anomaly và world replication authoritative. Có prediction/reconciliation, input sequence
và pose epoch, delta/keyframe/resync, interpolation, interest radius và Debug Overlay.
Kiểm thử mạng seeded với 4 peers, RTT tới 400 ms và application loss tới 10%.
Chưa ghép map Ga tàu số 0/Rapier sandbox hoặc durable settlement; không hoàn tất
M1/M2/M3. Các ghi chú runtime cũ bên dưới là lịch sử trước bổ sung này.

**Runtime 10/12/2026 — Multiplayer rooms:** [Contract triển khai](docs/MULTIPLAYER_SYSTEM.md)
đã có guest authentication, room/session 1–4 người, public/private, mã mời,
ready/role/equipment, countdown, reconnect và lifecycle Waiting → Preparing →
Loading → Playing → Extracting → Results → Closed. UI `/#lobby` dùng server
Colyseus thật và MissionSystem trên bản đồ node. Tuning `multiplayerRuntime`
thay proposal lobby/network trong phạm vi này; chưa mission 3D/Rapier co-op,
account login, Redis multi-process hoặc durable settlement cho room mới.
Không đánh dấu M1/M2/M3 hoàn tất.

**Runtime 10/12/2026 — Economy & Persistence:** [Contract triển khai](docs/ECONOMY_PERSISTENCE_SYSTEM.md)
có bốn resource balances, Artifact Collections, Shop/Crafting/Upgrade/Collection UI,
ledger idempotent, IndexedDB solo với migration/backup/recovery và PostgreSQL
server-side tùy chọn qua DATABASE_URL. Guest capability do server cấp; settlement
roster atomic, journal/retry và row locking. Tuning `economy.default.json` thay
proposal economy trong phạm vi kho tiếp vận. Ngân sách Character/Base và loadout
cũ vẫn độc lập; chưa persistent XP/skills online hoặc hoàn tất M3. Các ghi chú
runtime cũ bên dưới mô tả hiện trạng tại ngày viết và được cập nhật bởi mục này.

**Runtime 09/12/2026:** [Character & Progression System](docs/CHARACTER_PROGRESSION_SYSTEM.md)
đã nối Mission Operations: Trinh sát, Kỹ thuật viên, Nhà nghiên cứu, Người vận
chuyển; XP/level, research rank, mastery, achievement, unlock, skill upgrade và
respec, UI VI/EN, save solo có version và server-owned room-session profiles.
Tuning `cfg.charactersRuntime` / `config/characters.*` là nguồn runtime. Nghề,
skill và công thức progression của proposal cũ bên dưới được lưu làm lịch sử,
không ghi đè runtime này. Chưa account/DB hoặc nối mission 3D; chưa playtest balance.

**Cập nhật 08/12/2026:** [Mission & Extraction runtime](docs/MISSION_SYSTEM.md) đã có
board chơi được tại `/#missions`, tám loại nhiệm vụ, năm dạng objective,
extraction/rescue/reconnect, UI VI/EN và settlement idempotent trong bộ nhớ.
Solo và Colyseus dùng cùng core; chưa nối thế giới 3D/physics/inventory labs
hoặc tài khoản/DB bền vững. Đây chưa là gate hoàn tất M1/M2/M3.

**Dạ Hành – Hồ sơ dị giới** là dự án game web 3D co-op horror extraction
cho 1–4 người, mang bối cảnh Việt Nam hư cấu năm 2042. Thành viên Trạm Điều
Tra Số 13 khám phá địa điểm dị thường, thu hồi cổ vật, thu phục linh thể bằng
cộng hưởng và tìm đường rút lui.

**Hiện trạng:** pnpm monorepo đã có client React/Vite, server Colyseus, năm
package, kiểm tra kiến trúc, TypeScript strict, lint/format, tests, CI và Docker
dev. Client có [Design System nguyên bản](docs/DESIGN_SYSTEM.md): tokens, 15
component, 10 màn hình UI prototype, VI/EN, settings lưu cục bộ và input menu
keyboard/touch/standard gamepad. Kiểm tra health vẫn dùng server thật.
Server có `/health`, phòng `diagnostics` ở development/test và room capture
authoritative `resonance-capture`.
Đã có [sandbox engine 3D M0](docs/ENGINE_FOUNDATION.md): phòng/hành lang, capsule
va chạm Rapier, cửa tương tác, pickup/end, desktop/touch input và debug. Vào bằng
nút **Vào prototype 3D** trên Bàn trực. Chưa có vòng nhiệm vụ hoặc persistence;
co-op hiện giới hạn trong capture lab dưới đây.
GDD v0.1 và balance/content vẫn là đề xuất chưa playtest; M0 chưa hoàn tất.

Đã có [Map System — Ga tàu số 0](docs/MAP_SYSTEM.md): modular templates,
seeded generation, validator, navigation và viewer 2D/3D. Mở **Kiểm định bản đồ**
để tái tạo seed, xem spawn/đường đi/collider và xuất JSON. Đây là công cụ map
blockout; loot/ghost/event/extraction chưa nối vào vòng gameplay.

Đã có [Ghost AI System](docs/GHOST_AI_SYSTEM.md): sáu loài, FSM + Utility AI,
perception/navigation/safe spawn và capture gate. Mở **Kiểm định linh thể**
hoặc `/#ghosts` để thử solo, xem debug và 2D/3D. Chưa nối full mission/co-op.

Đã có [Resonance Capture System](docs/RESONANCE_CAPTURE_SYSTEM.md): bảy bước,
năm mini-game, độ khó data-driven, Hộp Lưu Ảnh, feedback/accessibility Việt/Anh,
solo và phòng Colyseus thực 1–4 người. Mở **Thu phục cộng hưởng** hoặc `/#capture`;
tạo phòng rồi nhập mã từ client khác trước khi start. Đây là buồng kiểm định
stationary, chưa nối mission map/AI/extraction hoặc cấp tiến trình tài khoản.
Tuning/schema tại `docs/design/config/capture.*`; `pnpm content:capture:check`
kiểm drift so với runtime JSON.

Đã có [Anomaly System](docs/ANOMALY_SYSTEM.md): meter 0–100 với 100 kết thúc
chu kỳ, seeded director, tám event và HUD Việt/Anh. Mở **Kiểm định dị biến**
hoặc `/#anomaly` để thử môi trường graph solo, cooldown/budget/concurrency và
safety; meter cũng nối Artifact/Ghost Lab. Chưa nối collider map 3D hoặc room
anomaly online. Tuning `packages/content/src/anomaly.default.json`; chạy
`pnpm content:anomaly:sync` sau khi sửa, `pnpm content:anomaly:check` kiểm drift.

## Cấu trúc workspace

```text
apps/client/          React + Vite; composition root, networking, i18n, UI store
apps/server/          Node.js + Colyseus; health, diagnostics, authoritative capture room
packages/game-core/   Fixed timestep, registry, sandbox simulation; không React/DOM
packages/shared/      Types, constants, errors và structured logger
packages/protocol/    Versioned network messages và Zod schemas
packages/content/     Validated simulation defaults và scene/tuning sandbox
packages/ui/          Reusable presentation components, React peer dependency
docs/                 Kiến trúc, GDD, roadmap và đặc tả
assets/               Manifest provenance của hình vẽ SVG/CSS nội bộ
tools/                Boundary checker, clean script, Docker dev, asset policy
tests/e2e/            Playwright: health, UI flows, focus, touch, input, responsive
```

## Cài đặt

Yêu cầu Node.js **22.12+ trong dòng 22**, pnpm **10.33.0** (pin tại
`packageManager`), Git. Có thể dùng `nvm use` theo `.nvmrc`.

```sh
corepack enable
corepack prepare pnpm@10.33.0 --activate
pnpm install --frozen-lockfile
cp apps/client/.env.example apps/client/.env
cp apps/server/.env.example apps/server/.env
```

Các giá trị mặc định chạy local được ngay cả khi chưa tạo `.env`. `pnpm install`
kích hoạt Husky; pre-commit chạy format/lint, pre-push chạy typecheck/test/build.
CI và Docker dùng `HUSKY=0`. Không cần PostgreSQL/Redis cho nền tảng này.
`msgpackr-extract` là native acceleration tùy chọn; build script bị chặn có chủ
đích, codec JavaScript vẫn hoạt động. Chỉ `esbuild` được phép chạy install script.

## Development

```sh
pnpm dev
```

- Client: <http://localhost:5173>.
- Health server: <http://localhost:2567/health>.
- Giữ terminal chạy `pnpm dev` mở trong lúc chơi. Nếu báo `Port 5173 is already
in use`, kiểm tra phiên dev đã mở: dùng link của phiên đó hoặc Ctrl+C tại
  terminal cũ rồi chạy lại. Một Vite chạy riêng cũng chiếm cùng cổng và khiến
  lệnh dev toàn workspace thoát; không cần cài lại dependencies cho lỗi này.
- Build runtime trước, sau đó chạy TypeScript watch, Vite HMR và Node watch.
  Dependency ở `packages/*` được build theo project references; Node theo dõi
  output JavaScript đã import. Dừng cả ba tiến trình bằng Ctrl+C.
- Nếu chạy riêng: `pnpm build:runtime`, sau đó
  `pnpm --filter @da-hanh/client dev` hoặc `pnpm --filter @da-hanh/server dev`.
  Dùng `pnpm dev` để có watch cho shared packages.
- App alias `@/` trỏ tới `apps/client/src`; cross-package imports dùng
  `@da-hanh/*` qua pnpm `workspace:*`, ESM exports và declaration files.
  Không import sâu vào `src`/`dist` của package khác.

`apps/client/.env`: `VITE_SERVER_URL` là HTTP(S) origin của server,
`VITE_LOG_LEVEL` là debug/info/warn/error. **Mọi `VITE_*` đều công khai trong
bundle**; không đặt secret ở đây. Thay đổi biến Vite cần restart/rebuild.

`apps/server/.env`: `HOST` mặc định `127.0.0.1`, `PORT` mặc định `2567`,
`NODE_ENV` là development/test/production, `LOG_LEVEL` là debug/info/warn/error.
Chạy qua workspace scripts để dotenv đọc đúng thư mục app. Biến môi trường
process ưu tiên hơn `.env`. Cấu hình sai làm bootstrap thất bại; port sai không
được tự đổi âm thầm. Chưa khai báo DB/Redis URL vì chưa có adapter sử dụng.

Logging của ứng dụng xuất JSON theo scope/event/level; platform thêm timestamp. Logger dùng
chung lọc level và che các field credential theo tên. Chỉ log metadata có chủ
đích, không truyền raw payload/secret/message lỗi dịch vụ vào log. React error
boundary xử lý lỗi render; bootstrap và network có đường báo lỗi riêng.
Server xử lý SIGINT/SIGTERM và lỗi process bằng graceful shutdown có deadline.

## Kiểm tra

[Test matrix](docs/TEST_MATRIX.md) bao phủ 16 module, tám loại kiểm thử và edge
cases; [báo cáo QA 16/12/2026](docs/QA_REPORT.md) ghi kết quả thực chạy, lỗi đã
tái hiện/sửa và giới hạn chưa kiểm chứng.

```sh
pnpm check           # format, lint + architecture, typecheck, Vitest, production build
pnpm test:watch      # Vitest watch; chạy pnpm dev cùng lúc nếu sửa shared packages
pnpm exec playwright install chromium
pnpm test:e2e        # production client preview + server thật, dùng port 4173/2567
pnpm test:e2e:dev    # Vite dev trên port 5180: Web Lite với URL metrics bị chặn
```

Nếu Web Lite báo `Failed to fetch dynamically imported module` kèm
`ERR_BLOCKED_BY_CLIENT`, kiểm tra request nào bị tiện ích trình duyệt chặn.
Module quan sát frame nội bộ dùng tên `frame-observations.ts` để tránh URL
`metrics.ts` bị nhận nhầm là tracking trong Vite dev. Chẩn đoán vẫn chỉ bật
bằng `?perf`, lưu trong bộ nhớ và không gửi dữ liệu ra mạng. Test dev mô phỏng
chặn URL `metrics` và kiểm tra lượt 3D khởi động khi bật/tắt chẩn đoán.

E2E cần hai port trống và `VITE_SERVER_URL` trỏ tới server local. Khi dùng cấu
hình client khác, chạy `VITE_SERVER_URL=http://127.0.0.1:2567 pnpm test:e2e`.
`pnpm lint` kiểm tra đồ thị package và các layer client; game-core biên dịch với
`lib: [ES2022]`, `types: []`, không có DOM/Node. Tests gồm timestep độc lập FPS,
catch-up cap, schema chống field giả/version sai, env, logging và HTTP/WebSocket
Colyseus thật; UI tests có touch/gamepad emulation và layout 390/768/1440px.
Chưa đo hiệu năng gameplay, thử tay cầm hoặc thiết bị cảm ứng thật.

Các tài liệu thiết kế có sẵn trong `docs/design`, GDD, brief và originality được
giữ nguyên định dạng qua `.prettierignore`; mã/cấu hình và tài liệu kiến trúc mới
được kiểm tra bằng Prettier.

Các lệnh riêng: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm format:check`,
`pnpm format`, `pnpm build`. `pnpm clean` xóa output/build cache của workspace.
GitHub Actions chạy cùng kiểm tra, Chromium E2E và build/smoke Docker Compose.

## Production build

```sh
pnpm build
NODE_ENV=production pnpm --filter @da-hanh/server start
pnpm --filter @da-hanh/client preview  # chỉ kiểm tra output tại local
```

Client output: `apps/client/dist` (phục vụ bằng static hosting/Nginx).
Server output: `apps/server/dist`; package output: `packages/*/dist` có `.js`,
`.d.ts` và source maps. Lệnh build dùng thứ tự dependency của TypeScript
project references; không cần bundler hoặc alias rewrite cho Node.

Đặt `VITE_SERVER_URL` công khai chính xác **trước khi build** client. Với server,
đặt `HOST=0.0.0.0` nếu chạy sau proxy/container, chọn `PORT`, `NODE_ENV=production`
và `LOG_LEVEL` ở runtime. Diagnostic room không được đăng ký trong production.
Để chạy Node output, giữ các workspace manifests, node_modules và output của
các package mà server phụ thuộc; không chỉ copy riêng `apps/server/dist`.

Đây là build nền tảng, chưa phải cấu hình production gameplay. Authentication,
rate limit HTTP, TLS/reverse proxy WebSocket, persistence/migrations và scale
nhiều server sẽ triển khai khi có tính năng tương ứng. Docker hiện dành cho dev.

## Docker development

Yêu cầu Docker Engine/Desktop đang chạy và Docker Compose **2.22+** hỗ trợ watch.

```sh
docker compose config --quiet
docker compose up --build --watch
# Hoặc chạy nền không watch:
docker compose up --build -d --wait
docker compose logs -f
docker compose down --volumes
```

Container chạy cả Vite và Colyseus, chỉ publish port trên loopback máy host.
Compose watch đồng bộ source, TypeScript build output tự cập nhật; pnpm lockfile
thay đổi sẽ rebuild image. Thay đổi app config/tsconfig/Dockerfile nên chạy lại
`docker compose up --build --watch`. Dependencies/output ở trong image, không
mount node_modules của macOS vào Linux. Server healthcheck chỉ xác nhận HTTP;
CI kiểm tra thêm Vite. Không có container PostgreSQL/Redis giả.

## Tài liệu dự án

- [Nền tảng engine 3D M0](docs/ENGINE_FOUNDATION.md)
- [Design System và component contracts](docs/DESIGN_SYSTEM.md)
- [Brief sản phẩm](docs/PRODUCT_BRIEF.md)
- [Game Design Document v0.1](docs/game-design-document.md)
- [Đặc tả hệ thống và acceptance matrix](docs/design/README.md)
- [Dữ liệu balance đề xuất](docs/design/config/balance.default.json)
- [Quy ước làm việc và ngữ cảnh cho coding agent](AGENTS.md)
- [Kiến trúc mục tiêu](docs/ARCHITECTURE.md)
- [Lộ trình và điều kiện nghiệm thu](docs/roadmap.md)
- [Hồ sơ nguyên bản và quy tắc provenance](docs/ORIGINALITY.md)
- [Manifest giấy phép tài sản](assets/licenses.json)

## Hướng triển khai

Ưu tiên nền tảng kỹ thuật và prototype single-player có vòng chơi khép kín,
sau đó mới triển khai co-op authoritative, persistence và nội dung mở rộng.
P0 nghiệm thu prototype solo; P1 là MVP co-op; P2 là mở rộng sau MVP. Giai
đoạn GDD chỉ tạo tài liệu/dữ liệu thiết kế, không triển khai gameplay.

Stack đã chọn: React, TypeScript strict, Vite, Three.js, React Three Fiber,
Drei, Rapier, Zustand, Colyseus/WebSocket, Node.js, PostgreSQL, Redis,
Vitest, Playwright, Docker và Nginx. UI dùng CSS Modules hoặc CSS thuần
với design tokens; hỗ trợ vi/en, desktop/tablet/mobile và accessibility settings.

Chỉ tham khảo ở cấp độ thể loại; sử dụng thiết kế nguyên bản và tài sản có
nguồn gốc, quyền sử dụng rõ ràng.

Artifact lab: chọn **Hồ sơ cổ vật** tại trạm hoặc mở `/#artifacts`. Có 30 mẫu,
9 behavior, Codex local và extraction cargo; xem [contract và phạm vi](docs/ARTIFACT_SYSTEM.md).
Cân bằng trong `packages/content/src/artifacts.default.json`, rồi chạy
`pnpm content:artifacts:sync`; `pnpm content:artifacts:check` kiểm tra mirror/schema.

## Performance audit

Xem [báo cáo baseline/before-after](docs/PERFORMANCE_AUDIT.md). Sau `pnpm build`,
chạy server và client preview, rồi dùng `pnpm perf:audit --phase=local --seconds=30`.
`pnpm perf:soak --phase=local --rounds=30` đo lifecycle nhiều phiên;
`pnpm perf:simulation local` đo simulation server riêng. Kết quả ghi vào
`docs/performance/`. Lệnh pnpm mặc định dùng full Chromium headless mới; luôn kiểm tra renderer trong JSON, dùng `--channel=shell` để lặp chế độ SwiftShader nếu phù hợp môi trường. Benchmark và test/build nên chạy riêng, không đồng thời.
Bốn graphics presets có sẵn; adaptive resolution là tùy chọn ở thiết lập hiển thị.
Các mục tiêu 60 FPS desktop / 30 FPS mobile chưa phải kết quả đã đạt.
