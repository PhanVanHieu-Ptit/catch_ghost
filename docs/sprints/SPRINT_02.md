# Sprint 2 — Bàn giao MVP web solo chơi được

Ngày lập và hoàn thành engineering: **24/12/2026**.
Trạng thái: **MVP web solo đã đóng gói và kiểm tra**.
Ưu tiên mới của chủ dự án: chơi được trước, đơn giản, ít thời gian triển khai;
tối ưu sau. Kế hoạch này thay ưu tiên tách build/tối ưu Sprint 2 trước đây.

## Mục tiêu và baseline đầu sprint

Bàn giao bản web để mở trình duyệt và chơi trọn vòng:
**chuẩn bị → vào kho → nhặt đồ → tránh ma → rút lui → kết quả → chơi lại**.
Đây là **MVP solo để chơi thử**, chưa phải MVP co-op P1 trong GDD.

Code đã có vòng này tại `/` và `/#lite`, gồm hướng dẫn, pause, settings,
VI/EN và touch. `LiteRun`, `LiteSession`, `LiteGame` và các test hiện có là
nền triển khai; không xây lại game. Shell `App.tsx` vẫn ghép các hệ thống cũ,
chưa có build Lite riêng. [Sprint 1](../testing/sprint-01/README.md) đã bàn giao
engineering web; playtest người mới còn **0 người**, mobile thật chưa kiểm.
Đây là baseline trước triển khai; kết quả Sprint 2 ở phần bàn giao cuối tài liệu.

Giữ baseline [Lite](../LITE_GAMEPLAY.md): một kho, một ma, ba loại cổ vật/sáu
instance, hai kit, 240 giây, quota 70. Desktop web Chromium là phạm vi nghiệm
thu; giữ điều khiển touch đang có nhưng chưa chứng nhận mobile.

## Backlog theo thứ tự thực hiện

| ID     | Việc cần làm                                           | Hoàn thành khi                                                                                                                                                                                        |
| ------ | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S2-M01 | Chạy bản hiện có, xác định lỗi cản trở vòng chơi       | Có danh sách ngắn lỗi tái hiện được; dùng test/seed Sprint 1, không audit lại toàn dự án. Nếu không có lỗi thì đi tiếp.                                                                               |
| S2-M02 | Sửa lỗi chặn và chỗ khiến người chơi không biết làm gì | Có thể bắt đầu, nhặt đồ, nhận biết nguy hiểm, tìm đường rút, hiểu kết quả và chơi lại. Tận dụng hướng dẫn/HUD hiện có; không thiết kế lại UI.                                                         |
| S2-M03 | Đóng gói bản web chơi thử                              | Có production build và hướng dẫn chạy static, chơi được khi không chạy Colyseus/PostgreSQL/Redis. Mở thẳng Lite; đường quay về/chơi lại hoạt động, không dẫn người thử sang lab hoặc luồng ngoài MVP. |
| S2-M04 | Kiểm tra bản cuối và bàn giao                          | Vòng thắng, thua, rút sớm, pause và replay đúng; có artifact, cách chạy, kết quả kiểm tra và lỗi còn mở.                                                                                              |

Dev phụ trách S2-M01…04; chủ dự án thử bản bàn giao khi có thể. Không cần team
agent hoặc chia nhiều nhánh triển khai cho phạm vi này.

**Cách làm S2-M02:** ưu tiên crash, kẹt điều khiển/cửa, nhặt hoặc mất đồ sai,
không rút được, sai kết quả, replay mang state cũ. Chỉ sửa onboarding khi có
vấn đề quan sát được; tối đa ba chỉnh sửa UX nhỏ ngoài lỗi chặn. Copy dùng khóa
VI/EN, giữ mute/captions, reduced motion và preferences hiện có.

**Cách làm S2-M03:** thử build hiện có trước. Nếu cần, thêm entry/composition
Lite mỏng dùng chung `LiteGame` và settings; chỉ ghép phần cần để chơi. Không
fork simulation/config, không refactor toàn workspace hoặc buộc phải loại sạch
mọi module khỏi bundle. Giữ full/dev và save cũ. Có thể giữ dependency/code
chưa dùng trong artifact nếu không cản chạy solo. Chưa yêu cầu PWA/offline.

Đầu ra gồm thư mục build, lệnh phục vụ static đã kiểm và hướng dẫn ngắn trong
README. Có thể bàn giao artifact trước khi có hosting; URL public chỉ ghi khi
đã triển khai và kiểm thực tế, không là điều kiện chặn sprint.

## Giới hạn công sức

- Dự kiến **2–3 ngày engineering**, là timebox tham khảo, chưa phải cam kết.
  Ngày đầu S2-M01/02; ngày hai S2-M03/04; phần dự phòng dành cho lỗi chặn.
- Làm từng patch nhỏ, đọc đúng module, dùng lại test/tool; không tạo framework,
  dependency, báo cáo audit hoặc tài liệu đặc tả mới khi không cần.
- Nếu không có lỗi cần sửa, chuyển thẳng sang đóng gói và bàn giao, không thêm
  việc để lấp sprint. Khi thiếu thời gian, cắt polish và việc tùy chọn trước;
  lỗi chặn còn mở thì báo bản chưa đạt, không bỏ kiểm tra để gọi hoàn thành.
- Giữ luật/balance hiện tại. Nếu buộc phải đổi gameplay, đồng bộ contract,
  đặc tả Lite, JSON runtime/mirror/schema liên quan và acceptance cùng patch.

## Kiểm tra và Definition of Done

- [x] Mở production build trên Chromium desktop, không chạy backend; đi từ
      chuẩn bị tới điều khiển nhân vật và nhặt được đồ thật.
- [x] Chơi lấy đủ quota, gặp/né ma và rút thành công; kiểm rút sớm. Kết quả
      phản ánh đồ đã rút, không dùng debug cấp đồ hoặc ép outcome.
- [x] Kiểm Dead/Timeout/Abandoned bằng core/session tests hiện có; kiểm kết quả
      và replay qua UI, chạy liên tiếp ba lượt để bắt state/input tồn dư.
- [x] Pause/resume, mute/captions, VI/EN và settings còn hoạt động; đổi tab hoặc
      trở lại lượt không làm kẹt input. Không lỗi crash/soft lock còn mở.
- [x] Chạy `pnpm check` trên mã cuối và E2E Lite bằng
      `pnpm exec playwright test tests/e2e/lite-game.spec.ts tests/e2e/lite-baseline.spec.ts --workers=1`
      sau build. Nếu có entry riêng, smoke thêm chính artifact đó với backend
      tắt; các test full/dev hiện có vẫn giữ. Chỉ thêm test cho bug/hành vi mới.
- [x] Bàn giao build, hướng dẫn và kết quả pass/fail/skip; chưa kiểm thì ghi rõ.

Không chạy lại benchmark/soak dài mặc định. Chỉ đo và sửa hiệu năng nếu có giật,
treo hoặc tăng tài nguyên khiến không hoàn thành/replay được trên máy nghiệm thu.
Không dùng budget MB/FPS/mobile làm gate của MVP desktop lần này.

## Hoãn sau MVP

- Tách dependency graph sâu/build Lite tối ưu (**S2-01 cũ**), nén/texture/CDN
  và ngân sách máy yếu (**S2-02 cũ**), điều tra heap dài (**S2-03 cũ**).
- Co-op cùng map, tài khoản, backend mới, progression, economy, base/campaign,
  capture/minigame, map/ma mới và nâng cấp mỹ thuật.
- QA mobile thật và playtest 5–8 người của Sprint 1 giữ trạng thái chờ; không
  chặn engineering Sprint 2. Có thể thử nhanh với chủ dự án hoặc 1–2 người
  sẵn có, dùng guide cũ, ghi đúng số thực; không chờ tuyển đủ người mới giao build.

MVP engineering hoàn thành không đồng nghĩa đã kiểm chứng độ vui, balance,
mobile hoặc co-op. Chọn việc tiếp theo từ phản hồi bản chơi thử.

## Bàn giao 24/12/2026

**S2-M01…04 hoàn thành.** [Báo cáo và evidence](../testing/sprint-02/README.md):
`pnpm check` pass (630 Vitest pass/11 PostgreSQL skip), E2E Lite **21/21** không
backend, full/dev regression **25/25**. AI/counterplay và các terminal được
kiểm bằng core/session tests; browser chơi thật nhặt đồ/rút lui, không ép outcome.
ZIP được giải nén ngoài repository và smoke qua Python static HTTP thành công.

Artifact `dist/lite/`, gói `dist/da-hanh-mvp-web.zip`; lệnh chạy ở README.
Chưa có người mới playtest hoặc QA điện thoại thật; không tính chúng là pass.
