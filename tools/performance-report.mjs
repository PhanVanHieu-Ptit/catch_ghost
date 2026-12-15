import { readFile, writeFile } from 'node:fs/promises';
const read = async (name) => JSON.parse(await readFile(`docs/performance/${name}.json`, 'utf8'));
const baseline = await read('baseline'),
  render = await read('render'),
  final = await read('final');
const baseTiers = await read('baseline-tiers'),
  renderTiers = await read('render-tiers'),
  finalTiers = await read('final-tiers');
const mobileBefore = await read('baseline-mobile'),
  mobileAfter = await read('final-mobile');
const partyBefore = await read('baseline-party'),
  partyAfter = await read('final-party');
const adaptive = await read('final-adaptive');
const soakBefore = await read('baseline-soak'),
  soakRender = await read('render-soak'),
  soakAfter = await read('final-soak');
const serverBefore = await read('baseline-simulation'),
  serverAfter = await read('final-simulation');
const review = await read('review');
const highAudio = await read('review-high-audio-soak');
const nativeBefore = await read('native-baseline');
const nativeAfter = await read('native-final');
const nativeBeforeTiers = await read('native-baseline-tiers');
const nativeAfterTiers = await read('native-final-tiers');
const validation = await read('validation');
const finalBasePause = await read('final-base-pause');
const finalBundle = await read('final-bundle');
const n = (value, decimals = 2) =>
  typeof value === 'number' && Number.isFinite(value) ? value.toFixed(decimals) : 'N/A';
const stat = (result, key, value = 'mean') => {
  if (result?.scene === 'map' && key === 'frameMs') return undefined;
  return result?.series?.[key]?.[value] ?? result?.warmRender?.series?.[key]?.[value];
};
const row = (result) =>
  `| ${result.scene} / ${result.quality} | ${n(result.fps, 1)} | ${n(stat(result, 'frameMs'))} / ${n(stat(result, 'frameMs', 'p95'))} | ${n(result.cpuTaskPercentOfOneCore, 1)} | ${n(result.rendererCpuPercentOfOneCore, 1)} | ${n(stat(result, 'gpuMs'))} | ${n(stat(result, 'drawCalls'), 0)} | ${n(stat(result, 'triangles'), 0)} | ${n((result.gauges?.sourceTextureBytesEstimate ?? result.warmRender?.gauges?.sourceTextureBytesEstimate) / 1024, 1)} | ${n(result.jsHeapBytes / 1048576, 1)} | ${n(stat(result, 'physicsStepMs'), 3)} | ${n(stat(result, 'aiStepMs'), 3)} | ${n(result.network?.payloadRxBytesPerSecond, 0)} / ${n(result.network?.payloadTxBytesPerSecond, 0)} | ${n(result.firstFrameMs, 0)} |`;
const table = (data) =>
  `| Cảnh / preset | FPS | Frame mean / p95 ms | Main task % | Renderer CPU % | GPU ms | Calls | Triangles | Source texture KiB ≈ | Heap MiB | Physics ms/step | AI ms/step | WS RX / TX B/s | Ready ms |\n|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|\n${data.results.map(row).join('\n')}`;
const allBefore = [...baseline.results, ...baseTiers.results];
const allRender = [...render.results, ...renderTiers.results];
const allAfter = [...final.results, ...finalTiers.results];
const compare = allBefore
  .filter((r) => r.scene !== 'main')
  .map((b) => {
    const r = allRender.find((x) => x.scene === b.scene && x.quality === b.quality);
    const f = allAfter.find((x) => x.scene === b.scene && x.quality === b.quality);
    const calls = [b, r, f].map((x) => n(stat(x, 'drawCalls'), 0)).join(' → ');
    return `| ${b.scene} / ${b.quality} | ${calls} | ${[b, r, f].map((x) => n(x?.fps, 1)).join(' → ')} | ${[b, r, f].map((x) => n(stat(x, 'frameMs', 'p95'))).join(' → ')} |`;
  })
  .join('\n');
const bundles = [baseline, render, final, review, finalBundle].map((data) => ({
  phase: data.phase,
  js: data.bundle.filter((f) => f.name.endsWith('.js')).reduce((sum, f) => sum + f.bytes, 0),
  gzip: data.bundle.filter((f) => f.name.endsWith('.js')).reduce((sum, f) => sum + f.gzipBytes, 0),
  largest: data.bundle.filter((f) => f.name.endsWith('.js')).sort((a, b) => b.bytes - a.bytes)[0],
}));
const memoryRow = (data) => {
  const valid = data.samples.filter((s) => !s.warmup),
    first = valid[0],
    last = valid.at(-1);
  return `| ${data.phase} | ${valid.length} | ${n(first.jsHeapBytes / 1048576)} → ${n(last.jsHeapBytes / 1048576)} | ${first.nodes} → ${last.nodes} | ${first.listeners} → ${last.listeners} | ${first.live.geometries} → ${last.live.geometries} | ${Math.max(...valid.map((s) => s.canvases))} |`;
};
const serverRow = (data) =>
  data.results
    .map(
      (r) =>
        `| ${data.phase} / ${r.members} người | ${n(r.simulationStepMs.mean, 3)} / ${n(r.simulationStepMs.p95, 3)} | ${n(r.aiStepMs.mean, 3)} / ${n(r.aiStepMs.p95, 3)} | ${n(r.snapshotMs.mean, 3)} / ${n(r.snapshotMs.p95, 3)} |`,
    )
    .join('\n');
const text = `# Dạ Hành — Performance audit, 15/12/2026

Mục tiêu desktop 60 FPS, mobile ổn định 30 FPS và bộ nhớ không tăng liên tục vẫn là **targets, chưa nghiệm thu**. Audit không đổi simulation timestep, collider, AI rules, capture, extraction, rewards hoặc tần suất giao thức.

## Phạm vi và phương pháp

- Môi trường: ${baseline.environment.cpu}, ${baseline.environment.logicalCpus} logical CPU, ${n(baseline.environment.ramBytes / 1073741824, 0)} GiB RAM, ${baseline.environment.platform} ${baseline.environment.release}, Node ${baseline.environment.node}, Chromium ${baseline.environment.browser} headless.
- Renderer thực: **ANGLE / Vulkan SwiftShader**, phần mềm, không phải GPU Apple M4. GPU timer query không khả dụng ở headless. Full Chromium channel=chromium (headless mới) dùng Apple M4/Metal và có GPU timer, xem cặp native A/B bên dưới; headed smoke được giữ riêng. Không dùng headless FPS để chứng nhận GPU desktop/mobile.
- Production build; context trình duyệt mới cho từng cảnh/preset; desktop 1280×800, DPR thiết bị 1. Warmup 3 giây, sample 6 giây. Instrumentation opt-in có overhead và chỉ giữ 1.800 samples gần nhất/series; CPU/network tính toàn cửa sổ. Một lượt/case; chưa confidence interval, FPS/load bị ảnh hưởng shader compile, OS scheduling và SwiftShader. Draw calls/triangles là dữ liệu ổn định hơn.
- Mobile là viewport 390×844, DPR thiết bị 2, touch emulation trên máy trên, **không phải thiết bị di động thật**, không mô phỏng nhiệt/pin/GPU mobile.
- Cảnh: menu SVG, xưởng visual, prototype Rapier, artifact test, Ghost Lab 3D đã wake, Base Hub, map seed audit-seed (demand rendering), co-op 1 và 4 browser client. Đây là các runtime/lab hiện có; chưa phải benchmark một vòng nhiệm vụ 3D tích hợp hoàn chỉnh.
- Baseline được đo trước tối ưu. Nhóm render: instancing/culling, bỏ allocations và buffer debug cấp sẵn, memo canvas/context. Nhóm final: thêm Ultra/adaptive, lazy bloom, tách cache Rapier, không render shadow lần hai trong bloom và dispose high-pass material.
- Main/menu và map idle không có FPS gameplay; **N/A** là đúng. Calls/triangles của map lấy từ warmup lúc scene thực sự render, không gán 60 FPS cho cảnh đã ngừng render.

### Ý nghĩa và giới hạn các chỉ số

- FPS = số frame / tổng delta; frame time mean/p95 từ R3F. Frame CPU trong JSON là thời gian từ callback trước simulation đến hết các pass, gồm gửi lệnh render, không phải GPU time.
- Main task % = CDP TaskDuration delta / wall time, là độ bận main thread, **không phải CPU toàn hệ thống**. Baseline/nhóm render có proxy này. Final bổ sung SystemInfo renderer CPU time, cộng tất cả renderer process trong browser (4-client bao gồm cả khách), quy về một CPU core; có thể >100%. Không có process CPU baseline, không suy ra mức giảm CPU thực.
- GPU time: trường gpuMs không có samples nếu EXT_disjoint_timer_query_webgl2 không được hỗ trợ. Calls/triangles là workload proxy, không phải GPU utilization %. Đo trên thiết bị thật còn thiếu.
- Calls/triangles tính **toàn bộ frame**, kể cả shadows, contact capture và composer; bật renderer.info.autoReset=false rồi reset một lần/frame theo [Three.js](https://threejs.org/docs/pages/WebGLRenderer). Ở map demand, query có thể chưa có frame kế tiếp để đọc result nên GPU ms vẫn N/A dù extension được hỗ trợ. GPU query dùng kết quả bất đồng bộ, bỏ disjoint theo [Khronos](https://registry.khronos.org/webgl/extensions/EXT_disjoint_timer_query_webgl2/).
- Source texture KiB là estimate texture nguồn duy nhất theo identity (RGBA8 + mip factor, compressed mip bytes khi có). Không gồm render targets, shadow maps, composer, driver padding. 0 ở cảnh procedural không có nghĩa tổng VRAM bằng 0. Không có API WebGL đo VRAM texture chính xác, nên không báo estimate là số đo GPU memory.
- JS heap từ CDP JSHeapUsedSize, không gồm mọi WASM/native/GPU allocation. Physics: Rapier step + impact processing tại local PhysicsWorld, không bao gồm tất cả controller/query logic. AI: GhostSystem.step, gồm perception/movement/capture, không chỉ think. N/A ở cảnh không chạy subsystem, không thay bằng 0.
- WS là payload bytes/message thực từ CDP (binary được giải base64), không gồm TCP/TLS/WebSocket framing. Idle lobby đã deploy; không phải combat/capture stress hay WAN bandwidth. Tần suất message thực nằm trong JSON; input 20 Hz, snapshots 10 Hz, ping ~1 Hz theo tuning hiện có.
- Ready ms: từ điều hướng đến UI sẵn sàng/menu hoặc hơn một frame quan sát được; có cả thao tác tự động vào lab/lobby, tải/khởi tạo shader/physics. Không phải network-only loading. Navigation timing và transfer bytes thô trong JSON. Vite preview phục vụ localhost; chưa mô phỏng mạng mobile.
- Bundle bên dưới chỉ JavaScript build output, gzip tính offline; public models/decoders và CSS được lưu riêng trong raw file list, không được tính là JS bundle hoặc băng thông runtime.

## So sánh bổ sung trên GPU Apple M4 / Metal

Sau khi phát hiện khác biệt Chromium headless shell/full Chromium, dựng baseline riêng từ Git HEAD 3893721a bằng git archive trong thư mục tạm, thêm **chỉ** cùng RenderAudit/physics/AI instrumentation. Dùng packages/dependency giống workspace; không thêm adaptive/instancing/memo/lazy bloom vào bản baseline. Vite preview riêng 4174. Bản final là workspace tối ưu trên 4173. Đây là reference A/B bổ sung, tách khỏi baseline headless thu trước khi sửa. Tất cả cảnh/preset chạy lần lượt, không build/test đồng thời. Các lượt headed có cửa sổ đo đóng giữa chừng; giữ [raw gián đoạn](performance/native-final-interrupted.json) và lần lặp, không trộn case lỗi vào cặp chính. Cặp chính dùng full Chromium channel=chromium ở headless mới, không cần cửa sổ; đối chiếu [Playwright](https://playwright.dev/docs/browsers).

Renderer native phải được xác nhận trong raw: ANGLE Metal Renderer: Apple M4. 1280×800, DPR thiết bị 1, warmup 3 giây/sample 6 giây. **Cặp chính cùng headless mới, cadence ~60 Hz; headed smoke trước đó thay đổi 120/200 Hz giữa lượt/cảnh**; không coi chênh lệch FPS dưới refresh cap là speedup của code, cũng không coi callback FPS là bằng chứng về số frame được màn hình thực sự trình bày. GPU ms và CPU/calls là bằng chứng bổ sung hữu ích hơn. Đây vẫn là lượt ngắn, không nghiệm thu target toàn game.

| Cảnh / preset | GPU mean ms before → after | GPU p95 ms before → after | Calls before → after | FPS before → after |
|---|---:|---:|---:|---:|
${[...nativeBefore.results, ...nativeBeforeTiers.results]
  .filter((r) => r.scene !== 'main')
  .map((b) => {
    const f = [...nativeAfter.results, ...nativeAfterTiers.results].find(
      (x) => x.scene === b.scene && x.quality === b.quality,
    );
    return `| ${b.scene} / ${b.quality} | ${n(stat(b, 'gpuMs'))} → ${n(stat(f, 'gpuMs'))} | ${n(stat(b, 'gpuMs', 'p95'))} → ${n(stat(f, 'gpuMs', 'p95'))} | ${n(stat(b, 'drawCalls'), 0)} → ${n(stat(f, 'drawCalls'), 0)} | ${n(b.fps, 1)} → ${n(f?.fps, 1)} |`;
  })
  .join('\n')}

### Native baseline — tất cả chỉ số

${table(nativeBefore)}

### Native final — tất cả chỉ số

${table(nativeAfter)}

### Native Low / High / Ultra sau tối ưu

${table(nativeAfterTiers)}

Raw: [native baseline](performance/native-baseline.json), [native final](performance/native-final.json), [native tiers](performance/native-final-tiers.json). GPU memory vẫn chỉ source-texture estimate; không có VRAM allocation profiler. Thiết bị mobile thật chưa đo.

## Before / after từng nhóm (headless SwiftShader)

| Cảnh / preset | Calls baseline → render → final | FPS baseline → render → final | Frame p95 ms baseline → render → final |
|---|---:|---:|---:|
${compare}

Instancing giảm calls nhưng có thể tăng triangles submit vì culling theo cụm (prototype 2.130 → 2.178, map 3.504 → 3.684 ở Medium); cụm giữ theo phòng/material để giới hạn tradeoff. Các số tăng/giảm FPS không được tự động quy cho tối ưu khi calls không đổi; ví dụ Base Hub dao động đáng kể giữa lượt chạy. High/Ultra vẫn quá nặng trên SwiftShader; không công bố target đạt.

## Baseline: toàn bộ chỉ số

${table(baseline)}

## Sau nhóm render

${table(render)}

## Sau nhóm final

${table(final)}

## Presets và adaptive resolution

| Preset | DPR cap | Shadow | Map px | Bloom | Dust particles | Extra lights tối đa | LOD scale |
|---|---:|---|---:|---|---:|---:|---:|
| Low | 1 | Tắt | 512 (không cấp khi tắt) | Tắt | 24 | 1 | 0.65 |
| Medium | 1.25 | Bật | 1024 | Tắt | 64 | 2 | 1 |
| High | 1.5 | Bật | 2048 | Bật | 128 | 3 | 1.35 |
| Ultra | 2 | Bật | 4096 | Bật | 192 | 3 | 1.65 |

DPR thực không vượt DPR thiết bị. Các cue gameplay luôn giữ; particles là budget mỗi emitter, không phải cap tổng scene. Contact shadows là analytic decal ở nhiều scene và capture phụ trong xưởng; Low tắt. Không có occlusion culling xuyên phòng hoặc giảm collider theo preset.

Adaptive mặc định tắt, lưu theo preferences và có toggle ở Display settings/xưởng. Chỉ giảm/tăng DPR trong [0.65, min(device DPR,preset cap)], không đổi preset, simulation hay cue. Mục tiêu controller: 60 FPS desktop, 30 FPS khi coarse pointer; đây là heuristic trình bày. Cần hai cửa sổ 2 giây chậm để giảm 0.1 DPR, bốn cửa sổ ổn để hồi 0.05; bỏ spike suspension ≥250 ms. Không hứa adaptive sửa được bottleneck CPU/shadow.

### Low/High/Ultra, sau tối ưu

${table(finalTiers)}

### Adaptive High (3 giây warmup + 24 giây sample)

${table(adaptive)}

DPR cuối: ${adaptive.results.map((r) => r.scene + ': ' + n(r.gauges?.dpr)).join('; ')}. Đây là số đo controller trên SwiftShader, không phải chứng nhận thiết bị.

## Touch emulation và co-op

### Mobile emulation Low — baseline

${table(mobileBefore)}

### Mobile emulation Low — final

${table(mobileAfter)}

### Co-op 4 browser client — baseline

${table(partyBefore)}

### Co-op 4 browser client — final

${table(partyAfter)}

## Simulation server độc lập renderer

12 match độc lập/cấu hình, mỗi match 300 fixed ticks; bỏ 2 match warmup, 3.000 samples. Authority đã nhận loaded và vào Exploring; ghost wake, players ở extraction spawn. Tần suất ${serverAfter.fixedStepHz} Hz, không Rapier server: world adapter dùng analytic movement. Không suy diễn microbenchmark thành capacity/load test production.

| Lượt / roster | Tổng step mean / p95 ms | AI mean / p95 ms | Snapshot mean / p95 ms |
|---|---:|---:|---:|
${serverRow(serverBefore)}
${serverRow(serverAfter)}

HEAD trong raw là điểm xuất phát, các phép đo chạy trên working tree có instrumentation; hashed chunk file list xác định từng build. Không sửa gameplay/server trong audit này. Chênh lệch microbench là biến thiên chạy máy, không phải lợi ích tối ưu server.

## Bộ nhớ qua nhiều phiên

Warmup round 0 ghi riêng; sau mỗi lần rời prototype đợi 1,2 giây cho R3F cleanup và ép GC qua CDP. Không reload trang. Cột geometry là tài nguyên live trong mỗi phiên, không phải sau exit. Soak Low mặc định locked; lượt High/audio riêng bên dưới bật âm thanh thật, vẫn không đo được toàn bộ native AudioContext memory.

| Lượt | Số phiên đo | Heap đầu → cuối MiB | DOM nodes | Listeners | Live geometry | Canvas còn lại sau exit (max) |
|---|---:|---:|---:|---:|---:|---:|
${memoryRow(soakBefore)}
${memoryRow(soakRender)}
${memoryRow(soakAfter)}

So sánh heap snapshot round 8 → 30: phần tăng shallow lớn nhất là V8 InstructionStream/code (~232 KiB), bytecode metadata (~74 KiB), native performance timing/resource entries. Đây là bằng chứng có warmup/tracing overhead, **không phải retained-size proof rằng hết leak**; [diff](performance/final-heap-diff.json). Round 20 → 30 chỉ tăng khoảng 119 KiB nhưng vẫn tăng.

**Chưa kết luận “không tăng bộ nhớ liên tục”.** Heap còn thay đổi sau warmup; JS heap ổn/plateau nếu có trong lượt ngắn cũng không chứng minh WASM/GPU/native ổn định. Cần soak nhiệm vụ hoàn chỉnh, audio enabled, co-op reconnect, High/Ultra toggling và thiết bị thật. Heap snapshots ở /private/tmp phục vụ phân tích cục bộ, không đưa blob lớn vào repository.

## Kiểm tra lifecycle bổ sung

Sau lượt final, resource owner bloom được đưa vào effect (setup mới tạo composer, cleanup giải phóng đúng bộ của setup, chịu StrictMode replay). Thêm kiểm thử clamp DPR phân số để rounding không vượt cap. Đo lại High sau các sửa này; không đổi rules/render budgets. File list build mới nằm trong [review](performance/review.json), các bảng final trước đó là mốc nhóm tối ưu trước lần kiểm tra lifecycle này.

${table(review)}

Soak bổ sung 8 phiên High, **audio thực đã bật**, cùng cleanup/GC như trên. Lượt đầu có một timeout khi đóng audio dock, chưa thu được nguyên nhân; lượt tái hiện 8 phiên không lỗi. Giữ [ghi nhận lần đầu](performance/high-audio-initial-attempt.json) như mục chưa giải thích, không coi việc retry pass là đã sửa nguyên nhân. Raw có liveAudio và audio sau exit:

| Lượt | Số phiên đo | Heap đầu → cuối MiB | DOM nodes | Listeners | Live geometry | Canvas còn lại sau exit (max) |
|---|---:|---:|---:|---:|---:|---:|
${memoryRow(highAudio)}

Đây vẫn chưa là native AudioContext/GPU memory proof hoặc soak full mission. Xem [High/audio raw](performance/review-high-audio-soak.json).

### Căn cứ sau sửa truyền pause qua memo

${table(finalBasePause)}

Raw: [final base/pause](performance/final-base-pause.json). Đây là số đo sau sửa cuối; budgets/collider/simulation không đổi.

## Bundle

| Lượt | JS bytes | JS gzip bytes | Chunk lớn nhất (bytes) |
|---|---:|---:|---|
${bundles.map((b) => `| ${b.phase} | ${b.js} | ${b.gzip} | ${b.largest.name} (${b.largest.bytes}) |`).join('\n')}

Tách Rapier để WASM module cache độc lập với joystick/UI; không giảm kích thước WASM cần cho physics. Bloom code tải theo nhu cầu High/Ultra. Tổng bundle có thể tăng nhẹ vì instrumentation/presets/controller mới; không báo code splitting là giảm tổng tải khi số đo không cho thấy điều đó. Cảnh không có Rapier không cần tải physics chunk.

## Rà soát và quyết định

| Hạng mục | Phát hiện / xử lý |
|---|---|
| React re-renders | Session HUD 4 Hz/Base snapshot 10 Hz từng kéo canvas render lại; memo GameCanvas/BaseScene, selector shallow và memo context value. Chưa có React production profiling duration; kiểm thử preset giữ thế giới/pose. |
| useFrame | Simulation dùng fixed step, transforms qua refs. Giữ các callback cần thiết; không đưa React setState vào từng frame. DPR thay đổi thưa qua renderer store. |
| Per-frame allocations | Bỏ spread/find/filter/flatMap trong artifact effects và light dim; seed dust tính một lần theo budget. Còn allocating APIs tại Rapier/prediction/snapshots; chưa có allocation profile đầy đủ. |
| Colliders | 24 collider prototype; primitive/capsule, CCD cargo cần thiết. Không bớt collider/đổi hitbox vì FPS. Rapier broad phase đã quản lý physics spatial queries. |
| AI | Near/far/dormant think 0.1/0.5/1 s, urgent stimuli vẫn wake; fixed-step state/capture không bị giảm. Không chuyển Worker hoặc throttle thêm khi microbench chưa chỉ ra bottleneck. |
| Texture resolution | Texture nguồn station-grid.svg 128×128, fixture glTF dùng màu/material; không tìm thấy texture 2K/4K cần giảm. Source texture estimate tách khỏi render targets. |
| Shadows | Budget 0/1024/2048/4096 theo preset. Bloom final pass dùng lại shadow vừa cập nhật; không cập nhật shadow lần hai trong cùng frame. Contact capture xưởng vẫn có chi phí. |
| Particles | Dust/motes đã instanced; có bounds cho frustum culling, không upload lại matrix lúc pause/reduced motion. Số lượng theo preset; cue tĩnh giữ nguyên. |
| Audio | Pool tối đa 24 voices, PCM cache 4 MiB/manager; sources single-use đúng Web Audio, dispose graph/context. Không mở pool/audio context giả. Soak chính locked audio; có thêm 8 phiên High/audio enabled và audio unit/e2e. Native memory vẫn cần profiler. |
| Network | Input 20 Hz, snapshot 10 Hz, keyframe 2 s, distance interest 22 m, queues bounded. Có đo WS thực 1/4 client; giữ nhịp và authority. Chưa WAN stress, packet loss hoặc capacity test nhiều rooms. |
| Lifecycle | Debug buffers ~1.75 MiB chỉ tạo khi bật. Shared assets/mixers/physics/listeners có cleanup; bloom bổ sung dispose high-pass material, resource owner tạo lại trong effect để chịu StrictMode replay. Soak dữ liệu bên trên, chưa tuyên bố hết leak. |

| Kỹ thuật được cân nhắc | Trạng thái |
|---|---|
| InstancedMesh | Áp dụng fixture screws/knobs, vent louvers, door slats, map boxes theo phòng/material. |
| LOD | Giữ LOD vent/fixture hiện có; scale preset, chưa cần thêm model tiers cho kit nhỏ. |
| Frustum culling | Giữ mặc định; sửa bounds instanced trim/particle để không tắt culling toàn bộ. |
| Spatial partitioning | Batch map theo room/material cho culling theo cụm; networking đã có distance interest. Chưa thêm octree/quadtree cho số actor nhỏ. |
| Object pooling | Giữ audio slots và instanced particle buffers; scratch objects tái sử dụng. Không tạo pool giữ tài nguyên session sau dispose. |
| Texture compression | KTX2 loader + local transcoder/worker có sẵn; chưa chuyển tài sản nào sang KTX2 vì nguồn hiện nhỏ, không có bộ texture nặng. |
| Mesh compression | Meshopt decoder có sẵn; fixture 14 KiB GLB/low glTF nhỏ, asset generator chưa xuất Meshopt/Draco compressed asset. Chưa đổi asset/provenance. |
| Lazy loading / code splitting | Scene chunks có sẵn; thêm lazy bloom và chunk Rapier riêng. |
| Asset streaming | Đã tải asset khi vào scene; chưa streaming world/biome. Không thêm loader/queue giả cho kit hiện tại. |
| Adaptive / dynamic quality | Bốn preset thật, lưu settings; adaptive DPR tùy chọn có hysteresis và giới hạn. |
| Web Workers | KTX2 pipeline có worker limit 1; không đẩy AI/physics authority sang worker khi chưa có bottleneck/chứng minh correctness. |

## Cách chạy lại và nghiệm thu còn thiếu

1. Các lệnh pnpm perf:audit/perf:soak mặc định channel=chromium. Thêm --channel=shell để lặp headless shell như các lượt SwiftShader ban đầu; GPU thực vẫn phụ thuộc host/driver. pnpm build, sau đó chạy game server và Vite preview trong hai terminal như README.
2. pnpm perf:audit --phase=my-desktop --seconds=30 --qualities=low,medium,high,ultra; thêm --channel=chromium để thử full Chromium headless mới có GPU native; --headed=true là tùy chọn có cửa sổ. Luôn kiểm tra renderer trong JSON. Đừng chạy benchmark và test/build đồng thời.
3. pnpm perf:audit --phase=my-mobile-emulated --mobile=true --qualities=low --scenes=visuals,prototype --seconds=30. Emulation không thay kiểm tra thiết bị thật.
4. pnpm perf:audit --phase=my-party --scenes=multiplayer --members=4 --seconds=30; để đo remote, thêm --url=<client-origin> và dùng build trỏ game server phù hợp.
5. pnpm perf:audit --phase=my-adaptive --qualities=high --adaptive=true --scenes=visuals,prototype --seconds=60.
6. pnpm perf:soak --phase=my-soak --rounds=30 --snapshots=true; pnpm perf:simulation my-server. Lưu commit/build flags/thiết bị/driver/nhiệt/preset/seed/activity cùng report.
7. Gate còn mở: GPU profiling dài/VRAM profiler (đã có native smoke/A/B ngắn); điện thoại/tablet thật (thermal + ổn định 30 FPS); desktop GPU 60 FPS; mission đầy đủ/combat/capture/extraction; native/WASM memory plateau; audio enabled soak; WAN/capacity. Native smoke/A/B đạt cadence mục tiêu ở những kịch bản đã đo nếu số liệu tương ứng cho thấy vậy; chưa gọi các gate toàn sản phẩm này pass.

Raw: [baseline](performance/baseline.json), [render](performance/render.json), [final](performance/final.json), [tiers](performance/final-tiers.json), [party](performance/final-party.json), [mobile](performance/final-mobile.json), [adaptive](performance/final-adaptive.json), [soak](performance/final-soak.json), [server](performance/final-simulation.json). Scripts dùng dependency hiện có, không thêm asset/dependency/service. Kiểm tra tự động và giới hạn môi trường ở bảng dưới.

## Kiểm tra tự động

| Lệnh / phạm vi | Kết quả | Giới hạn / ghi chú |
|---|---|---|
${validation.checks.map((check) => `| ${check.command} | ${check.result} | ${check.note} |`).join('\n')}

${validation.notes.join('\n\n')}

`;
await writeFile('docs/PERFORMANCE_AUDIT.md', text);
console.log('docs/PERFORMANCE_AUDIT.md');
