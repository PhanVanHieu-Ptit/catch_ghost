# Tools và asset pipeline

- `sync-lite-config.mjs`: sinh/kiểm `docs/design/config/lite.*` từ profile runtime;
  `pnpm content:lite:sync` / `pnpm content:lite:check`. Schema kiểm runtime IDs,
  giới hạn navigation và quota khả thi theo cả slot/kg của từng kit.

- `check-boundaries.mjs`: kiểm tra manifest/import graph và layer imports qua AST
  TypeScript, chạy cùng ESLint. Resolve runtime source imports/re-exports/literal
  dynamic imports và báo strongly connected components; bỏ erased type-only edges.
  Kiểm thêm world/runtime/contract seams. Logic đồ thị có Node tests trong `pnpm test`.
  Cập nhật allowlist khi có ADR thay đổi ranh giới.
- `clean.mjs`: chỉ xóa dist và tsbuildinfo của bảy project có output.
- `docker/Dockerfile.dev`: môi trường pnpm/Node Linux cho Compose dev/watch.

Chưa có media asset, model optimizer, texture/audio conversion hoặc manifest
loader. Không tạo pipeline rỗng hoặc đưa asset bên ngoài vào source để minh họa.
Khi bắt đầu nhập asset, làm theo `docs/ORIGINALITY.md`, ghi nguồn/tác giả/giấy
phép/attribution/chỉnh sửa vào `assets/licenses.json`, giữ bản gốc và output có
version; thêm converter có input/output rõ ràng và kiểm tra license trước build.
Dependency phần mềm được khóa bằng pnpm lockfile, không đưa vào manifest media.

`sync-ghost-config.mjs` sinh/kiểm tra `docs/design/config/ghosts.*` từ runtime
catalog/schema; dùng `pnpm content:ghosts:sync` hoặc `pnpm content:ghosts:check`.
Semantic cross-field validation chạy bằng runtime schema trước khi sinh JSON.

`sync-anomaly-config.mjs` sinh/kiểm tra `docs/design/config/anomaly.*`,
`anomaly-site.*`, đồng bộ `balance.anomaly` và schema reference từ runtime
Zod/catalog. Dùng `pnpm content:anomaly:sync` hoặc `pnpm content:anomaly:check`;
check chạy cùng `pnpm check` trong CI. Schema JSON không thay cross-field
validation và graph/physics safety trong runtime.

`sync-mission-config.mjs` sinh/kiểm tra `config/missions.*`, đồng bộ
`balance.missionsRuntime` và content runtime metadata. Dùng
`pnpm content:missions:sync` / `pnpm content:missions:check`; check thuộc CI.
Không ghi đè mission/extraction/economy proposal cũ bằng tuning board mới.

Character tuning: `pnpm content:characters:sync` cập nhật config/schema/aggregate;
`pnpm content:characters:check` kiểm drift trong `pnpm check`. Nguồn và giới hạn
tại [Character & Progression](../docs/CHARACTER_PROGRESSION_SYSTEM.md).

Expansion content: `pnpm content:packs:check` kiểm schema snapshot, tổng mục tiêu,
reference/dependency closure, asset/provenance và tám blockout seeded mỗi map.
`node tools/validate-content-packs.mjs --through pack-03-endless-market` kiểm prefix.
`pnpm test:content` chạy regression dữ liệu/rules/filesystem; `pnpm content:packs:sync`
cập nhật JSON schema khi sửa schema có chủ đích. Gate đầy đủ nằm trong `pnpm check`.
Contract và giới hạn integration: [Content packs](../docs/CONTENT_PACKS.md).

## Visual assets — 14/12/2026

Ghi chú chưa có model pipeline phía trên là hiện trạng cũ. Nay có
`pnpm assets:visual:build/check`: tạo đèn GLB và glTF + buffer low LOD với
vertex irradiance bake, copy Basis JS/WASM từ Three.js đã khóa, publish
manifest/credits và kiểm tra provenance/usage status. CLI kiểm byte tái tạo,
GLB parse/COLOR_0/bounds và LOD ranges. Runtime KTX2/Meshopt nằm ở ModelPipeline;
chưa có batch texture encoder hoặc production model optimizer. Xem
[contract đầy đủ](../docs/VISUAL_DIRECTION.md).

## Performance

- `performance-audit.mjs`: Chromium production scenes, CDP CPU/heap/WebSocket,
  opt-in renderer/physics/AI metrics qua `?perf`; `--channel=chromium` để dùng full Chromium headless mới; `--headed=true` để thử có cửa sổ. Luôn xem renderer trong JSON.
- `performance-soak.mjs`: vào/ra prototype hoặc `--scene=lite` nhiều lần trong cùng trang, GC sau
  cleanup, theo dõi heap/DOM/listeners/resources; `--snapshots=true` lưu heap
  snapshots cục bộ trong `/private/tmp`, không commit blob.
- `apps/server/tools/performance-simulation.mjs`: active authority fixed ticks
  cho roster 1/4 người, tách AI và snapshot time. Chạy qua `pnpm perf:simulation`.
- `performance-report.mjs`: tổng hợp raw baseline/render/final JSON vào
  `docs/PERFORMANCE_AUDIT.md`; chỉ chạy khi các lượt đo cần thiết đã có.

Không có timer GPU thì ghi unavailable; texture byte estimate không phải VRAM.
Emulation cảm ứng không thay đo mobile thật; chi tiết phương pháp và giới hạn ở
[báo cáo](../docs/PERFORMANCE_AUDIT.md). Công cụ không đổi rules hoặc nhịp networking.

### Benchmark Web Lite — Sprint 1

Build trước, chạy fixture HTTP riêng trong một terminal:

```sh
pnpm build
pnpm perf:serve
```

Fixture chỉ phục vụ `apps/client/dist` tại `127.0.0.1:4183`, gzip cho nội dung
phù hợp, HTML không cache và asset cache 24 giờ. Có test kiểm byte/cache/path.
Không phải backend, deployment hoặc máy chủ public; không cần Colyseus cho Lite.

Trong terminal khác, chạy từng phép đo riêng để tránh tranh tài nguyên:

```sh
pnpm perf:audit --scenes=lite,main --qualities=low --url=http://127.0.0.1:4183 --phase=lite-startup --startup-runs=5 --seconds=2
pnpm perf:audit --scenes=lite --qualities=low --url=http://127.0.0.1:4183 --phase=lite-deadline --startup-runs=1 --scenario=deadline --seconds=250
pnpm perf:audit --scenes=lite --qualities=low --url=http://127.0.0.1:4183 --phase=lite-quota --startup-runs=1 --scenario=quota --seconds=2
pnpm perf:soak --scene=lite --url=http://127.0.0.1:4183 --phase=lite-replay --rounds=10 --audio=true
```

- Đầu ra: `docs/performance/<phase>.json` hoặc `<phase>-soak.json`. Chọn phase
  mới để giữ baseline cũ. Format JSON trước `pnpm check`; không chạy legacy
  `perf:report` để gộp Lite vì report đó chỉ tổng hợp bộ audit năm 2026 cũ.
- `--startup-runs=5` tạo năm context mới/cache lạnh, mỗi context có một lần
  reload cache ấm. Ghi navigation → chuẩn bị → bấm bắt đầu → PLAYING/canvas/
  hai frame quan sát được. Thời gian gồm thao tác chuẩn bị của automation;
  `startToPlayableMs` tách riêng thời gian sau nút bắt đầu.
- Request ledger ghi bytes truyền CDP, body giải nén, cache/header và request
  còn tải tại playable; `settledTransfer` sau `networkidle` ghi phần tải tiếp.
  `networkIdleMs` bao gồm khoảng yên 500 ms, không phải thời điểm decode ảnh.
  So budget truyền tải chỉ khi `compressionObserved` là true. Không cộng dist
  thay bytes người chơi tải; encoded CDP không bao gồm toàn bộ overhead TCP/TLS.
- Mạng mặc định: download/upload 10 Mbps, latency 80 ms qua CDP. Đổi bằng
  `--mbps`/`--latency-ms`. Phân vị startup/frame dùng nearest-rank, có mẫu thô;
  năm mẫu/cache mode mang tính thăm dò, không là chứng nhận p75 production.
- `--scenario=withdraw` mặc định: chờ `--seconds`, đi bộ nhặt món onboarding
  rồi rút sớm thật. `quota` dùng route đã biết của seed `browser-lite-13` để
  thu 80 điểm/rút Success, không dùng với seed tùy ý. `deadline` chờ Timeout
  thật 240 giây tại khu vào; đây là whole-clock idle, không là route chiến đấu.
- `--seed`/`--kit=carrier|quiet` dùng được cho withdraw/deadline. Cùng kit/seed/
  quality/network khi so trước/sau. Không teleport, tăng tốc clock, bỏ ma hoặc
  sửa custody để đo. Soak chạy warm-up riêng rồi mười lượt nhặt/rút/replay;
  kiểm HP/túi sạch và không còn canvas/session/GPU counters sau kết quả.
- rAF samples bao trùm khoảng đo, có cả tương tác công cụ và chuyển kết quả.
  Metrics renderer/physics trong `observations` là cửa sổ gần nhất tối đa 1.800
  mẫu của diagnostics, không phải phân vị cả lượt. `liteRulesMs` gồm luật core
  và AI; không gán toàn bộ số này thành chi phí AI riêng.
- `sourceTextureBytesEstimate` tính cả Mesh và Sprite dùng chung texture, loại
  render targets. Cleanup xóa gauge GPU/session hiện hành; các số này không đo
  VRAM. Soak ghi heap sau GC, listeners/DOM/audio và không giấu lỗi/thiếu mẫu.
- Chromium ghi renderer thật trong báo cáo, có `--headed=true` để đo có cửa sổ.
  Viewport `--mobile=true` vẫn là emulation; không thay chứng nhận thiết bị thật.
- Profile Lite hiện ép Low/adaptive on trong `LiteScene`, kể cả khi preference
  global là High hoặc adaptive off. Metadata preference là yêu cầu; đọc DPR
  thực trong gauges và ghi cap profile khi so sánh. Không gọi đây là phép đo
  Lite High/Ultra hoặc locked DPR chỉ từ flag CLI.

Tham chiếu API: [Playwright CDPSession](https://playwright.dev/docs/api/class-cdpsession)
và [Chrome DevTools Network](https://chromedevtools.github.io/devtools-protocol/tot/Network/).
