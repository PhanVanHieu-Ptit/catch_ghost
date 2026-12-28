# Xác minh và chạy thoát — kiểm chứng 28/12/2026

Phạm vi: [contract mini2d-2](../../MINI_GAME_2D_PRESSURE.md), entry solo 2D.
Giữ một ga/sáu hồ sơ và dữ liệu nhật ký v1; thêm hành động xác minh có hủy,
lời đáp tại hiện trường, báo động và hạn rút 35–45s. Tuning và schema runtime /
design mirror đã đồng bộ; không có dependency hoặc tài sản ngoài mới.

## Kiểm tra cuối

| Lệnh                                                                                                 | Kết quả                                                                                                            |
| ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `pnpm test`                                                                                          | 657 Vitest tests pass; 11 PostgreSQL tests skip vì không có `ECONOMY_TEST_DATABASE_URL`; các tool/asset tests pass |
| `pnpm typecheck`                                                                                     | Pass                                                                                                               |
| `pnpm lint`                                                                                          | Pass, gồm ranh giới module và cycle check                                                                          |
| `pnpm format:check`                                                                                  | Pass                                                                                                               |
| `pnpm content:mini2d:check`                                                                          | Pass, runtime/design/schema khớp                                                                                   |
| `pnpm build`                                                                                         | Pass                                                                                                               |
| `pnpm build:lite`                                                                                    | Pass                                                                                                               |
| `PLAYWRIGHT_LITE_PORT=4297 pnpm exec playwright test --config=playwright.lite.config.ts --workers=1` | 9/9 Chromium tests pass                                                                                            |
| `git diff --check`                                                                                   | Pass                                                                                                               |

[Log test](logs/tests.txt), [typecheck](logs/typecheck.txt),
[build full](logs/build-full.txt), [build Lite](logs/build-lite.txt),
[Playwright](logs/mini2d-browser.txt). Build còn cảnh báo chunk lớn và annotation
của dependency Zod hiện có; không có lỗi build. Sandbox chặn mở localhost
(`EPERM`); test HTTP/WebSocket/browser được chạy lại ngoài sandbox. Cổng 4283
đang có tiến trình khác, dùng riêng 4297 và không dừng phiên của người dùng.

## Hành vi đã kiểm chứng

- Chặn nối dây khi thiếu đồ hoặc sai loại bằng chứng; ưu tiên điểm xác minh
  hơn món dự phòng nằm cùng chỗ khi túi đã đủ. Sáu điểm không nằm trong tường,
  nối được tới cửa, độ dài đường về nằm trong cửa sổ thoát khi không có ma.
- Channel 2s bị ngắt/reset bởi di chuyển hoặc sát thương, không cho thả đồ khi
  đang giữ dây; có thể tương tác lại. Alarm có cảnh báo 2,5s trước truy đuổi,
  không reset deadline bằng tương tác. Hết giờ/sát thương trước commit.
- Rút túi đầy khi chưa xác minh vẫn cần xác nhận; nhấn tương tác lặp không
  bỏ qua xác nhận. Withdrawn giữ cargo nhưng không mở hồ sơ kế. Success chỉ
  đóng một lần và replay không giữ alarm/đồ cũ.
- Core integration chạy **cả sáu hồ sơ bằng di chuyển và AI thực**, không tắt
  ma/teleport nhân vật/đổi clock để đạt kết quả. Các test logic biên riêng dùng
  fixture vị trí nhằm tái hiện đúng thời điểm ngắt/hết giờ.
- Browser đi thật qua collider Rapier, thu ba loại cổ vật, giữ dây, chạy thoát
  và chọn debrief ở hồ sơ đầu/cuối; score 105, journal/reload/ending đúng.
  Kịch bản giữ stamina theo HUD, chạy khi cảnh giác và tương tác lại nếu tín
  hiệu bị ngắt. Không mock HP, cargo, AI, physics hoặc result.
- Pause/nhật ký, VI/EN, màn 390×844, lỗi tải art/retry và pause lúc đang tải
  vẫn hoạt động. Phím đèn đúng binding mặc định **U**, hiển thị cả trong hướng
  dẫn; F trong tài liệu/test cũ không khớp binding thực và đã sửa.

Bản thử đầu để giữ dây 3–4s gây quá nhiều ngắt trong lúc đứng yên ở tuyến
trung tâm; bản cuối giảm còn 2s, vẫn giữ quy tắc ngắt khi trúng đòn và tăng tốc
đuổi sau xác minh. Các lượt thử trước đó có thất bại do AI bắt được nhân vật;
9/9 ở trên là lượt suite đầy đủ sau khi chốt tuning và input phản ứng.

## Ảnh runtime

- [Lời đáp, alarm và hướng rút](images/mini2d-escape.png).
- [HUD và điều khiển màn hình hẹp](images/mini2d-mobile.png).
- [Kết cục hồ sơ cuối](images/mini2d-story-ending.png).

## Giới hạn

Chưa playtest người thật, thiết bị cảm ứng thật, gamepad hoặc kiểm chứng mọi
seed/tuyến đi. Mô phỏng đường về không chứng minh mọi quyết định đều sống sót;
đi/đứng giữa ma vẫn có thể thua. Một map, cùng cơ chế xác minh với sáu địa điểm /
lời thoại, chưa có sáu dạng nhiệm vụ riêng hoặc nhánh world theo debrief.
Tests pass chứng minh hành vi chạy được, không chứng minh độ hấp dẫn hoặc
balance đã đạt. Chưa nghiệm thu P0/P1/co-op từ phần thay đổi này.
