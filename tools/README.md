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
- `performance-soak.mjs`: vào/ra prototype nhiều lần trong cùng trang, GC sau
  cleanup, theo dõi heap/DOM/listeners/resources; `--snapshots=true` lưu heap
  snapshots cục bộ trong `/private/tmp`, không commit blob.
- `apps/server/tools/performance-simulation.mjs`: active authority fixed ticks
  cho roster 1/4 người, tách AI và snapshot time. Chạy qua `pnpm perf:simulation`.
- `performance-report.mjs`: tổng hợp raw baseline/render/final JSON vào
  `docs/PERFORMANCE_AUDIT.md`; chỉ chạy khi các lượt đo cần thiết đã có.

Không có timer GPU thì ghi unavailable; texture byte estimate không phải VRAM.
Emulation cảm ứng không thay đo mobile thật; chi tiết phương pháp và giới hạn ở
[báo cáo](../docs/PERFORMANCE_AUDIT.md). Công cụ không đổi rules hoặc nhịp networking.
