# Báo cáo QA Dạ Hành — 16/12/2026

Kiểm tra tại working tree trên commit gốc `84a4546`, ban đầu Git sạch. Phạm vi
theo [test matrix](TEST_MATRIX.md): 16 module, tám loại test, 13 nhóm edge case.
Đây là kiểm chứng các runtime/lab hiện có; chưa nghiệm thu game hoàn chỉnh,
P0/P1 hoặc toàn bộ roadmap.

## Môi trường và bằng chứng

- macOS Darwin 24.6.0, Apple M4, 10 logical CPUs, 32 GiB RAM.
- Node v22.22.3, pnpm 10.33.0, Playwright 1.65.1; Chromium headless.
- PostgreSQL 18.3 tạm riêng trong `/tmp/da-hanh-qa/postgres`, loopback port
  55439; Vitest dùng schema riêng tự xóa, E2E dùng database test tạm.
  Không dùng database hoặc save của người dùng.
- E2E chạy production Vite preview + Colyseus server thật, hai workers,
  `ECONOMY_E2E_DATABASE_URL` bật. Touch/CPU throttle là emulation.
- [Dữ liệu kết quả](testing/2026-12-16/results.json) và các log `.txt` cùng thư
  mục lưu đầu ra thật; các lỗi/skip ở lượt đầu được ghi riêng, không xóa lịch sử.

## Kết quả thực thi

| Kiểm tra                                | Kết quả thực tế cuối                                                                                              | Bằng chứng                                                                                |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `pnpm lint`                             | PASS, gồm architecture boundaries                                                                                 | [log](testing/2026-12-16/lint-final.txt)                                                  |
| `pnpm typecheck`                        | PASS, gồm tests/tools strict TypeScript                                                                           | [log](testing/2026-12-16/typecheck-final.txt)                                             |
| `ECONOMY_TEST_DATABASE_URL=… pnpm test` | **71 suite / 552 Vitest test PASS, 0 skip**; thêm **4 Node asset test PASS**; Vitest 23,81 s                      | [log](testing/2026-12-16/tests-final.txt)                                                 |
| Full E2E production + PostgreSQL        | **85 PASS, 1 SKIP, 0 FAIL, 0 flaky**, 211,27 s                                                                    | [log](testing/2026-12-16/e2e-final.txt), [từng test](testing/2026-12-16/e2e-summary.json) |
| `pnpm build`                            | PASS; có cảnh báo chunk lớn                                                                                       | [log](testing/2026-12-16/build-final.txt)                                                 |
| `pnpm format:check`                     | PASS                                                                                                              | [log](testing/2026-12-16/format-final.txt)                                                |
| `pnpm content:packs:check`              | PASS: 6 map, 24 ghost, 100 artifact, 20 equipment, 4 role, 40 regular + 12 story mission, 30 event, 50 decoration | [log](testing/2026-12-16/content.txt)                                                     |
| 11 runtime/design config `--check`      | PASS: artifact, ghost, capture, anomaly, inventory, mission, character, base, economy, multiplayer, story         | [log](testing/2026-12-16/config-validation.txt)                                           |
| `pnpm assets:visual:check`              | PASS: asset/provenance và model geometry/buffers                                                                  | [log](testing/2026-12-16/assets.txt)                                                      |
| Server simulation benchmark             | Hoàn tất 1/4 người; 3.000 measured ticks mỗi roster, 1.000 snapshot samples                                       | [raw](performance/qa-2026-12-16-simulation.json)                                          |
| Low render audit, 5 cảnh                | Hoàn tất, không pageerror/failure; main idle không có FPS                                                         | [raw](performance/qa-2026-12-16.json)                                                     |
| Short cleanup soak                      | 3 vòng + warmup, không failure/pageerror, canvas sau exit luôn 0                                                  | [raw](performance/qa-2026-12-16-soak.json)                                                |

Skip duy nhất: `engine.spec.ts` native pointer lock, Chromium headless trả
`WrongDocumentError`. Các bài fallback/pointer-loss/blur vẫn pass; không tính ca
native này là đã kiểm chứng. Các bài PostgreSQL và ví online **không skip**.
Console errors trong negative socket/schema tests là input bị từ chối theo test,
không phải suite thất bại. Server/preview/PostgreSQL tạm đã được dừng sau đo.

## Số đo performance và giới hạn kết luận

Lượt simulation cuối chạy sau E2E và render audit, khi dịch vụ đã ổn định, không
chạy đồng thời bộ test. 12 match × 300 ticks cho mỗi roster; hai match đầu warmup,
đo mười match còn lại, timestep 30 Hz; seed match `audit-0` … `audit-11`.

| Roster | Simulation mean / p95 / max (ms) | AI p95 (ms) | Snapshot p95 (ms) |
| ------ | -------------------------------- | ----------- | ----------------- |
| 1      | 0,119 / 0,143 / 0,551            | 0,020       | 0,043             |
| 4      | 0,208 / 0,257 / 0,610            | 0,034       | 0,077             |

[Lượt trong lúc khởi động dịch vụ](performance/qa-2026-12-16-startup-simulation.json)
được giữ nguyên: simulation p95 0,980 ms (solo), 1,876 ms (4 người), riêng solo
có max **75,135 ms**. Chạy lại sau khi ổn định không tái hiện spike đó. Chưa có
CPU profile để quy nguyên nhân spike; không xóa lượt chậm hoặc coi đây là lỗi
đã được sửa. Các số đo này không chứng nhận tải nhiều room/process.

Render audit: Chromium 159.0.8154.6, ANGLE Metal Apple M4, 1280×800, DPR 1,
preset low, warmup 3 s + sample 4 s/cảnh; server/node benchmark chạy riêng.

| Cảnh                 | FPS callback | Frame p95 (ms) | GPU p95 (ms) | Draw calls mean |
| -------------------- | ------------ | -------------- | ------------ | --------------- |
| Prototype            | 60,01        | 17,50          | 0,960        | 53              |
| Ghost Lab            | 60,00        | 17,90          | 0,309        | 39,44           |
| Base Hub             | 60,01        | 17,40          | 0,563        | 56              |
| Multiplayer, 4 người | 60,00        | 17,00          | 0,338        | 128             |

Đây là cadence callback trong mẫu ngắn, không chứng minh số frame màn hình thực
sự trình bày hoặc FPS trên máy yếu. Main menu là UI idle nên FPS là N/A. Network
host phòng 4 người khoảng RX 12,51 kB/s, TX 2,33 kB/s application payload trong
scenario idle; không phải traffic WAN hoặc peak gameplay toàn game.

Cleanup soak low có warmup + 3 lần vào/rời prototype, GC sau exit: listeners
giữ **278**, canvas **0**, audio voices/layers **0**. Heap từ **16.545.824 B**
sau vòng 1 lên **17.119.856 B** sau vòng 3 (warmup 16.094.908 B). Chưa đủ mẫu/
heap diff để phân biệt cache giữ lại với leak; cần soak dài và heap profile.
Không kết luận "không memory leak" từ lượt này. Audio không opt-in ở lượt soak;
audio lifecycle được kiểm tra riêng trong E2E.

## Lỗi đã tái hiện và sửa

**QA-001 — High — Recovery ghi đè save không tương thích bằng bản cũ. Đã sửa.**

Điều kiện: `main` có `schemaVersion` mới hơn (3/99) hoặc `contentVersion` chưa
hỗ trợ, trong khi `backup` vẫn hợp lệ với runtime hiện tại. `SaveMigration`
reject nhưng `SaveGameService.update/restore` bắt mọi lỗi như corruption, lấy
backup cũ rồi commit lên main. Dữ liệu mới bị rollback mà luồng vẫn báo thành
công. Repository PostgreSQL có cùng nhánh fallback từ main về journal khi
content version không tương thích; SQL hiện đã chặn schemaVersion khác 2.

Trước sửa, **6 test mới fail, 3 pass** trong
[log hồi quy trước sửa](testing/2026-12-16/save-regression-before.txt).
Đây là lỗi có nguy cơ mất tiến trình, không phải crash đã quan sát được; severity
High vì vẫn giữ snapshot cũ và có thể giữ bản main khi từ chối an toàn.

Sửa bằng `UnsupportedSaveVersionError`, phân biệt incompatibility với corruption.
Các nhánh autosave, bundle restore, kiểm tra backup trước restore và SQL recovery
truyền lỗi ra, không fallback/overwrite. Corruption ở version hỗ trợ vẫn recovery
như trước. Không đổi schema, balance hoặc thêm dependency. Contract và acceptance
EP-11 đã cập nhật.

Hồi quy: 9 test service (gồm 64 ví seeded), SQL không đổi save/quarantine khi
version không hỗ trợ, E2E IndexedDB giữ nguyên dữ liệu qua reload/retry. Các test
giao dịch cũ vẫn kiểm tra rollback, racing purchases, duplicate rewards, journal
retry/restart và commit trước publish Settlement.

**QA-002 — Low — Production build cảnh báo chunk lớn. Còn tồn tại.**

Rapier chunk khoảng 4,33 MB minified / 1,64 MB gzip; build vẫn thành công.
Đây là cảnh báo kích thước dependency lazy-load, không phải crash hoặc kết luận
FPS trên thiết bị yếu. Test browser kiểm tra Rapier/bloom chỉ tải khi cần.
Chưa đo thời gian tải trên mạng di động thật; xem log build và render audit.

Không tái hiện lỗi Critical hoặc Medium của sản phẩm trong các ca đã chạy.
Điều này không chứng minh các mức đó vắng mặt ngoài phạm vi automation.

## Thay đổi kiểm thử

- Thêm `SaveGameService.test.ts`: reject save/bundle không tương thích không ghi
  dữ liệu; 64 ví migration v1→v2 seeded, số dư/backup/receipt giữ nguyên khi reload;
  invalid mutation sau recovery phải rollback toàn bộ slots.
- Thêm PostgreSQL regression cho content version không hỗ trợ.
- Thêm `persistence-safety.spec.ts`: migration qua IndexedDB thật, bảo toàn future
  save qua reload và hai tab mua cùng revision chỉ một commit; reload cả hai thấy
  cùng kho/số dư rồi giao dịch tiếp vẫn nhất quán.
- Mở rộng network impairment từ một seed lên 12345/2042/13, mỗi seed bốn profile
  RTT 0–400 ms, jitter tới 100 ms, loss/duplicate tới 10%, bốn peers.
- Thêm browser test preset low, CPU chậm 4×, resize portrait/landscape/desktop
  ngay trong phiên; kiểm tra world/pose không reset, vẫn di chuyển và visibility
  event xóa phím đang giữ, không pageerror.

## Các lượt lỗi môi trường / harness

1. Vitest lượt sandbox đầu: 64 suites pass, 5 suite server fail vì
   `listen EPERM 127.0.0.1`, PostgreSQL chưa bật. Chạy lại với quyền mở loopback
   giải quyết giới hạn môi trường; không sửa gameplay để né kiểm thử.
2. PostgreSQL `initdb` ban đầu bị chặn shared-memory (`shmget EPERM`); chạy
   PostgreSQL tạm với quyền phù hợp, sau đó integration thật hoạt động.
3. Full E2E trước bổ sung: **80 pass, 2 skip**; skip là DB chưa cấu hình và
   native pointer lock bị Chromium headless từ chối.
4. SQL regression lần đầu dùng fixture `schemaVersion:99` bị chính CHECK
   constraint chặn trước khi tới application. Đổi fixture thành unknown
   `contentVersion` hợp lệ với SQL shape để kiểm tra đúng nhánh recovery.
5. Full E2E sau bổ sung lượt đầu: **84 pass, 1 fail, 1 skip**. Failure là
   assertion test mới đòi `2042` trong khi UI tiếng Anh format đúng `2,042`;
   đã sửa oracle, giữ phép kiểm tra raw IndexedDB số nguyên chính xác và chạy lại.

Đây là failure được quan sát thật, không tính thành bug gameplay hoặc bỏ qua để
báo pass. Kết quả cuối ở bảng trên và log được lưu riêng.

## Giới hạn và việc cần kiểm chứng tiếp

- **Ưu tiên High:** tổng quát player unstuck/out-of-bounds trong full mission
  chưa có recovery được chứng minh. Đã kiểm tra beam/stair/wall/door, nhưng chưa
  có oracle cho mọi trường hợp capsule chôn trong geometry/void. Đây là gap,
  chưa có seed chứng minh người chơi bị soft-lock trong map phát hành.
- **Ưu tiên High:** các lab/generated Rapier map chưa ghép thành full co-op world;
  chưa thể xác nhận vòng extraction của toàn game trên từng pack, mọi roster và
  physics/network cùng lúc. Node mission/server loop có test thực.
- **Ưu tiên High:** chưa có durable account progression/shared base hợp nhất,
  crash-resume world hoặc Redis nhiều process. SQL economy tests không thay các
  capability chưa triển khai. DB failure trước khi manifest được journal vẫn có
  giới hạn mất kết quả như contract economy hiện hành.
- **Ưu tiên Medium:** native OS tab suspension/background throttling, thiết bị
  Android/iOS/low GPU thật, thermal pressure và soak dài chưa kiểm chứng. CPU 4×,
  touch viewport và visibility event tổng hợp không thay phần này.
- **Ưu tiên Medium:** accessibility mới có keyboard/focus/motion/text/caption/
  control preferences trong automation; chưa có screen reader, đo contrast mọi
  trạng thái hoặc chứng nhận WCAG.
- Không đo code coverage percentage; không thêm mục tiêu tỷ lệ hình thức.
  Không gọi skip, fixture domain, số đo ngắn hoặc content blockout là kiểm chứng
  production multiplayer/full game.

Lệnh và seed tái hiện ở [test matrix](TEST_MATRIX.md#seed-log-và-tái-hiện).
