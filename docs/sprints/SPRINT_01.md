# Sprint 1 — Kiểm chứng và ổn định vòng solo Lite

Ngày lập: **23/12/2026**. Bắt đầu thực hiện: **24/12/2026**.
Trạng thái: **Engineering web đã hoàn thành; playtest người mới chờ điều phối để nghiệm thu đầy đủ**.
Nguồn: [đánh giá web lite](../WEB_LITE_REASSESSMENT.md),
[roadmap](../ROADMAP.md), [kiến trúc](../ARCHITECTURE.md) và
[luật Lite hiện tại](../LITE_GAMEPLAY.md).

**Làm rõ phạm vi 24/12/2026:** người dùng ưu tiên “làm bản web”. Sprint này
kiểm chứng desktop web trên Chromium và viewport/touch giả lập. Android thật
chuyển sang QA thiết bị sau, không chặn bàn giao engineering web. Các yêu cầu
Android gốc bên dưới được giữ làm lịch sử; dùng [ma trận hiện hành](../testing/sprint-01/device-matrix.md)
khi nghiệm thu. Playtest người mới vẫn cần người tham gia thật.

## Mục tiêu và phạm vi

Có bản solo để thử nghiệm với người mới, số đo hiệu năng đúng vòng Lite và
danh sách vấn đề đã phân loại; sửa các lỗi cản trở vòng chơi trước khi tách
build ở Sprint 2. Demo cuối sprint: **chuẩn bị → khám phá → nhặt đồ → né/nấp
→ rút lui → kết quả → chơi lại**, kèm bằng chứng kiểm tra.

Giữ baseline: một kho, một ma, ba loại cổ vật/sáu instance, hai kit,
240 giây, quota 70, fixed step 30 Hz và HUD 10 Hz. Chưa đổi balance để làm
test hoặc benchmark qua. Nếu playtest cho thấy cần đổi luật, ghi thành task
riêng có design contract, đặc tả, JSON/mirror/schema và acceptance đồng bộ.

Ngoài phạm vi: build Lite riêng, thêm map/ma, co-op cùng map, voice, tài khoản,
progression, economy, campaign và thay stack. Giữ source, save và regression
tests của các hệ thống cũ. Sprint này không nghiệm thu mobile toàn diện hoặc
sản phẩm co-op hoàn chỉnh.

Bắt đầu engineering ngày 24/12/2026; chưa ấn định ngày nghiệm thu toàn sprint
vì còn lịch người chơi thử. Engineering/automation do Codex thực hiện; vai trò
điều phối người chơi chưa gán người. P0 là việc bắt buộc cho mục tiêu sprint,
không phải mốc GDD.

## Backlog

| ID    | Task                                        | Ưu tiên | Vai trò                 | Phụ thuộc                   | Trạng thái                                       |
| ----- | ------------------------------------------- | ------- | ----------------------- | --------------------------- | ------------------------------------------------ |
| S1-01 | Chốt baseline, seed và ma trận thiết bị     | P0      | Dev + QA + chủ dự án    | —                           | Xong baseline web; mobile thật hoãn              |
| S1-02 | Bổ sung benchmark và replay soak cho Lite   | P0      | Dev                     | S1-01                       | Xong benchmark/soak web                          |
| S1-03 | Kiểm tra vòng chơi và regression baseline   | P0      | Dev + QA                | S1-01                       | Xong: 50 E2E + 2 ca entry sau favicon            |
| S1-04 | Chuẩn bị bộ playtest người mới              | P0      | Design/QA               | S1-01                       | Xong bộ hướng dẫn/phiếu                          |
| S1-05 | Đo baseline trên thiết bị thật              | P0      | QA + người giữ thiết bị | S1-02, S1-03                | Xong Chromium desktop; mobile thật hoãn          |
| S1-06 | Playtest 5–8 người mới, hai lượt/người      | P0      | Design/QA + chủ dự án   | S1-03, S1-04                | Chờ người thử: 0/5–8                             |
| S1-07 | Sửa lỗi chặn và tối đa ba vấn đề ưu tiên    | P0      | Dev                     | Từng finding từ S1-03/05/06 | Xong favicon/diagnostics; heap theo dõi S2       |
| S1-08 | Kiểm tra lại, demo và chốt backlog Sprint 2 | P0      | Dev + QA + chủ dự án    | S1-01…07                    | Đã bàn giao engineering; chờ playtest nghiệm thu |

### S1-01 — Chốt baseline, seed và ma trận thiết bị

- Ghi commit, working tree, Node/pnpm, cấu hình, môi trường chạy và kết quả
  kiểm tra mới. Bảo toàn thay đổi tài liệu đánh giá đang có trong working tree.
- Chọn ít nhất ba seed hợp lệ, chạy cả hai kit. Ghi seed/version và đường đi
  dùng lại cho benchmark; không giả định seed nào cũng có cùng placement.
- Chốt máy desktop và ít nhất một Android thật để đo; ghi model, OS,
  browser/version, viewport, quality, nguồn điện và điều kiện mạng. iOS/tablet
  ghi riêng là có trong ma trận hay hoãn, không suy rộng từ Android/giả lập.
- Rà lại trạng thái các issue roadmap cũ; không mở lại lỗi đã sửa chỉ vì
  mục lịch sử vẫn liệt kê lỗi đó.

**Nghiệm thu:** có manifest baseline và ma trận thiết bị; mỗi nền tảng thiếu
thiết bị được ghi rõ chờ bổ sung. Dùng [evidence ngày 23/12](../reviews/2026-12-23-web-lite.json)
làm tham chiếu lịch sử, không đổi tên thành kết quả của sprint.

### S1-02 — Bổ sung benchmark và replay soak cho Lite

Nguồn cần sửa: [performance audit](../../tools/performance-audit.mjs),
[performance soak](../../tools/performance-soak.mjs), metrics hiện có và
[LiteSession](../../apps/client/src/runtime/LiteSession.ts).
Audit hiện chưa nhận scene Lite; soak hiện đi qua prototype.

- Thêm scenario Lite vào công cụ hiện có, giữ các scenario cũ chạy được.
  Mở rộng thời gian đo phù hợp lượt 240 giây; không dùng mẫu vài giây thay
  cho whole-run hoặc tự bỏ lỗi để xuất báo cáo thành công.
- Ghi riêng mốc mở trang, hiện chuẩn bị, bấm bắt đầu và điều khiển được.
  Đo ít nhất năm lần cache lạnh và năm lần cache ấm cho một cấu hình mạng;
  công bố từng mẫu và cách tính p75, ghi giới hạn của mẫu nhỏ.
- Đo request/byte truyền đến khi điều khiển được, phân biệt transfer thực,
  nội dung giải nén và inventory dist. Chỉ so budget tải với môi trường có
  nén HTTP được xác nhận; Vite preview không tự là bằng chứng nén production.
- Ghi frame time p50/p95, FPS, thời gian simulation/physics nếu có và các đoạn
  giật khựng. Chạy kịch bản nhặt đồ, gặp ma, trở về và kết thúc lượt thật.
- Soak một lượt warm-up rồi mười lượt vào/chơi/kết thúc/replay; ghi độ dài và
  outcome từng lượt. Lượt rút sớm không thay bằng chứng whole-run 240 giây.
  Theo dõi heap sau GC khi công cụ hỗ trợ, GPU resources, listeners và audio/
  physics cleanup; không suy toàn bộ VRAM từ bộ đếm texture/geometry.
- Ghi commit/config/seed/kit/browser/quality/network, lỗi và file đầu ra.
  Nếu dùng Chromium software rendering/headless, ghi rõ; không coi là GPU mobile.
  Metrics lưu cục bộ theo phiên đo, không thêm dịch vụ telemetry.

**Nghiệm thu:** một lệnh có tài liệu tái lập scenario Lite và một lệnh soak;
báo cáo có mẫu thô, metadata, lỗi/giới hạn và so sánh được trước/sau patch.
Chạy lại smoke công cụ trên ít nhất một scene cũ để kiểm tương thích.

### S1-03 — Kiểm tra vòng chơi và regression baseline

Tái dùng [Lite E2E](../../tests/e2e/lite-game.spec.ts),
[LiteRun tests](../../apps/client/src/runtime/LiteRun.test.ts),
[LiteSession tests](../../apps/client/src/runtime/LiteSession.test.ts) và
[acceptance matrix](../design/acceptance-matrix.md).

- Kiểm quota/extraction Success, rút sớm có đồ, HP hết, timeout, abandon và
  replay không mang state/custody/input từ lượt trước. Phủ bằng core/session
  tests trước; chỉ thêm E2E cho hành vi xuyên UI/world chưa có bằng chứng.
- Kiểm pickup/drop bị chặn, slot/kg, LOS/cover, cửa, nấp và đòn có báo trước;
  outcome đúng với contract, không cấp đồ hoặc điểm trùng.
- Kiểm pause/blur/tab ẩn, load bị hủy, mất WebGL, lỗi tải sprite/fallback,
  remap, mute, reduced motion, VI/EN và touch hai ngón/nhả pointer.
- Chạy lại nhóm E2E Lite ít nhất hai lượt cùng cấu hình. Nếu flaky, lưu
  trace, xác định nguyên nhân; không nới assertion, teleport hoặc đổi motor/
  tuning để làm test qua. Tách lỗi baseline, lỗi môi trường và regression.

**Nghiệm thu:** matrix ghi pass/fail/skip kèm test/log; mọi lỗi chặn bắt đầu,
kết thúc, replay, mất/nhân đôi đồ có ticket tái hiện để S1-07 xử lý.
Không tạo lại test đã đủ coverage chỉ để tăng số lượng.

### S1-04 — Chuẩn bị bộ playtest người mới

- Tạo kịch bản hai lượt: lượt đầu tự đọc hướng dẫn và tự khám phá; lượt hai
  tự chọn chơi lại/kit. Người điều phối chỉ hỗ trợ khi bị kẹt, ghi thời điểm
  và nội dung hỗ trợ để không tính là người chơi tự hiểu.
- Biểu mẫu ghi: hiểu mục tiêu/rút lui lúc nào, nhặt món đầu khi nào, có thấy
  cue nguy hiểm, có cân nhắc lấy thêm hay về, lý do chết/rút sớm, mức thoải
  mái với kinh dị và có tự muốn chơi thêm không.
- Dùng mã người thử; ghi thiết bị/input/seed/kit/build. Không đưa tên, email,
  giọng nói hoặc video người chơi vào repository. Đo thời gian và quan sát
  hành vi; không hỏi dẫn dắt kiểu “game vui đúng không”.

**Nghiệm thu:** có hướng dẫn người điều phối, phiếu trống, cách phân loại
finding và đường chạy bản thử tái lập được. Chưa coi là đã có người tham gia.

### S1-05 — Đo baseline trên thiết bị thật

- Dùng build production cùng baseline cho desktop và Android đã chọn. Ghi
  điều kiện phục vụ/nén HTTP, cache và mạng thực hoặc throttle 10 Mbps/RTT
  80 ms; không gọi mạng thực chưa kiểm soát là đúng profile throttle.
- Đo đủ lượt 240 giây, tương tác/né ma và kết quả; chạy cả hai kit, đổi seed,
  kiểm touch/look đồng thời, xoay màn hình, app background rồi trở lại.
- Kiểm âm thanh/autoplay, tín hiệu thay thế khi mute, cỡ chữ/nút, focus và
  nhiệt/hiện tượng giảm hiệu năng theo thời gian nếu quan sát được.
- Chạy soak trên môi trường có thể đo; các chỉ số thiết bị không hỗ trợ
  phải ghi unavailable, không điền số của Chromium desktop vào mobile.

**Nghiệm thu:** có báo cáo theo từng thiết bị và finding tái hiện được.
Đối chiếu mục tiêu thử nghiệm ≤5 MB đến playable, p75 ≤10 giây, mobile khoảng
30 FPS/p95 frame ≤50 ms; đây là budget đề xuất, chưa phải chứng nhận đã đạt.
Vượt budget vẫn là kết quả baseline hợp lệ và tạo task tối ưu; lỗi chặn vòng
chơi phải xử lý trước khi coi bản thử ổn định. Thiếu thiết bị giữ task chờ.

### S1-06 — Playtest 5–8 người mới

- Chủ dự án điều phối người tham gia và lịch thử; agent không tự liên hệ
  hoặc tuyển người. Dùng bộ S1-04 và cùng build đã qua kiểm tra chặn S1-03.
- Mỗi người tối đa hai lượt theo kịch bản; nếu bỏ cuộc hoặc từ chối lượt hai,
  ghi đúng sự kiện đó, không thay bằng người khác để làm đẹp tỷ lệ.
- Tổng hợp số người tự hiểu mục tiêu, cần hỗ trợ, hoàn thành/rút sớm, không
  hiểu nguyên nhân thua, quyết định tham thêm đồ và muốn chơi tiếp.
- Phân biệt quan sát, lời người thử, diễn giải và đề xuất sửa. Mẫu nhỏ mang
  tính khám phá, không suy thành tỷ lệ giữ chân của toàn bộ người chơi.

**Nghiệm thu:** có ghi chép đã ẩn danh, tóm tắt và danh sách finding theo mức
ảnh hưởng. Mỗi finding có build/seed/bối cảnh và bằng chứng. Chưa có đủ người
thì ghi số thực, giữ task chưa đủ mẫu; automation không thay thế playtest.

### S1-07 — Sửa lỗi chặn và tối đa ba vấn đề ưu tiên

- Nhận từng finding ngay khi S1-03/05/06 có kết quả, không cần chờ mọi phép
  đo hoàn tất. Ưu tiên crash/soft lock, sai custody/result, input bị giữ hoặc
  mất điều khiển, rồi mục tiêu/đường về/cue người mới không hiểu.
- Xử lý toàn bộ lỗi chặn trong phạm vi; chọn tối đa ba vấn đề bổ sung theo
  tần suất và mức ảnh hưởng. Không buộc phải có ba patch khi chưa có finding.
- Mỗi patch ghi cách tái hiện, trước/sau, module liên quan và regression test
  có ý nghĩa. UI copy dùng khóa VI/EN; giữ accessibility và settings đã lưu.
- Chỉ tối ưu khi đo được bottleneck và so cùng seed/kit/quality/network.
  Đổi timing, damage/quota, luật chết hoặc geometry ảnh hưởng gameplay phải
  đi kèm cập nhật thiết kế/config/acceptance; không gộp như chỉnh hình ảnh.

**Nghiệm thu:** lỗi chặn được tái kiểm trên môi trường từng gặp lỗi; patch
không làm mất luồng cũ, không giảm chất lượng/độ chính xác để che lỗi. Vấn đề
ngoài phạm vi có ticket chuyển sprint sau; chưa sửa thì không ghi resolved.

### S1-08 — Kiểm tra lại, demo và chốt Sprint 2

- Chạy `pnpm check`; chạy nhóm E2E Lite trên production build và các E2E
  consumer chịu ảnh hưởng. Kiểm tra lại đủ vòng chơi bằng desktop và thiết
  bị thật đã chọn sau patch; ghi riêng skip do DB/Pointer Lock/môi trường.
- Đo lại kịch bản bị ảnh hưởng bởi S1-07, giữ baseline gốc. Nếu có sửa
  onboarding, kiểm lại với người chưa xem bản cũ; ghi số mẫu thực tế.
- Demo hành vi từ chuẩn bị đến kết quả/replay, không dùng màn giả hoặc cấp
  kết quả từ debug. Đính kèm finding và giới hạn chưa giải quyết.
- Đề xuất Sprint 2 từ số đo: entry/build Lite riêng, loại dependency/controller
  ngoài scope và tải đúng lúc. Co-op cùng map vẫn là chặng sau, chưa tự mở task
  triển khai trong sprint này.

**Nghiệm thu:** có báo cáo sprint với task hoàn tất/chưa hoàn tất, command/
exit code, evidence trước/sau, lỗi còn mở và backlog Sprint 2 theo ưu tiên.

## Thứ tự thực hiện

1. S1-01 chốt baseline và khả năng có thiết bị/người thử ngay đầu sprint.
2. Sau đó S1-02, S1-03 và S1-04 có thể làm độc lập; không cần tạo team agent.
3. S1-05 và S1-06 dùng build đã kiểm tra; S1-07 xử lý finding khi xuất hiện.
4. S1-08 kiểm tra lại trên build cuối và tổng hợp kết quả.

Nếu chưa có thiết bị/người chơi, tiếp tục phần engineering/automation và
chuẩn bị kit thử nghiệm; ghi rõ S1-05/06 chờ điều phối. Không tự đổi yêu cầu
thành giả lập hoặc đánh dấu toàn sprint hoàn tất.

## Definition of Done và bàn giao

- [x] Baseline/version/seed/thiết bị và working tree đã ghi nhận.
- [x] Benchmark/soak chạy đúng Lite, có dữ liệu thô, metadata và hướng dẫn.
- [x] Vòng chơi/regression được kiểm tra; không gặp lỗi chặn trong các ca đã chạy trên
      phạm vi thiết bị chốt cho bản thử.
- [x] Đã đo Chromium desktop và touch/viewport giả lập theo phạm vi web làm rõ; Android thật hoãn, không tính pass.
- [ ] Playtest có 5–8 người mới; thiếu mẫu giữ task mở.
- [x] Patch được tái kiểm, tests/check phù hợp pass; skip/fail không tính pass.
- [x] Báo cáo nêu kết quả so budget, chưa đạt và phần chuyển Sprint 2.

Bàn giao tại [báo cáo Sprint 1](../testing/sprint-01/README.md): manifest baseline,
seed fixtures, performance/soak theo môi trường, logs kiểm tra, ma trận QA,
ảnh gameplay, bộ playtest và findings/Sprint 2. CSV hiện chỉ có header mẫu,
chưa có dữ liệu người tham gia.

Sprint hoàn tất khi các task bắt buộc có evidence; vượt budget hiệu năng có
thể chuyển thành mục tiêu tối ưu Sprint 2 nếu đã đo và không chặn bản thử.
Thiếu QA thiết bị/người thử chỉ cho phép báo **engineering hoàn tất, validation
còn thiếu**, không gọi Sprint 1 hoặc bản Lite đã nghiệm thu đầy đủ.
