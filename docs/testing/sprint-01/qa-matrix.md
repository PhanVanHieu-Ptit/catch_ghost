# Ma trận QA Sprint 1

Baseline source `2d2f3e6` cộng các thay đổi tài liệu ban đầu đã ghi trong
[manifest](baseline.json). Hai lượt Lite baseline: **26/26 pass**, cùng Chromium,
production build, một worker. Sau patch diagnostics: **50/50 E2E pass** qua hai lượt; sau sửa favicon/provenance,
`pnpm check` pass lại và **2/2 entry/history pass**. [Logs và giới hạn](README.md).

| Hành vi                                | Bằng chứng đang dùng                                                      | Phạm vi/giới hạn                                           |
| -------------------------------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Chuẩn bị → world chơi được             | Lite E2E và bộ seed/kit bổ sung                                           | Desktop browser automation; không người chơi thật.         |
| Thu đủ quota/rút Success               | Lite E2E đi qua cửa, thu 80, quay về và rút                               | Không cấp đồ hoặc kết quả qua debug.                       |
| Rút sớm có đồ/replay sạch              | Lite E2E nhặt 25, rút và kiểm HP/túi mới                                  | Lượt ngắn, không thay whole-run.                           |
| Dead/deadline/custody một lần          | LiteRun/LiteSession tests có death/deadline trước commit                  | Core/physics integration; Timeout whole-clock đo riêng.    |
| Slot/kg/drop bị chặn                   | LiteRun tests                                                             | Không thay dữ liệu túi của runtime để pass.                |
| Collider/cửa/LOS/cover/nấp             | LiteRun/LiteSession tests                                                 | Dùng Rapier thực ở integration, không chứng nhận mọi seed. |
| AI cue/đòn có windup                   | LiteRun/Ghost tests                                                       | Chưa có đánh giá người mới về khả năng hiểu cue.           |
| VI/EN/remap/hướng dẫn                  | Lite E2E                                                                  | Thao tác Settings thật; không chỉ inject preference.       |
| Pause/blur/tab ẩn/recovery/load cancel | Lite E2E                                                                  | Các sự kiện nền được automation mô phỏng.                  |
| Joystick/look độc lập, nhả input       | Lite touch E2E                                                            | CDP touch giả lập, không Android/iOS thật.                 |
| Sprite/fallback/pause/quality          | Source texture unit tests + visual quality E2E (đã pass trong 50 ca cuối) | Kiểm kỹ thuật, không nghiệm thu thẩm mỹ.                   |
| Mute intent/navigation qua scene       | Architecture E2E (đã pass trong 50 ca cuối)                               | Không đưa reward/progression vào Lite.                     |
| Resource cleanup nhiều lượt            | Benchmark/soak Lite mới                                                   | Heap sau GC/GPU counters không phải tổng VRAM.             |
| Hiểu mục tiêu/độ vui/chơi tiếp         | Chưa có người tham gia                                                    | S1-06 còn chờ; không đánh dấu pass.                        |

File test: [Lite gameplay](../../../tests/e2e/lite-game.spec.ts),
[seed/kit](../../../tests/e2e/lite-baseline.spec.ts),
[visual quality](../../../tests/e2e/visual-quality.spec.ts),
[architecture](../../../tests/e2e/architecture.spec.ts).

Toàn workspace baseline có **628 Vitest pass, 11 PostgreSQL skip**; Node asset/
boundary checks và build pass khi môi trường cho phép localhost. Lượt sandbox
trước đó bị `listen EPERM`, không được tính pass. PostgreSQL integration đang
skip vì thiếu fixture DB; đây không phải bằng chứng nghiệm thu online persistence.
