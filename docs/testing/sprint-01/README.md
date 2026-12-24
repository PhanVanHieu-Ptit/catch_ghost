# Sprint 1 — bàn giao engineering web và kết quả kiểm chứng

Thực hiện **24/12/2026**, từ source `2d2f3e6` và working tree đã ghi ở
[baseline](baseline.json). Engineering web đã hoàn thành và kiểm tra; còn playtest người mới để nghiệm thu đầy đủ.
**Playtest người mới chưa thực hiện: 0 người tham gia.** Không coi Sprint 1
đã nghiệm thu đầy đủ hoặc balance/độ vui đã được kiểm chứng.

Theo làm rõ “làm bản web”, phạm vi hiện tại là desktop web Chromium; QA điện
thoại thật hoãn, không tạo ứng dụng Android. Xem [ma trận thiết bị](device-matrix.md).

## Những gì đã thực hiện

- Thêm scenario Lite vào `perf:audit` và `perf:soak`, giữ các scene cũ. Đo
  startup cache lạnh/ấm, request/byte truyền thực, ảnh còn tải, frame time cả
  khoảng đo, diagnostics gần nhất và nhiều lượt replay qua UI/input thật.
- Có fixture HTTP gzip/cache chỉ trên localhost qua `pnpm perf:serve`; không
  cần backend để chơi solo, không thêm dependency hoặc dịch vụ production.
- Sửa diagnostics bỏ sót Sprite atlas và gauges còn số cũ sau cleanup. Thêm
  `liteRulesMs`/`liteSessionActive` chỉ khi bật `?perf`, không cập nhật React
  state theo frame hoặc đổi authority.
- Thêm kiểm tra ba seed × hai kit, movement và kết thúc sạch, bên cạnh bộ
  gameplay/visual/audio/navigation đã có. Giữ [seed fixtures](seed-fixtures.json).
- Chuẩn bị [guide playtest](playtest-guide.md), [phiếu trống](templates/playtest.csv),
  [ma trận QA](qa-matrix.md) và [findings](findings.md).

Luật/seed version `lite-1`, quota, damage, thời lượng, collision, AI, extraction,
save và dependency giữ nguyên. Dùng lại SVG nội bộ nguyên trạng làm favicon,
đồng bộ provenance/manifest để sửa request 404; không tạo asset mới. Ảnh QA là
bằng chứng render, không phải nội dung sản phẩm hoặc art mới cần import vào manifest.

## Kết quả kỹ thuật

| Phép kiểm tra                                                     | Kết quả                                                                                                      |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `pnpm check` baseline, được phép localhost                        | Pass: format/lint, assets/content, typecheck, 628 Vitest pass/11 PostgreSQL skip, Node tests và build.       |
| Hai lượt E2E Lite baseline, một worker                            | 26/26 pass.                                                                                                  |
| `pnpm check` sau patch diagnostics/tools                          | Pass: 630 Vitest pass/11 PostgreSQL skip; Node tests gồm bốn ca mới cho percentile/transfer/gzip/cache/path. |
| E2E gameplay + seed/kit + visual + architecture trước sửa favicon | **50/50 pass** qua hai lượt cùng cấu hình, một worker.                                                       |
| Sau sửa favicon: `pnpm check` và entry/history hai lượt           | Pass: 630 Vitest/11 DB skip, mọi gate và build; 2/2 E2E entry pass, không response lỗi.                      |
| Playtest người mới                                                | Chưa chạy; không thay bằng automation.                                                                       |

Lint/boundaries và typecheck đã chạy lại sau các chỉnh sửa công cụ/test cuối và pass.

Lượt sandbox đầu bị `listen EPERM`, không tính pass. PostgreSQL vẫn thiếu DB
fixture; không suy nghiệm thu online persistence từ test skip. Build còn cảnh
báo chunk lớn Rapier/Three và annotation dependency Zod.

## Performance và giới hạn

Kết quả verified sau sửa favicon, không có lỗi tải:

| Phép đo                           | Kết quả trên host đã ghi                                                               |
| --------------------------------- | -------------------------------------------------------------------------------------- |
| Startup cold p75, năm mẫu         | **3,174 giây** đến playable; khoảng 2,60 MB truyền tới mốc đó, còn ảnh đang tải.       |
| Toàn bộ tải tiếp đến network idle | **3.296.378 byte** cho mỗi cold sample, không request pending; có gzip thật.           |
| Startup warm p75, năm mẫu         | **1,806 giây**, 596 byte HTTP; asset phục vụ từ cache.                                 |
| Route quota qua input thật        | Success, thu hồi **80/70**; xem raw để biết thời gian, frames và threat trong lượt.    |
| Soak audio từng phiên             | Warm-up + 10 lượt đo đều Withdrawn 25/70; HP/túi replay sạch và cleanup counters về 0. |
| Tương thích soak cũ               | Prototype warm-up + 3 lượt, không lỗi, canvas sau exit bằng 0.                         |

Nguồn: [startup verified](../../performance/sprint1-web-startup-verified.json),
[route quota](../../performance/sprint1-web-quota.json),
[soak audio](../../performance/sprint1-web-replay-audio-soak.json),
[soak prototype](../../performance/sprint1-legacy-prototype-soak.json).
Các số cold/warm không cộng raw dist, không là phép đo public hosting. Mục
tiêu thử nghiệm ≤5 MB/≤10 giây đạt trong điều kiện host này; mobile chưa đo.

Môi trường: Apple M4, RAM 32 GiB, Darwin 24.6.0, Node 22.22.3, Chromium
159.0.8154.6 headless, viewport 1280×800. Preference global chọn Low/adaptive off,
nhưng LiteScene ép **Low/adaptive on**; DPR thực được ghi trong gauges (1 trên host này). Renderer báo
`ANGLE Metal Renderer: Apple M4`; đây không phải phép đo mobile hoặc máy yếu.

- [Startup thăm dò](../../performance/sprint1-web-startup.json): năm cặp cold/
  warm đã chạy và smoke scene `main` cũ không lỗi. Đây là revision đo đầu,
  có request còn tải tại playable; số toàn bộ tài nguyên tải tiếp được đo
  riêng ở các revision sau, không coi bytes chưa tải là đã tối ưu.
- [Whole-clock](../../performance/sprint1-web-deadline.json): Timeout thật
  `4:00`, khoảng lấy mẫu rAF 239,77 giây sau playable; 14.376 frame, khoảng
  59,96 FPS, p95 16,7 ms, max 183,2 ms. Script đứng ở khu vào; kết quả này
  không thay benchmark route khám phá/né ma hoặc test độ vui.
- [Soak đầu](../../performance/sprint1-web-replay-soak.json): warm-up + mười
  lượt đo, đều nhặt 25 điểm/rút Withdrawn/replay sạch. DOM 193 nodes, một
  document, 190 listeners; canvas/session/resource gauges về 0 và PCM/audio
  sau kết quả về 0. Heap sau GC từ lượt đo đầu đến cuối: 18.222.568 →
  19.969.208 byte; đuôi tăng chậm hơn nhưng **chưa chứng minh hết leak**.
  Audio bật ở warm-up; snapshot đầu các lượt đo kế tiếp còn locked trước
  gesture tiếp theo, nên chưa dùng lượt này làm bằng chứng audio live đủ
  mọi phiên. Công cụ đã bổ sung xác nhận nút mute ở từng phiên cho lượt cuối.
- [Soak có xác nhận audio từng phiên](../../performance/sprint1-web-replay-audio-soak.json):
  warm-up + mười lượt đều thành công, PCM live/beds đã bật và sau kết quả
  về 0. Heap sau GC của mười lượt đo: 18.213.384 → 19.729.980 byte;
  listeners/DOM/canvas/session counters vẫn ổn định. Tiếp tục giữ kết luận
  chưa chứng minh hết leak; không suy toàn bộ native/GPU memory từ counters.
- [Lượt startup bắt lỗi favicon](../../performance/sprint1-web-startup-final.json)
  có outcome chơi hợp lệ nhưng command **exit 1** vì 404. Giữ riêng làm
  evidence finding, chưa dùng như một lượt kiểm tra tải trang đã pass.

Mạng đo: HTTP gzip trên `127.0.0.1:4183`, CDP 10 Mbps/latency 80 ms. Tách
encoded transfer, decoded body và inventory dist; ghi request pending/cache.
`networkIdleMs` có cả khoảng yên 500 ms, không là thời điểm decode ảnh.

rAF đo frame scheduling của trang trong khoảng công cụ tương tác, không
phải chỉ thời gian GPU. Metrics trong observations vẫn là cửa sổ gần nhất
tối đa 1.800 mẫu; source texture estimate không là VRAM. Startup năm mẫu/cache
mode mang tính thăm dò. Không dùng kết quả một host để tuyên bố đạt mọi mobile,
browser, hosting/CDN hoặc không còn leak WASM/native/GPU.

Các revision đầu có `warmupSeconds: 3` từ metadata dùng chung của tool cũ;
Lite không thực hiện warm-up ba giây đó. Revision mới ghi warm-up riêng theo
scene: Lite 0, legacy 3. Dùng các mốc và khoảng đo thực trong từng result.
Tương tự, `quality`/`adaptiveResolution` ở metadata công cụ là preference yêu
cầu; profile Lite vẫn ép Low/adaptive on. Không diễn giải chúng như quality
renderer đã áp dụng nếu khác luật profile; đọc DPR thực trong observations.

[Command/exit codes và hash đối chiếu](validation.json), [log check mới nhất](logs/check-verified.txt),
[50 ca E2E](logs/e2e.txt), [entry sau favicon](logs/favicon-e2e.txt).

## Việc còn lại và Sprint 2

1. **S1-06:** điều phối 5–8 người mới bằng bộ playtest đã chuẩn bị, ghi dữ liệu
   thật và sửa finding nếu có. Chưa có dữ liệu để chốt cân bằng/onboarding.
2. **Sprint 2:** tách entry/build Lite trên cùng source, loại graph/controller
   ngoài scope khỏi bản Lite và xác nhận không đọc/ghi tiến trình các hệ cũ.
3. Điều tra heap sau nhiều lượt hơn/heap snapshots; không gọi GPU counters
   về 0 là chứng minh toàn bộ bộ nhớ đã giải phóng. Tối ưu theo retained data.
4. Kiểm tra hosting có nén/cache thật và browser/thiết bị mục tiêu tiếp theo.
   Mobile thật là QA riêng; co-op cùng map chưa được triển khai trong sprint này.

Backlog Sprint 2 đề xuất, **chưa khởi động**:

| ID    | Ưu tiên | Task và điều kiện nghiệm thu                                                                                                                                                  |
| ----- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S2-01 | P0      | Chốt graph/entry Lite: manifest import và request chứng minh không khởi tạo base/character/economy/story controller trong boot Lite; giữ entry full/dev.                      |
| S2-02 | P0      | Build Lite trên cùng source: command/output riêng, assets đúng scope, chạy solo khi backend tắt; regression chuẩn bị → kết quả → replay và config parity. Phụ thuộc S2-01.    |
| S2-03 | P1      | Điều tra retained heap: soak dài hơn cùng seed/audio, snapshot trước/sau, phân biệt warm-up/JIT/automation với object giữ lại. Chỉ sửa khi có retained-path evidence.         |
| S2-04 | P1      | Kiểm production hosting/browser matrix: nén/cache xác nhận, tải/ready nhiều mẫu, thiết bị mục tiêu được ghi rõ. Chuẩn bị artifact và cấu hình trước khi xin xuất bản nếu cần. |

## Tái lập

[Hướng dẫn công cụ và lệnh đầy đủ](../../../tools/README.md#benchmark-web-lite--sprint-1).
Kiểm thử web production dùng `pnpm check`, sau đó:

```sh
pnpm exec playwright test tests/e2e/lite-game.spec.ts tests/e2e/lite-baseline.spec.ts tests/e2e/visual-quality.spec.ts tests/e2e/architecture.spec.ts --workers=1 --repeat-each=2
```

Để thử thủ công trên máy đang phục vụ: `pnpm build`, `pnpm perf:serve`, mở
`http://127.0.0.1:4183/`. Fixture chỉ loopback; chưa phải link phát hành public.
Chạy benchmark từng lượt riêng, giữ cùng seed/kit/network/quality và lưu
phase mới; không overwrite evidence cũ để che lỗi hoặc gộp kết quả khác cấu hình.

Ảnh render thật tại bước thu đủ quota trong regression cuối:

![Kho 3D và túi 80/70 trước khi quay về extraction](images/quota-recovery.png)
