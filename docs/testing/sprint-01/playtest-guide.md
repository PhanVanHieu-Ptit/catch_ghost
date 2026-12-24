# Bộ playtest Sprint 1 — người mới chơi bản web

Trạng thái: **đã chuẩn bị quy trình; chưa có kết quả người tham gia**.
Mục tiêu là quan sát khả năng hiểu và hứng thú với vòng solo hiện tại.
Không dùng automation hoặc người viết game thay số người chơi mới.

## Chuẩn bị

1. Điều phối 5–8 người chưa biết cách chơi Dạ Hành. Chủ dự án tự sắp xếp
   lịch; công cụ/agent không tự liên hệ người tham gia.
2. Dùng cùng build production đã kiểm tra. Ghi commit, hash config và phiên
   bản browser/OS/thiết bị/input trước mỗi phiên. Chạy `pnpm build`, sau đó
   `pnpm perf:serve`; mở `http://127.0.0.1:4183/` trên máy phục vụ. Đây là
   server kiểm tra loopback, không phải link public hoặc ứng dụng Android.
3. Browser profile mới hoặc đã được người dùng xác nhận có thể xóa preferences
   của profile thử riêng. Không xóa dữ liệu game trong profile cá nhân.
4. Người thử dùng UI bình thường, không bật `?perf`, DevTools hoặc cheat/debug.
   Luân phiên `sprint-01-a`, `sprint-01-b`, `sprint-01-c`; người thử tự chọn kit.
5. Phiếu [CSV trống](templates/playtest.csv) chỉ là template. Mỗi người dùng
   mã P01…P08; không đưa tên/email, video hoặc giọng nói vào repository.
6. Người điều phối nói: “Đây là bản web kinh dị nhẹ đang thử nghiệm. Bạn có
   thể dừng bất kỳ lúc nào. Hãy chơi theo hướng dẫn bạn thấy trên màn hình.”
   Không giải thích sẵn vị trí đồ, ma, đường rút hoặc kit tốt hơn.

## Lượt một — tự tìm hiểu

- Bấm giờ khi trang chuẩn bị hiện. Ghi khi người chơi nói đúng mục tiêu và
  cách kết thúc lượt; nếu chưa nói được thì ghi chưa hiểu, không đoán hộ.
- Để người chơi tự bắt đầu, di chuyển, nhặt đồ và quyết định trở về. Quan sát
  lần nhặt đầu, đi lạc, phản ứng trước tín hiệu ma và lý do đổi hướng/rút lui.
- Nếu bị kẹt hoặc yêu cầu giúp, hỗ trợ tối thiểu; ghi thời điểm, lời trợ giúp
  và việc có tiếp tục được không. Không tính sự hiểu sau trợ giúp là tự hiểu.
- Ghi outcome thật, thời gian và điểm rút được từ màn kết quả. Nếu người
  thử dừng trước khi hoàn thành, ghi bỏ cuộc/thời điểm/lý do; không bỏ mẫu đó.

## Sau lượt một

Hỏi trung tính và ghi lời người chơi tách khỏi diễn giải:

1. “Theo bạn mục tiêu của lượt vừa rồi là gì?”
2. “Điều gì khiến bạn quyết định lấy thêm đồ hoặc quay về?”
3. “Bạn nhận ra nguy hiểm bằng dấu hiệu nào?”
4. “Bạn hiểu vì sao lượt vừa rồi kết thúc như vậy không?”
5. “Có chỗ nào khiến bạn không biết phải làm gì tiếp theo?”

## Lượt hai — tự chọn chơi tiếp

Hỏi “Bạn có muốn chơi thêm một lượt không?”. Ghi cả từ chối và lý do.
Nếu đồng ý, để người chơi tự replay/chuẩn bị, chọn kit và thử chiến thuật
khác. Không ép đủ hai lượt để làm đẹp số liệu. Sau lượt hai hỏi mức dễ chịu
với kinh dị và thay đổi đầu tiên họ muốn thấy; không hỏi dẫn dắt “game vui không”.

## Tổng hợp và ưu tiên finding

- Tách **quan sát**, **lời người thử**, **diễn giải**, **đề xuất sửa**.
- Đếm số người tự hiểu mục tiêu, cần giúp, thấy cue, hiểu lý do thua, có
  quyết định tham đồ/rút và muốn chơi tiếp. Mẫu số là số người thực sự tham gia;
  người từ chối lượt hai vẫn nằm trong mẫu, không được thay bằng người khác.
- Lỗi chặn: crash, không vào/kết thúc/replay được, mất điều khiển, sai đồ/
  kết quả. Gửi ngay sang S1-07 với bước tái hiện/build/seed/input.
- Vấn đề lớn: nhiều người không hiểu mục tiêu, cue hoặc đường về. Vấn đề nhỏ:
  thao tác/copy/trình bày gây bất tiện nhưng vẫn hoàn thành được.
- Mẫu nhỏ chỉ dùng tìm vấn đề và quyết định vòng thử tiếp theo, không là
  chứng nhận giữ chân người chơi hoặc balance đã chốt.

Chưa có đủ người: báo số thực, giữ S1-06 đang chờ. Ghi kết quả mới trong file
riêng, giữ nguyên template và không điền dữ liệu suy đoán.
