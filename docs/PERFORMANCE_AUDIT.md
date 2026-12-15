# Dạ Hành — Performance audit, 15/12/2026

Mục tiêu desktop 60 FPS, mobile ổn định 30 FPS và bộ nhớ không tăng liên tục vẫn là **targets, chưa nghiệm thu**. Audit không đổi simulation timestep, collider, AI rules, capture, extraction, rewards hoặc tần suất giao thức.

## Phạm vi và phương pháp

- Môi trường: Apple M4, 10 logical CPU, 32 GiB RAM, darwin 24.6.0, Node v22.22.3, Chromium 159.0.8154.6 headless.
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

| Cảnh / preset        | GPU mean ms before → after | GPU p95 ms before → after | Calls before → after | FPS before → after |
| -------------------- | -------------------------: | ------------------------: | -------------------: | -----------------: |
| visuals / medium     |                1.36 → 1.46 |               2.31 → 2.43 |            285 → 255 |        60.0 → 60.0 |
| prototype / medium   |                1.24 → 1.11 |               2.35 → 1.95 |             104 → 82 |        60.0 → 60.0 |
| artifacts / medium   |                1.30 → 1.27 |               2.13 → 2.25 |             101 → 78 |        60.0 → 60.0 |
| ghosts / medium      |                0.55 → 0.61 |               1.02 → 1.18 |              58 → 58 |        60.0 → 60.0 |
| base / medium        |                0.91 → 1.08 |               1.74 → 1.77 |              85 → 85 |        60.0 → 60.0 |
| map / medium         |                  N/A → N/A |                 N/A → N/A |             198 → 87 |          N/A → N/A |
| multiplayer / medium |                0.82 → 0.82 |               1.37 → 1.33 |              74 → 74 |        60.0 → 60.0 |
| visuals / low        |                0.59 → 0.70 |               1.18 → 1.20 |              98 → 87 |        60.0 → 60.0 |
| visuals / high       |                3.83 → 3.65 |               4.38 → 4.23 |            447 → 361 |        60.0 → 60.0 |
| prototype / low      |                0.93 → 0.71 |               1.65 → 1.40 |              71 → 53 |        60.0 → 60.0 |
| prototype / high     |                4.17 → 3.77 |               4.76 → 4.25 |            223 → 151 |        60.0 → 60.0 |

### Native baseline — tất cả chỉ số

| Cảnh / preset        |  FPS | Frame mean / p95 ms | Main task % | Renderer CPU % | GPU ms | Calls | Triangles | Source texture KiB ≈ | Heap MiB | Physics ms/step | AI ms/step | WS RX / TX B/s | Ready ms |
| -------------------- | ---: | ------------------: | ----------: | -------------: | -----: | ----: | --------: | -------------------: | -------: | --------------: | ---------: | -------------: | -------: |
| main / medium        |  N/A |           N/A / N/A |         0.4 |            0.7 |    N/A |   N/A |       N/A |                  N/A |     10.3 |             N/A |        N/A |          0 / 0 |      147 |
| visuals / medium     | 60.0 |       16.67 / 17.30 |        18.3 |           22.9 |   1.36 |   285 |      5526 |                  0.0 |     21.4 |             N/A |        N/A |          0 / 0 |      564 |
| prototype / medium   | 60.0 |       16.67 / 17.30 |        14.7 |           21.3 |   1.24 |   104 |      2130 |                 85.3 |     29.9 |           0.138 |        N/A |          0 / 0 |      763 |
| artifacts / medium   | 60.0 |       16.66 / 17.40 |        15.0 |           22.0 |   1.30 |   101 |      2094 |                 85.3 |     28.2 |           0.138 |        N/A |          0 / 0 |     1193 |
| ghosts / medium      | 60.0 |       16.67 / 18.10 |        13.5 |           22.4 |   0.55 |    58 |       816 |                  0.0 |     18.6 |             N/A |      0.050 |          0 / 0 |     1246 |
| base / medium        | 60.0 |       16.67 / 17.40 |        17.0 |           27.8 |   0.91 |    85 |      2556 |                  0.0 |     21.7 |           0.150 |        N/A |          0 / 0 |      606 |
| map / medium         |  N/A |           N/A / N/A |         0.3 |            0.5 |    N/A |   198 |      3504 |                  0.0 |     15.9 |             N/A |        N/A |          0 / 0 |     1374 |
| multiplayer / medium | 60.0 |       16.66 / 17.60 |        17.2 |           26.2 |   0.82 |    74 |      1646 |                  0.0 |     28.5 |             N/A |        N/A |    7579 / 2322 |     4608 |

### Native final — tất cả chỉ số

| Cảnh / preset        |  FPS | Frame mean / p95 ms | Main task % | Renderer CPU % | GPU ms | Calls | Triangles | Source texture KiB ≈ | Heap MiB | Physics ms/step | AI ms/step | WS RX / TX B/s | Ready ms |
| -------------------- | ---: | ------------------: | ----------: | -------------: | -----: | ----: | --------: | -------------------: | -------: | --------------: | ---------: | -------------: | -------: |
| main / medium        |  N/A |           N/A / N/A |         0.5 |            0.8 |    N/A |   N/A |       N/A |                  N/A |     10.3 |             N/A |        N/A |          0 / 0 |      128 |
| visuals / medium     | 60.0 |       16.67 / 17.30 |        19.3 |           24.4 |   1.46 |   255 |      5526 |                  0.0 |     21.4 |             N/A |        N/A |          0 / 0 |      571 |
| prototype / medium   | 60.0 |       16.67 / 17.40 |        12.7 |           19.9 |   1.11 |    82 |      2178 |                 85.3 |     25.2 |           0.143 |        N/A |          0 / 0 |      742 |
| artifacts / medium   | 60.0 |       16.66 / 17.40 |        13.1 |           21.0 |   1.27 |    78 |      2094 |                 85.3 |     30.3 |           0.133 |        N/A |          0 / 0 |      691 |
| ghosts / medium      | 60.0 |       16.66 / 17.70 |        14.0 |           23.2 |   0.61 |    58 |       816 |                  0.0 |     18.5 |             N/A |      0.046 |          0 / 0 |     1272 |
| base / medium        | 60.0 |       16.67 / 17.30 |        15.8 |           24.8 |   1.08 |    85 |      2556 |                  0.0 |     24.5 |           0.166 |        N/A |          0 / 0 |      619 |
| map / medium         |  N/A |           N/A / N/A |         0.3 |            0.5 |    N/A |    87 |      3684 |                  0.0 |     17.3 |             N/A |        N/A |          0 / 0 |      893 |
| multiplayer / medium | 60.0 |       16.66 / 17.70 |        16.9 |           26.0 |   0.82 |    74 |      1646 |                  0.0 |     27.1 |             N/A |        N/A |    7492 / 2348 |     4590 |

### Native Low / High / Ultra sau tối ưu

| Cảnh / preset     |  FPS | Frame mean / p95 ms | Main task % | Renderer CPU % | GPU ms | Calls | Triangles | Source texture KiB ≈ | Heap MiB | Physics ms/step | AI ms/step | WS RX / TX B/s | Ready ms |
| ----------------- | ---: | ------------------: | ----------: | -------------: | -----: | ----: | --------: | -------------------: | -------: | --------------: | ---------: | -------------: | -------: |
| visuals / low     | 60.0 |       16.66 / 17.50 |        11.5 |           17.6 |   0.70 |    87 |      1656 |                  0.0 |     16.0 |             N/A |        N/A |          0 / 0 |      626 |
| visuals / high    | 60.0 |       16.67 / 17.20 |        19.4 |           24.1 |   3.65 |   361 |      9187 |                  0.0 |     22.0 |             N/A |        N/A |          0 / 0 |      794 |
| visuals / ultra   | 60.0 |       16.67 / 17.40 |        21.0 |           26.2 |   5.26 |   364 |     10999 |                  0.0 |     22.2 |             N/A |        N/A |          0 / 0 |      570 |
| prototype / low   | 60.0 |       16.66 / 17.20 |         9.9 |           16.4 |   0.71 |    53 |      1330 |                 85.3 |     25.2 |           0.131 |        N/A |          0 / 0 |      691 |
| prototype / high  | 60.0 |       16.66 / 17.50 |        15.0 |           20.7 |   3.77 |   151 |      4927 |                 85.3 |     28.5 |           0.121 |        N/A |          0 / 0 |      886 |
| prototype / ultra | 60.0 |       16.67 / 17.40 |         6.8 |           10.2 |   5.84 |   151 |      5951 |                 85.3 |     29.7 |           0.064 |        N/A |          0 / 0 |      745 |

Raw: [native baseline](performance/native-baseline.json), [native final](performance/native-final.json), [native tiers](performance/native-final-tiers.json). GPU memory vẫn chỉ source-texture estimate; không có VRAM allocation profiler. Thiết bị mobile thật chưa đo.

## Before / after từng nhóm (headless SwiftShader)

| Cảnh / preset        | Calls baseline → render → final | FPS baseline → render → final | Frame p95 ms baseline → render → final |
| -------------------- | ------------------------------: | ----------------------------: | -------------------------------------: |
| visuals / medium     |                 285 → 255 → 255 |            42.5 → 44.0 → 40.4 |                  27.60 → 24.10 → 26.30 |
| prototype / medium   |                   104 → 82 → 82 |            36.1 → 36.9 → 36.6 |                  30.90 → 27.90 → 28.30 |
| artifacts / medium   |                   101 → 78 → 78 |            37.1 → 37.8 → 32.0 |                  29.40 → 27.90 → 47.80 |
| ghosts / medium      |                    58 → 58 → 58 |            58.7 → 58.8 → 58.8 |                  17.50 → 17.90 → 17.40 |
| base / medium        |                    85 → 85 → 85 |            41.3 → 58.7 → 58.4 |                  38.10 → 18.00 → 18.30 |
| map / medium         |                   198 → 87 → 87 |               N/A → N/A → N/A |                        N/A → N/A → N/A |
| multiplayer / medium |                    74 → 74 → 74 |            60.0 → 60.0 → 60.0 |                  17.30 → 17.50 → 17.40 |
| visuals / low        |                    98 → 87 → 87 |            60.0 → 60.0 → 60.0 |                  17.50 → 17.30 → 17.50 |
| visuals / high       |                 447 → 398 → 361 |             9.9 → 10.7 → 10.0 |                111.70 → 96.10 → 111.00 |
| prototype / low      |                    71 → 53 → 53 |            59.8 → 60.0 → 56.9 |                  17.50 → 17.60 → 22.50 |
| prototype / high     |                 223 → 179 → 151 |               8.6 → 7.9 → 7.9 |               118.60 → 140.90 → 148.10 |

Instancing giảm calls nhưng có thể tăng triangles submit vì culling theo cụm (prototype 2.130 → 2.178, map 3.504 → 3.684 ở Medium); cụm giữ theo phòng/material để giới hạn tradeoff. Các số tăng/giảm FPS không được tự động quy cho tối ưu khi calls không đổi; ví dụ Base Hub dao động đáng kể giữa lượt chạy. High/Ultra vẫn quá nặng trên SwiftShader; không công bố target đạt.

## Baseline: toàn bộ chỉ số

| Cảnh / preset        |  FPS | Frame mean / p95 ms | Main task % | Renderer CPU % | GPU ms | Calls | Triangles | Source texture KiB ≈ | Heap MiB | Physics ms/step | AI ms/step | WS RX / TX B/s | Ready ms |
| -------------------- | ---: | ------------------: | ----------: | -------------: | -----: | ----: | --------: | -------------------: | -------: | --------------: | ---------: | -------------: | -------: |
| main / medium        |  N/A |           N/A / N/A |         0.3 |            N/A |    N/A |   N/A |       N/A |                  N/A |      9.9 |             N/A |        N/A |          0 / 0 |      104 |
| visuals / medium     | 42.5 |       23.53 / 27.60 |       100.3 |            N/A |    N/A |   285 |      5526 |                  0.0 |     16.7 |             N/A |        N/A |          0 / 0 |     1894 |
| prototype / medium   | 36.1 |       27.71 / 30.90 |       100.2 |            N/A |    N/A |   104 |      2130 |                 85.3 |     29.3 |           0.062 |        N/A |          0 / 0 |     1689 |
| artifacts / medium   | 37.1 |       26.95 / 29.40 |       100.1 |            N/A |    N/A |   101 |      2094 |                 85.3 |     28.6 |           0.061 |        N/A |          0 / 0 |     2155 |
| ghosts / medium      | 58.7 |       17.05 / 17.50 |        34.0 |            N/A |    N/A |    58 |       818 |                  0.0 |     18.2 |             N/A |      0.017 |          0 / 0 |     1756 |
| base / medium        | 41.3 |       24.21 / 38.10 |       100.2 |            N/A |    N/A |    85 |      2556 |                  0.0 |     27.7 |           0.059 |        N/A |          0 / 0 |     1471 |
| map / medium         |  N/A |           N/A / N/A |         0.3 |            N/A |    N/A |   198 |      3504 |                  0.0 |     15.5 |             N/A |        N/A |          0 / 0 |     1813 |
| multiplayer / medium | 60.0 |       16.67 / 17.30 |        49.7 |            N/A |    N/A |    74 |      1646 |                  0.0 |     16.8 |             N/A |        N/A |    7497 / 2618 |     5017 |

## Sau nhóm render

| Cảnh / preset        |  FPS | Frame mean / p95 ms | Main task % | Renderer CPU % | GPU ms | Calls | Triangles | Source texture KiB ≈ | Heap MiB | Physics ms/step | AI ms/step | WS RX / TX B/s | Ready ms |
| -------------------- | ---: | ------------------: | ----------: | -------------: | -----: | ----: | --------: | -------------------: | -------: | --------------: | ---------: | -------------: | -------: |
| main / medium        |  N/A |           N/A / N/A |         0.4 |            N/A |    N/A |   N/A |       N/A |                  N/A |     10.0 |             N/A |        N/A |          0 / 0 |      123 |
| visuals / medium     | 44.0 |       22.70 / 24.10 |       100.2 |            N/A |    N/A |   255 |      5526 |                  0.0 |     21.9 |             N/A |        N/A |          0 / 0 |     1715 |
| prototype / medium   | 36.9 |       27.12 / 27.90 |       100.3 |            N/A |    N/A |    82 |      2178 |                 85.3 |     28.4 |           0.060 |        N/A |          0 / 0 |     1725 |
| artifacts / medium   | 37.8 |       26.45 / 27.90 |       100.0 |            N/A |    N/A |    78 |      2094 |                 85.3 |     27.7 |           0.046 |        N/A |          0 / 0 |     2151 |
| ghosts / medium      | 58.8 |       16.99 / 17.90 |        33.6 |            N/A |    N/A |    58 |       818 |                  0.0 |     18.1 |             N/A |      0.015 |          0 / 0 |     1640 |
| base / medium        | 58.7 |       17.03 / 18.00 |       100.1 |            N/A |    N/A |    85 |      2556 |                  0.0 |     22.1 |           0.054 |        N/A |          0 / 0 |     1366 |
| map / medium         |  N/A |           N/A / N/A |         0.3 |            N/A |    N/A |    87 |      3684 |                  0.0 |     16.9 |             N/A |        N/A |          0 / 0 |     1674 |
| multiplayer / medium | 60.0 |       16.67 / 17.50 |        44.9 |            N/A |    N/A |    74 |      1646 |                  0.0 |     19.5 |             N/A |        N/A |    7582 / 2547 |     4951 |

## Sau nhóm final

| Cảnh / preset        |  FPS | Frame mean / p95 ms | Main task % | Renderer CPU % | GPU ms | Calls | Triangles | Source texture KiB ≈ | Heap MiB | Physics ms/step | AI ms/step | WS RX / TX B/s | Ready ms |
| -------------------- | ---: | ------------------: | ----------: | -------------: | -----: | ----: | --------: | -------------------: | -------: | --------------: | ---------: | -------------: | -------: |
| main / medium        |  N/A |           N/A / N/A |         0.5 |            0.8 |    N/A |   N/A |       N/A |                  N/A |      9.1 |             N/A |        N/A |          0 / 0 |      174 |
| visuals / medium     | 40.4 |       24.76 / 26.30 |       100.2 |            6.0 |    N/A |   255 |      5526 |                  0.0 |     17.2 |             N/A |        N/A |          0 / 0 |     1816 |
| prototype / medium   | 36.6 |       27.32 / 28.30 |       100.1 |            6.4 |    N/A |    82 |      2178 |                 85.3 |     28.2 |           0.059 |        N/A |          0 / 0 |     1791 |
| artifacts / medium   | 32.0 |       31.22 / 47.80 |       100.3 |            6.4 |    N/A |    78 |      2094 |                 85.3 |     25.9 |           0.056 |        N/A |          0 / 0 |     2202 |
| ghosts / medium      | 58.8 |       17.00 / 17.40 |        33.5 |            8.5 |    N/A |    58 |       819 |                  0.0 |     17.3 |             N/A |      0.018 |          0 / 0 |     1982 |
| base / medium        | 58.4 |       17.12 / 18.30 |       100.0 |            8.6 |    N/A |    85 |      2556 |                  0.0 |     22.3 |           0.054 |        N/A |          0 / 0 |     1394 |
| map / medium         |  N/A |           N/A / N/A |         0.3 |            0.5 |    N/A |    87 |      3684 |                  0.0 |     17.0 |             N/A |        N/A |          0 / 0 |     1676 |
| multiplayer / medium | 60.0 |       16.66 / 17.40 |        43.9 |            8.4 |    N/A |    74 |      1646 |                  0.0 |     27.2 |             N/A |        N/A |    7583 / 2626 |     4967 |

## Presets và adaptive resolution

| Preset | DPR cap | Shadow |                  Map px | Bloom | Dust particles | Extra lights tối đa | LOD scale |
| ------ | ------: | ------ | ----------------------: | ----- | -------------: | ------------------: | --------: |
| Low    |       1 | Tắt    | 512 (không cấp khi tắt) | Tắt   |             24 |                   1 |      0.65 |
| Medium |    1.25 | Bật    |                    1024 | Tắt   |             64 |                   2 |         1 |
| High   |     1.5 | Bật    |                    2048 | Bật   |            128 |                   3 |      1.35 |
| Ultra  |       2 | Bật    |                    4096 | Bật   |            192 |                   3 |      1.65 |

DPR thực không vượt DPR thiết bị. Các cue gameplay luôn giữ; particles là budget mỗi emitter, không phải cap tổng scene. Contact shadows là analytic decal ở nhiều scene và capture phụ trong xưởng; Low tắt. Không có occlusion culling xuyên phòng hoặc giảm collider theo preset.

Adaptive mặc định tắt, lưu theo preferences và có toggle ở Display settings/xưởng. Chỉ giảm/tăng DPR trong [0.65, min(device DPR,preset cap)], không đổi preset, simulation hay cue. Mục tiêu controller: 60 FPS desktop, 30 FPS khi coarse pointer; đây là heuristic trình bày. Cần hai cửa sổ 2 giây chậm để giảm 0.1 DPR, bốn cửa sổ ổn để hồi 0.05; bỏ spike suspension ≥250 ms. Không hứa adaptive sửa được bottleneck CPU/shadow.

### Low/High/Ultra, sau tối ưu

| Cảnh / preset     |  FPS | Frame mean / p95 ms | Main task % | Renderer CPU % | GPU ms | Calls | Triangles | Source texture KiB ≈ | Heap MiB | Physics ms/step | AI ms/step | WS RX / TX B/s | Ready ms |
| ----------------- | ---: | ------------------: | ----------: | -------------: | -----: | ----: | --------: | -------------------: | -------: | --------------: | ---------: | -------------: | -------: |
| visuals / low     | 60.0 |       16.67 / 17.50 |        52.3 |            6.5 |    N/A |    87 |      1656 |                  0.0 |     15.9 |             N/A |        N/A |          0 / 0 |      981 |
| visuals / high    | 10.0 |     100.03 / 111.00 |       100.1 |            3.5 |    N/A |   361 |      9187 |                  0.0 |     22.9 |             N/A |        N/A |          0 / 0 |     1801 |
| visuals / ultra   |  8.7 |     115.08 / 124.60 |       101.4 |            3.3 |    N/A |   364 |     10999 |                  0.0 |     21.4 |             N/A |        N/A |          0 / 0 |     1796 |
| prototype / low   | 56.9 |       17.59 / 22.50 |        83.6 |            8.3 |    N/A |    53 |      1330 |                 85.3 |     23.6 |           0.062 |        N/A |          0 / 0 |     1215 |
| prototype / high  |  7.9 |     125.92 / 148.10 |       100.1 |            4.6 |    N/A |   151 |      4927 |                 85.3 |     26.7 |           0.032 |        N/A |          0 / 0 |     4313 |
| prototype / ultra |  8.0 |     125.29 / 130.40 |       100.2 |            3.7 |    N/A |   151 |      5951 |                 85.3 |     27.7 |           0.032 |        N/A |          0 / 0 |     1924 |

### Adaptive High (3 giây warmup + 24 giây sample)

| Cảnh / preset    |  FPS | Frame mean / p95 ms | Main task % | Renderer CPU % | GPU ms | Calls | Triangles | Source texture KiB ≈ | Heap MiB | Physics ms/step | AI ms/step | WS RX / TX B/s | Ready ms |
| ---------------- | ---: | ------------------: | ----------: | -------------: | -----: | ----: | --------: | -------------------: | -------: | --------------: | ---------: | -------------: | -------: |
| visuals / high   | 10.7 |      93.51 / 203.40 |       100.0 |            2.8 |    N/A |   361 |      9187 |                  0.0 |     22.2 |             N/A |        N/A |          0 / 0 |     1877 |
| prototype / high | 10.5 |      95.39 / 182.30 |       100.0 |            3.5 |    N/A |   151 |      4927 |                 85.3 |     31.2 |           0.041 |        N/A |          0 / 0 |     1841 |

DPR cuối: visuals: 0.65; prototype: 0.65. Đây là số đo controller trên SwiftShader, không phải chứng nhận thiết bị.

## Touch emulation và co-op

### Mobile emulation Low — baseline

| Cảnh / preset   |  FPS | Frame mean / p95 ms | Main task % | Renderer CPU % | GPU ms | Calls | Triangles | Source texture KiB ≈ | Heap MiB | Physics ms/step | AI ms/step | WS RX / TX B/s | Ready ms |
| --------------- | ---: | ------------------: | ----------: | -------------: | -----: | ----: | --------: | -------------------: | -------: | --------------: | ---------: | -------------: | -------: |
| visuals / low   | 60.0 |       16.66 / 17.60 |        26.1 |            N/A |    N/A |    98 |      1656 |                  0.0 |     15.9 |             N/A |        N/A |          0 / 0 |      857 |
| prototype / low | 60.0 |       16.67 / 17.50 |        37.4 |            N/A |    N/A |    54 |      1054 |                 85.3 |     24.2 |           0.046 |        N/A |          0 / 0 |     1086 |

### Mobile emulation Low — final

| Cảnh / preset   |  FPS | Frame mean / p95 ms | Main task % | Renderer CPU % | GPU ms | Calls | Triangles | Source texture KiB ≈ | Heap MiB | Physics ms/step | AI ms/step | WS RX / TX B/s | Ready ms |
| --------------- | ---: | ------------------: | ----------: | -------------: | -----: | ----: | --------: | -------------------: | -------: | --------------: | ---------: | -------------: | -------: |
| visuals / low   | 60.0 |       16.66 / 17.50 |        23.5 |            6.2 |    N/A |    87 |      1656 |                  0.0 |     16.0 |             N/A |        N/A |          0 / 0 |      957 |
| prototype / low | 60.0 |       16.67 / 17.30 |        36.5 |            6.4 |    N/A |    44 |      1102 |                 85.3 |     21.6 |           0.061 |        N/A |          0 / 0 |     1167 |

### Co-op 4 browser client — baseline

| Cảnh / preset        |  FPS | Frame mean / p95 ms | Main task % | Renderer CPU % | GPU ms | Calls | Triangles | Source texture KiB ≈ | Heap MiB | Physics ms/step | AI ms/step | WS RX / TX B/s | Ready ms |
| -------------------- | ---: | ------------------: | ----------: | -------------: | -----: | ----: | --------: | -------------------: | -------: | --------------: | ---------: | -------------: | -------: |
| multiplayer / medium | 59.9 |       16.69 / 17.60 |        77.3 |            N/A |    N/A |   191 |      3404 |                  0.0 |     29.9 |             N/A |        N/A |   12411 / 2536 |     9649 |

### Co-op 4 browser client — final

| Cảnh / preset        |  FPS | Frame mean / p95 ms | Main task % | Renderer CPU % | GPU ms | Calls | Triangles | Source texture KiB ≈ | Heap MiB | Physics ms/step | AI ms/step | WS RX / TX B/s | Ready ms |
| -------------------- | ---: | ------------------: | ----------: | -------------: | -----: | ----: | --------: | -------------------: | -------: | --------------: | ---------: | -------------: | -------: |
| multiplayer / medium | 58.7 |       17.03 / 18.50 |       100.0 |           32.4 |    N/A |   191 |      3404 |                  0.0 |     20.0 |             N/A |        N/A |   12553 / 2508 |     9672 |

## Simulation server độc lập renderer

12 match độc lập/cấu hình, mỗi match 300 fixed ticks; bỏ 2 match warmup, 3.000 samples. Authority đã nhận loaded và vào Exploring; ghost wake, players ở extraction spawn. Tần suất 30 Hz, không Rapier server: world adapter dùng analytic movement. Không suy diễn microbenchmark thành capacity/load test production.

| Lượt / roster      | Tổng step mean / p95 ms | AI mean / p95 ms | Snapshot mean / p95 ms |
| ------------------ | ----------------------: | ---------------: | ---------------------: |
| baseline / 1 người |           0.131 / 0.201 |    0.004 / 0.022 |          0.044 / 0.054 |
| baseline / 4 người |           0.207 / 0.248 |    0.005 / 0.035 |          0.069 / 0.075 |
| final / 1 người    |           0.119 / 0.142 |    0.003 / 0.020 |          0.040 / 0.043 |
| final / 4 người    |           0.212 / 0.266 |    0.005 / 0.034 |          0.070 / 0.076 |

HEAD trong raw là điểm xuất phát, các phép đo chạy trên working tree có instrumentation; hashed chunk file list xác định từng build. Không sửa gameplay/server trong audit này. Chênh lệch microbench là biến thiên chạy máy, không phải lợi ích tối ưu server.

## Bộ nhớ qua nhiều phiên

Warmup round 0 ghi riêng; sau mỗi lần rời prototype đợi 1,2 giây cho R3F cleanup và ép GC qua CDP. Không reload trang. Cột geometry là tài nguyên live trong mỗi phiên, không phải sau exit. Soak Low mặc định locked; lượt High/audio riêng bên dưới bật âm thanh thật, vẫn không đo được toàn bộ native AudioContext memory.

| Lượt     | Số phiên đo | Heap đầu → cuối MiB | DOM nodes | Listeners | Live geometry | Canvas còn lại sau exit (max) |
| -------- | ----------: | ------------------: | --------: | --------: | ------------: | ----------------------------: |
| baseline |           8 |       15.73 → 17.10 | 863 → 863 | 278 → 278 |       51 → 51 |                             0 |
| render   |           8 |       15.47 → 17.02 | 864 → 864 | 278 → 278 |       33 → 33 |                             0 |
| final    |          30 |       15.46 → 17.46 | 871 → 871 | 278 → 279 |       33 → 33 |                             0 |

So sánh heap snapshot round 8 → 30: phần tăng shallow lớn nhất là V8 InstructionStream/code (~232 KiB), bytecode metadata (~74 KiB), native performance timing/resource entries. Đây là bằng chứng có warmup/tracing overhead, **không phải retained-size proof rằng hết leak**; [diff](performance/final-heap-diff.json). Round 20 → 30 chỉ tăng khoảng 119 KiB nhưng vẫn tăng.

**Chưa kết luận “không tăng bộ nhớ liên tục”.** Heap còn thay đổi sau warmup; JS heap ổn/plateau nếu có trong lượt ngắn cũng không chứng minh WASM/GPU/native ổn định. Cần soak nhiệm vụ hoàn chỉnh, audio enabled, co-op reconnect, High/Ultra toggling và thiết bị thật. Heap snapshots ở /private/tmp phục vụ phân tích cục bộ, không đưa blob lớn vào repository.

## Kiểm tra lifecycle bổ sung

Sau lượt final, resource owner bloom được đưa vào effect (setup mới tạo composer, cleanup giải phóng đúng bộ của setup, chịu StrictMode replay). Thêm kiểm thử clamp DPR phân số để rounding không vượt cap. Đo lại High sau các sửa này; không đổi rules/render budgets. File list build mới nằm trong [review](performance/review.json), các bảng final trước đó là mốc nhóm tối ưu trước lần kiểm tra lifecycle này.

| Cảnh / preset    |  FPS | Frame mean / p95 ms | Main task % | Renderer CPU % | GPU ms | Calls | Triangles | Source texture KiB ≈ | Heap MiB | Physics ms/step | AI ms/step | WS RX / TX B/s | Ready ms |
| ---------------- | ---: | ------------------: | ----------: | -------------: | -----: | ----: | --------: | -------------------: | -------: | --------------: | ---------: | -------------: | -------: |
| visuals / high   | 10.5 |       95.30 / 97.30 |       100.0 |            3.3 |    N/A |   361 |      9187 |                  0.0 |     23.7 |             N/A |        N/A |          0 / 0 |     1787 |
| prototype / high |  8.8 |     113.96 / 115.30 |       100.6 |            3.7 |    N/A |   151 |      4927 |                 85.3 |     28.2 |           0.031 |        N/A |          0 / 0 |     1821 |

Soak bổ sung 8 phiên High, **audio thực đã bật**, cùng cleanup/GC như trên. Lượt đầu có một timeout khi đóng audio dock, chưa thu được nguyên nhân; lượt tái hiện 8 phiên không lỗi. Giữ [ghi nhận lần đầu](performance/high-audio-initial-attempt.json) như mục chưa giải thích, không coi việc retry pass là đã sửa nguyên nhân. Raw có liveAudio và audio sau exit:

| Lượt              | Số phiên đo | Heap đầu → cuối MiB | DOM nodes | Listeners | Live geometry | Canvas còn lại sau exit (max) |
| ----------------- | ----------: | ------------------: | --------: | --------: | ------------: | ----------------------------: |
| review-high-audio |           8 |       16.23 → 17.72 | 875 → 875 | 278 → 278 |       36 → 36 |                             0 |

Đây vẫn chưa là native AudioContext/GPU memory proof hoặc soak full mission. Xem [High/audio raw](performance/review-high-audio-soak.json).

### Căn cứ sau sửa truyền pause qua memo

| Cảnh / preset |  FPS | Frame mean / p95 ms | Main task % | Renderer CPU % | GPU ms | Calls | Triangles | Source texture KiB ≈ | Heap MiB | Physics ms/step | AI ms/step | WS RX / TX B/s | Ready ms |
| ------------- | ---: | ------------------: | ----------: | -------------: | -----: | ----: | --------: | -------------------: | -------: | --------------: | ---------: | -------------: | -------: |
| base / medium | 60.0 |       16.66 / 17.40 |        14.6 |           23.1 |   0.89 |    85 |      2556 |                  0.0 |     23.6 |           0.144 |        N/A |          0 / 0 |      658 |

Raw: [final base/pause](performance/final-base-pause.json). Đây là số đo sau sửa cuối; budgets/collider/simulation không đổi.

## Bundle

| Lượt            | JS bytes | JS gzip bytes | Chunk lớn nhất (bytes)                |
| --------------- | -------: | ------------: | ------------------------------------- |
| baseline        |  6854017 |       2388848 | VirtualJoystick-BheXKn9X.js (4369909) |
| render          |  6857215 |       2390413 | VirtualJoystick-4wf05f-R.js (4369909) |
| final           |  6860045 |       2390988 | physics-rapier-OnF19VgH.js (4334395)  |
| review          |  6860227 |       2391105 | physics-rapier-OnF19VgH.js (4334395)  |
| validated-build |  6860383 |       2391079 | physics-rapier-OnF19VgH.js (4334395)  |

Tách Rapier để WASM module cache độc lập với joystick/UI; không giảm kích thước WASM cần cho physics. Bloom code tải theo nhu cầu High/Ultra. Tổng bundle có thể tăng nhẹ vì instrumentation/presets/controller mới; không báo code splitting là giảm tổng tải khi số đo không cho thấy điều đó. Cảnh không có Rapier không cần tải physics chunk.

## Rà soát và quyết định

| Hạng mục              | Phát hiện / xử lý                                                                                                                                                                                                                                         |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| React re-renders      | Session HUD 4 Hz/Base snapshot 10 Hz từng kéo canvas render lại; memo GameCanvas/BaseScene, selector shallow và memo context value. Chưa có React production profiling duration; kiểm thử preset giữ thế giới/pose.                                       |
| useFrame              | Simulation dùng fixed step, transforms qua refs. Giữ các callback cần thiết; không đưa React setState vào từng frame. DPR thay đổi thưa qua renderer store.                                                                                               |
| Per-frame allocations | Bỏ spread/find/filter/flatMap trong artifact effects và light dim; seed dust tính một lần theo budget. Còn allocating APIs tại Rapier/prediction/snapshots; chưa có allocation profile đầy đủ.                                                            |
| Colliders             | 24 collider prototype; primitive/capsule, CCD cargo cần thiết. Không bớt collider/đổi hitbox vì FPS. Rapier broad phase đã quản lý physics spatial queries.                                                                                               |
| AI                    | Near/far/dormant think 0.1/0.5/1 s, urgent stimuli vẫn wake; fixed-step state/capture không bị giảm. Không chuyển Worker hoặc throttle thêm khi microbench chưa chỉ ra bottleneck.                                                                        |
| Texture resolution    | Texture nguồn station-grid.svg 128×128, fixture glTF dùng màu/material; không tìm thấy texture 2K/4K cần giảm. Source texture estimate tách khỏi render targets.                                                                                          |
| Shadows               | Budget 0/1024/2048/4096 theo preset. Bloom final pass dùng lại shadow vừa cập nhật; không cập nhật shadow lần hai trong cùng frame. Contact capture xưởng vẫn có chi phí.                                                                                 |
| Particles             | Dust/motes đã instanced; có bounds cho frustum culling, không upload lại matrix lúc pause/reduced motion. Số lượng theo preset; cue tĩnh giữ nguyên.                                                                                                      |
| Audio                 | Pool tối đa 24 voices, PCM cache 4 MiB/manager; sources single-use đúng Web Audio, dispose graph/context. Không mở pool/audio context giả. Soak chính locked audio; có thêm 8 phiên High/audio enabled và audio unit/e2e. Native memory vẫn cần profiler. |
| Network               | Input 20 Hz, snapshot 10 Hz, keyframe 2 s, distance interest 22 m, queues bounded. Có đo WS thực 1/4 client; giữ nhịp và authority. Chưa WAN stress, packet loss hoặc capacity test nhiều rooms.                                                          |
| Lifecycle             | Debug buffers ~1.75 MiB chỉ tạo khi bật. Shared assets/mixers/physics/listeners có cleanup; bloom bổ sung dispose high-pass material, resource owner tạo lại trong effect để chịu StrictMode replay. Soak dữ liệu bên trên, chưa tuyên bố hết leak.       |

| Kỹ thuật được cân nhắc        | Trạng thái                                                                                                                                    |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| InstancedMesh                 | Áp dụng fixture screws/knobs, vent louvers, door slats, map boxes theo phòng/material.                                                        |
| LOD                           | Giữ LOD vent/fixture hiện có; scale preset, chưa cần thêm model tiers cho kit nhỏ.                                                            |
| Frustum culling               | Giữ mặc định; sửa bounds instanced trim/particle để không tắt culling toàn bộ.                                                                |
| Spatial partitioning          | Batch map theo room/material cho culling theo cụm; networking đã có distance interest. Chưa thêm octree/quadtree cho số actor nhỏ.            |
| Object pooling                | Giữ audio slots và instanced particle buffers; scratch objects tái sử dụng. Không tạo pool giữ tài nguyên session sau dispose.                |
| Texture compression           | KTX2 loader + local transcoder/worker có sẵn; chưa chuyển tài sản nào sang KTX2 vì nguồn hiện nhỏ, không có bộ texture nặng.                  |
| Mesh compression              | Meshopt decoder có sẵn; fixture 14 KiB GLB/low glTF nhỏ, asset generator chưa xuất Meshopt/Draco compressed asset. Chưa đổi asset/provenance. |
| Lazy loading / code splitting | Scene chunks có sẵn; thêm lazy bloom và chunk Rapier riêng.                                                                                   |
| Asset streaming               | Đã tải asset khi vào scene; chưa streaming world/biome. Không thêm loader/queue giả cho kit hiện tại.                                         |
| Adaptive / dynamic quality    | Bốn preset thật, lưu settings; adaptive DPR tùy chọn có hysteresis và giới hạn.                                                               |
| Web Workers                   | KTX2 pipeline có worker limit 1; không đẩy AI/physics authority sang worker khi chưa có bottleneck/chứng minh correctness.                    |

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

| Lệnh / phạm vi                                                                | Kết quả                                      | Giới hạn / ghi chú                                                                                                            |
| ----------------------------------------------------------------------------- | -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| pnpm lint                                                                     | Pass                                         | ESLint 0 warnings; module/dependency boundaries pass.                                                                         |
| pnpm typecheck                                                                | Pass                                         | Strict workspace và tools/e2e TypeScript.                                                                                     |
| pnpm format:check                                                             | Pass                                         | Định dạng toàn repository.                                                                                                    |
| pnpm test                                                                     | 527 pass, 7 skipped; asset/tool tests pass   | 7 PostgreSQL tests không có database cấu hình; không báo DB pass.                                                             |
| pnpm build                                                                    | Pass                                         | Vite còn cảnh báo chunk >500 kB; lớn nhất Rapier WASM-bearing ~4.33 MB, không giấu cảnh báo.                                  |
| Playwright: engine/map/multiplayer/audio/base/visual/performance, --workers=1 | Lượt đầu 27 pass, 1 skipped, 1 test thất bại | Test mới so Y tuyệt đối gặp Rapier settling 1 cm. Engine native pointer lock skip khi trình duyệt từ chối; fallback vẫn test. |
| Playwright: base-system + performance, sau sửa test/pause và build mới        | 7 pass                                       | Giữ X/Z đúng nguyên giá trị, Y cho phép lệch <3 cm; kiểm tra world không reset, collider 24, lazy bloom và prefs thật.        |
| Playwright: performance.spec.ts, bản build cuối                               | 3 pass                                       | Bổ sung regression HUD drawCalls >0 trong ?perf; preset giữ world và lazy bloom đều pass.                                     |

Tổng hợp các ca unique: 29 pass và 1 pointer-lock skipped. Đây là kết quả của lượt rộng cùng lượt kiểm tra lại có phạm vi, không gọi lượt đầu toàn pass. Không đổi physics để làm test qua.

BaseScene memo nhận paused rõ ràng từ UI để bụi/quạt dừng khi pause/mở console; kiểm tra lại 5 ca căn cứ trên build cuối. Lượt đo final-base-pause.json xác nhận lại steady scene sau thay đổi này.

Đã xem ảnh căn cứ và kiểm tra đường dẫn báo cáo, JSON, định dạng và git diff --check. Không thêm dependency, asset, dịch vụ, DB giả hoặc thay gameplay contract.

Bổ sung giữ drawCalls của HUD prototype đúng trong chế độ audit: lấy số hoàn tất frame trước, thay vì đọc counter vừa reset. metrics unit tests pass; performance E2E xác nhận lại trên bản build cuối.
