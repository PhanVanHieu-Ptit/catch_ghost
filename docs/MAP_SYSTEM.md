# Map System — Ga tàu số 0

Ngày: **03/12/2026**. Theo yêu cầu mới, **Ga tàu số 0** là kit đầu tiên,
thay lựa chọn Bến Sương trong đề xuất GDD v0.1. Đây là map blockout có thể
sinh/kiểm định và xem 2D/3D; chưa nối vào vòng nhiệm vụ, AI, capture hoặc rewards.
Sandbox **Vào prototype 3D** vẫn là buồng kiểm định engine riêng.

## Chạy và tái tạo

Chạy `pnpm dev`, chọn **Kiểm định bản đồ** trên Bàn trực. Nhập seed và chọn
**Tái tạo từ seed**, hoặc **Seed mới**. Chọn phòng từ danh sách để xem template,
rotation, tọa độ và socket được dùng. Các lớp Navigation, Điểm sinh, Va chạm và
Đường tới extraction có thể bật/tắt. Chế độ 3D hỗ trợ orbit/zoom/pan bằng Drei;
2D và danh sách phòng có thể dùng khi không có WebGL. Nội dung hỗ trợ VI/EN.

**Liên kết tái tạo** mang seed, algorithm version, kit ID và kit version:

```text
/#map=ca-dem-13&algorithm=1&kit=station-zero&version=1.0.0
```

Mở liên kết hoặc reload sẽ sinh lại cùng bản đồ. **Tải dữ liệu JSON** xuất map
và báo cáo validator. Seed chấp nhận 1–128 UTF-16 code units, không toàn khoảng
trắng; giữ nguyên dấu, khoảng trắng bên trong và phân biệt chữ hoa/thường.
Không tự dùng seed/version mới khi mở liên kết cũ không tương thích; viewer
báo lỗi và cho nhập lại seed. FNV-1a hash phục vụ debug, không là chữ ký bảo mật.

## Module và contracts

| Module                                         | Vai trò                                                                                                                                               |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/shared/src/map.ts`                   | RoomDefinition, DoorConnector, SpawnPoint, LootSpawn, GhostSpawn, ExtractionPoint, NavigationGraph, EnvironmentEvent, MapSeed, MapKit và GeneratedMap |
| `packages/content/src/maps.ts`                 | Zod boundary cho kit JSON; export `stationZeroKit`, `parseMapKit`, `mapKitSchema`                                                                     |
| `packages/content/src/station-zero.json`       | Kit 18 template: hai variant cho mỗi khu vực, sockets, props, content tables và tuning                                                                |
| `packages/game-core/src/map/`                  | PRNG streams, generator, geometry, navigation và MapValidator; không có React/DOM/Three/Rapier                                                        |
| `apps/client/src/physics/MapCollisionWorld.ts` | Adapter tạo Rapier colliders từ output và sweep footprint; preload qua `preloadPhysics()`, caller gọi `dispose()`                                     |
| `apps/client/src/rendering/MapPreview.tsx`     | Cảnh R3F chỉ đọc, dùng chính collider geometry được kiểm định, demand rendering, không simulation                                                     |
| `apps/client/src/app/MapDebugViewer.tsx`       | Composition root của công cụ debug, seed/link/export và kết nối presentation                                                                          |

Core API qua public package exports:

```ts
import { stationZeroKit } from '@da-hanh/content';
import { generateMap, MapValidator, findNavigationPath } from '@da-hanh/game-core';

const map = generateMap(stationZeroKit, 'ca-dem-13');
const sameMap = generateMap(stationZeroKit, map.seed);
const report = new MapValidator(stationZeroKit).validate(map);
const route = findNavigationPath(map.navigation, map.playerSpawn.id, map.extraction.id);
```

Đơn vị mét, tọa độ ground plane X/Z, Y lên. Rotation là 0–3 quarter turns,
clockwise khi nhìn mặt bằng với north = -Z. `DoorConnector.offset` nằm trên
trục X local cho north/south, Z local cho east/west. Portal phải trùng world
position, hướng đối nhau, cùng profile, width và height. Chỉ portal được nối
mới cắt tường; mọi portal còn lại được bịt. Graph navigation là vô hướng,
node ở tâm phòng, portal và socket được dùng; Dijkstra trả shortest path theo mét.

## Pipeline và tuning hiện tại

1. Validate cấu trúc kit, references, dimensions, bounds, rotations, sockets và
   tuning trước sinh. Kiểm tra version seed trước tạo candidate.
2. Dùng stream `layout` để tăng connected grid từ entry; cây nối bảo đảm đường
   đi, thêm adjacency edges để có loop. Chọn extraction ở cell có shortest hop
   xa nhất, xáo các khu vực còn lại, chọn template và rotation từ dữ liệu.
3. Dùng streams `loot`, `ghost`, `ambient` riêng để chọn sockets/content. Không
   overlap reserved footprints; ghost/event tránh spawn-safe radius. Đổi lựa
   chọn bảng âm cảnh không tiêu RNG của layout hoặc loot/ghost.
4. Xây cùng bộ boxes cho floors, walls/lintels và authored obstacles; xây nav
   graph. Kiểm định toàn bộ trước trả output.
5. Fail thì deterministic next attempt, tối đa 20. Hết cap dùng compact-grid
   fallback với cùng nội dung/tuning, vẫn phải validate. Fail fallback ném
   `MapGenerationError` kèm seed/report; caller không được tạo session/timer hay
   commit consumables. Chưa có mission state machine để thực thi SystemAbort.

Mỗi map có đúng chín khu vực: sảnh, bán vé, chờ, hành lý, điều hành, sân ga,
hầm kỹ thuật, bí mật và extraction. Cả khu bí mật hiện reachable, chưa có khóa
hoặc cơ chế khám phá. Template là blockout một tầng 12 × 12 m, tường 3.2 m,
portal 2.4 × 2.8 m. Mỗi kit có footprint vuông đồng nhất, không hỗ trợ mesh
synthesis, phòng không vuông hoặc multi-floor trong algorithm v1.

Baseline kỹ thuật: ít nhất một loop; entry → extraction ít nhất ba cạnh phòng;
3–8 loot sockets, một ghost socket, hai non-blocking event sockets; event có
timestamp 15–120 giây. Agent radius 0.35 m/height 1.8 m; cargo footprint 1.4 m;
clearance 0.1 m; spawn-safe radius 8 m. Baseline có bản đối chiếu tại
`design/config/map-generation.default.json`; JSON Schema đầy đủ của kit tại
`design/config/map-kit.schema.json`. Đây là tuning kỹ thuật, chưa playtest,
không thay `cfg.map` mission budget/evidence/quota của đề xuất GDD.

## Validator bảo đảm gì

- Đủ và duy nhất mỗi required area; ID/rotation/transform hợp lệ; phòng không
  chồng nhau và obstacles không xuyên nhau.
- Cửa có reference thật, reciprocal alignment/profile/clearance, không dùng
  lại cùng connector. Graph nối entry đến mọi phòng, đủ loop và critical hops.
- Rebuild collider/nav từ template và transforms để phát hiện geometry bị
  xóa hoặc graph bị chèn teleport shortcuts. Sweep AABB mở rộng cho người/cargo
  qua từng nav edge, không chỉ kiểm tra điểm tâm; bỏ qua lintel cao hơn agent.
- Sockets thật, đúng room/kind/pose/radius, ở khoảng trống; nav reachable,
  không overlap nhau; ghost/event tránh entry safe radius. Extraction reachable.
- Counts, content references, event timestamps và debug hashes nhất quán.

Đây là geometric blockout contract: không thay navmesh cho địa hình tùy ý,
physics replay, AI path following, player movement hoặc mission solvability.
Loot/ghost/event IDs mới là fixture nội bộ để thử placement. Chưa có runtime
spawn entity, Living Artifact behavior, AI, event playback, evidence uniqueness,
quota worst-integrity budget, capture surface, multiplayer hay dynamic topology.
Không tuyên bố PM-02/03 đầy đủ hoặc P0/M1 hoàn thành từ validator kỹ thuật.

## Thêm trường học, chợ đêm, chung cư, làng ven sông

Tạo kit JSON mới cùng schema: ID/version, required areas, entry/extraction,
room variants/rotations, door profiles, authored obstacles/sockets, content
tables và tuning. Parse bằng `parseMapKit`, rồi truyền kit vào `generateMap` và
`MapValidator`; core không có branch theo tên địa điểm. Client composition root
đăng ký kit/presentation và thêm i18n/provenance. Test dùng school kit đổi toàn
bộ area/template ID để kiểm tra tính độc lập này. Chung cư nhiều tầng cần một
algorithm version mới với vertical connectors, chưa được v1 hỗ trợ.

Mọi thay đổi JSON/template/tuning phải tăng kit version; thay thuật toán/RNG/
transform tăng algorithm version. Replay cần đúng toàn bộ versioned input.
Server gameplay tương lai tự sinh/validate cùng kit và seed, không nhận quyền
quyết định loot/rewards từ JSON debug hoặc hash do client gửi.

## Kiểm tra

`MapSystem.test.ts`: 1.000 seed, replay qua JSON descriptor, biến thể phòng/
đường/content/extraction, stream isolation, negative validators, fallback/abort
và kit địa điểm khác. `MapCollisionWorld.test.ts`: 30 seed với Rapier thật,
quét agent/cargo từng edge, spawn clearance, chặn props/tường và cleanup.
`navigation.test.ts`: shortest path, unreachable nodes và deterministic RNG.
`map-system.spec.ts`: viewer seed/reload/export, layer/room selection, WebGL
frame, tiếng Anh, lỗi version/seed, đổi liên kết khi app đang mở/browser Back
và viewport cảm ứng 390 × 844.
Chạy `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`,
`pnpm exec playwright test tests/e2e/map-system.spec.ts --workers=2`.
Viewport giả lập chưa xác nhận thiết bị mobile/tablet thật hay performance budget.
