# Đánh giá lại Dạ Hành theo hướng web lite

Ngày **23/12/2026**. Baseline source: `2d2f3e6`, working tree sạch khi bắt đầu.
Yêu cầu: tham khảo Tiểu Đội Quậy Ma để làm trải nghiệm tương tự ở cấp độ thể
loại, đơn giản và nhẹ hơn, chơi trực tiếp trên web.

Đây là đánh giá và đề xuất ưu tiên sản phẩm. Chưa thay gameplay, tuning, save,
giao thức, canon hoặc đánh dấu mốc phát hành hoàn tất. Luật hiện tại vẫn theo
[Lite gameplay](LITE_GAMEPLAY.md) và [design contract](design/design-contract.md).

## Kết luận

**Tiếp tục từ Lite hiện có, thu gọn sản phẩm và tập trung vào vòng chơi.**
Không cần viết lại engine hoặc phát triển thêm hàng loạt hệ thống. Nền tảng
đã phù hợp với một game web khám phá → lấy đồ → né ma → rút lui. Khoảng trống
chính là kiểm chứng độ vui, đóng gói nhẹ và tích hợp co-op vào cùng map thật.

Đích sản phẩm đề xuất: **mở link, vào một ca thám hiểm ngắn, lấy cổ vật có
rủi ro, tránh một linh thể dễ đọc hành vi và quyết định lúc nào quay về**.
Giữ Dạ Hành, Trạm 13 và bối cảnh Việt Nam hư cấu làm bản sắc riêng.

Solo là bước kiểm chứng và có thể phát hành bản chơi thử trước. Co-op vẫn là
đích quan trọng để đáp ứng mong muốn chơi tương tự game tham chiếu; một bản
solo chưa tạo được tình huống phối hợp và hài hước giữa bạn bè.

## Điều gì nên học từ game tham chiếu?

Mô tả chính thức đề cập đội tối đa bốn người, khám phá lấy cổ vật và cân nhắc
đi sâu hay thoát; kinh dị xen tình huống hài, voice ở cự ly gần, sinh vật có
hành vi riêng, vai trò nhân vật và các yếu tố ngẫu nhiên.
Nguồn: [Google Play, đúng application ID người dùng gửi](https://play.google.com/store/apps/details?id=com.garena.game.tombbustersvn).

Garena cũng mô tả hoạt động thu hồi cổ vật, sống sót trở về và Nhà để trang
trí/trưng bày sau chuyến đi. Nguồn:
[giới thiệu chính thức tại Việt Nam](https://quayma.garena.vn/VN/vn/news/veVdsOI2dDY?dialog=login).

Đọc mô tả store qua kết quả tìm kiếm cùng application ID; URL trực tiếp có
`hl=vi` báo lỗi truy cập trong công cụ web. Chưa chơi hoặc benchmark game
tham chiếu. Không suy ra chất lượng thực tế, kích thước tải hay FPS từ quảng bá.

| Giá trị tham khảo                    | Cách áp dụng cho Dạ Hành Lite                                                    |
| ------------------------------------ | -------------------------------------------------------------------------------- |
| Tham thêm đồ hay bảo toàn chuyến đi  | Là quyết định trung tâm của lượt chơi; playtest vị trí đồ và đường về.           |
| Gặp nguy hiểm có thể hiểu và ứng phó | Ưu tiên một ma có tín hiệu rõ, cover/nấp và đường vòng trước khi thêm loài.      |
| Tình huống vui giữa bạn bè           | Tích hợp co-op nhỏ trên cùng map; dùng ping và cổ vật gây tiếng, chưa cần voice. |
| Mỗi lượt có chút khác biệt           | Giữ geometry nhỏ cố định, thay loot/spawn/cửa theo seed hiện có.                 |
| Dễ bắt đầu                           | Một hành động chính để vào chơi, hướng dẫn ngắn trong ngữ cảnh.                  |
| Nhiều hệ thống ngoài trận            | Để sau khi vòng chơi và hiệu năng được kiểm chứng.                               |

Chỉ tham khảo các nguyên tắc thể loại. Thiết kế nhân vật, linh thể, map,
giao diện, âm thanh và câu chuyện tiếp tục theo [nguyên tắc nguyên bản](ORIGINALITY.md).
Không nhập asset của game tham chiếu trong đợt đánh giá này.

## Hiện trạng đã đối chiếu với code

| Mảng           | Hiện có                                                                                                  | Khoảng trống đối với web lite                                                                           |
| -------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Entry          | `/` và `/#lite` vào chuẩn bị thám hiểm; `/#station` giữ các hệ thống cũ.                                 | Chưa có build Lite riêng; không chỉ là ẩn menu.                                                         |
| Vòng chơi      | Một lượt 240 giây, quota 70, rút sớm, thua, kết quả và replay.                                           | Chưa có playtest người mới hoặc bằng chứng muốn chơi lại.                                               |
| World          | Kho 24 × 24 m, hai cửa, cover và hai chỗ nấp; Rapier dùng chung cho movement/LOS/interaction/AI.         | Geometry cố định; seed đổi placement, không sinh một map hình học mới mỗi lượt.                         |
| Đồ và trang bị | Ba loại cổ vật, sáu instance, slot/kg, hai kit có tác dụng thật.                                         | Cần kiểm chứng người chơi hiểu và thấy quyết định vận chuyển thú vị.                                    |
| Linh thể       | Một ma trong Lite; nghe/nhìn, tuần tra, đuổi, đòn có báo trước. Sprite 2D trong world 3D, fallback mesh. | Chưa playtest mức dễ đọc, đáng sợ và tính nhất quán mỹ thuật; sprite không loại chi phí engine/physics. |
| UX             | VI/EN, hướng dẫn, remap, touch, pause/blur/recovery và settings.                                         | QA viewport/touch giả lập chưa chứng nhận điện thoại hoặc controller thật.                              |
| Co-op          | Colyseus thật, lobby 1–4, reconnect, replication và tương tác nhóm trong world theo node/chamber.        | Chưa đưa người chơi cùng vào map Lite/Rapier; không phải bật một cờ multiplayer.                        |
| Tiến trình     | Base, economy, character, story có module/luồng riêng.                                                   | Lite không đọc/ghi chúng; kết quả Lite không cấp tiến trình online.                                     |

Nguồn code chính: [route](../apps/client/src/navigation/routes.ts),
[App](../apps/client/src/app/App.tsx),
[LiteSession](../apps/client/src/runtime/LiteSession.ts),
[LiteRun](../packages/game-core/src/lite/run.ts),
[tuning](../packages/content/src/lite.default.json),
[co-op WorldSimulation](../apps/server/src/multiplayer/WorldSimulation.ts).
Ranh giới module: [Architecture](ARCHITECTURE.md).

Đánh giá: nền kỹ thuật tái sử dụng tốt; phạm vi tổng thể đang rộng hơn nhu cầu
Lite. Số lượng module, nội dung catalog hoặc test không thay bằng chứng về độ
vui, độ mượt hay mức hoàn thiện một vòng chơi liền mạch.

## Phạm vi đề xuất

Giữ baseline cho vòng kiểm chứng đầu: **một map, một ma, ba loại đồ, hai kit,
bốn phút/lượt**, first person, render đơn giản và ánh sáng dễ định hướng.
Chưa có lý do thực nghiệm để đổi sang map lớn, tăng thời lượng hoặc tăng số ma.

| Giữ trong bản chơi thử                                                        | Hoãn khỏi phạm vi phát hành Lite đầu                                        |
| ----------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Chuẩn bị ngắn, khám phá, pickup/drop, túi, né/nấp, extraction/results/replay. | Campaign nhiều chương, bảy chế độ, procedural geometry lớn.                 |
| Một ma có counterplay, cổ vật tạo rủi ro dễ hiểu.                             | Capture nhiều bước/mini-game, bộ sưu tập nhiều loài.                        |
| VI/EN, settings, accessibility, desktop và touch cần QA thật.                 | Cây kỹ năng, nhiều nghề, crafting, shop và nhiều loại tiền.                 |
| Seed chơi lại, feedback và tín hiệu nguy hiểm rõ.                             | Xây nhà, trang trí/chăm sóc, progression online và tài khoản bắt buộc.      |
| Sau solo: co-op hai người cùng map, rồi kiểm chứng bốn người.                 | Voice cự ly gần, replay video, matchmaking public và vận hành live service. |

Hoãn khỏi build/người chơi Lite, giữ source và regression tests của các module
cũ. Không xóa tiến trình lưu hoặc xây engine/config fork mới.

Để tăng tính nhẹ nhàng, ưu tiên ma có báo trước, thất bại dễ hiểu và vào lượt
mới nhanh. Tạo hài bằng tình huống tham đồ/tiếng động và phối hợp. Các thay đổi
damage, thời gian, điều kiện cứu hoặc phạt mất đồ chỉ nên chốt sau playtest;
không tự coi chúng đã được áp dụng từ đánh giá này.

## “Nhẹ” cần được đo

Build mới trên baseline chạy thành công. Vite báo Rapier **4.334.395 byte raw,
1.644.491 byte gzip**; còn cảnh báo chunk lớn và annotation của dependency Zod.
Inventory toàn bộ build và phương pháp đo tại
[bằng chứng build](reviews/2026-12-23-web-lite.json).

Đây là kích thước artifact, không phải số byte tải lúc mở trang. Lazy route
không đồng nghĩa mọi module ngoài Lite đã bị loại khỏi graph ban đầu:
`App.tsx` còn import local base/character controllers, content root export
nhiều catalog; preview chuẩn bị vẫn cần renderer 3D dù render theo demand.
Cần đo graph và network trước khi quy kết từng module tốn bao nhiêu.

Ưu tiên một entry/build Lite trên cùng source, chỉ ghép module cần cho solo;
load physics khi vào lượt, xem xét ảnh preview nhẹ trước khi tải 3D, giảm asset
thật sự được tải/giải mã và giữ Low/adaptive DPR. Không đổi stack vì thấy chunk lớn.

Ngân sách dưới đây là **đề xuất cho vòng đo đầu, chưa đạt/chưa chốt**:

| Chỉ số                      | Mục tiêu thử nghiệm                                              | Phương pháp                                                                            |
| --------------------------- | ---------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Tải tới khi điều khiển được | ≤5 MB dữ liệu truyền với cache lạnh, gồm code/physics/ảnh/audio. | Đo network production với nén HTTP thật; không cộng toàn bộ dist để thay số này.       |
| Vào chơi                    | p75 ≤10 giây tại 10 Mbps, RTT 80 ms, cache lạnh.                 | Đo nhiều lần trên thiết bị mục tiêu đã ghi model/OS/browser.                           |
| Render mobile               | Khoảng 30 FPS ổn định; p95 frame time ≤50 ms.                    | Chơi cả lượt trên Android tầm trung thật; ghi cả giật khựng, không chỉ FPS trung bình. |
| Render desktop              | Hướng đến 60 FPS tại Low/Medium.                                 | Ghi phần cứng/viewport/quality và cùng seed/kịch bản.                                  |
| Replay/cleanup              | Không tăng tài nguyên giữ lại liên tục qua 10 lượt.              | Theo dõi heap sau GC, GPU resources, listeners, physics/audio ownership.               |

Chọn và ghi model Android, iPhone/iPad nếu nằm trong phạm vi phát hành trước
khi nghiệm thu. Chưa có cơ sở để tuyên bố hỗ trợ máy yếu, mọi mobile hoặc
đưa ra phần trăm tăng FPS/giảm dung lượng.

## Thứ tự làm tiếp và điều kiện qua mốc

1. **Kiểm chứng vòng solo hiện có.** Cho khoảng 5–8 người mới chơi hai lượt;
   ghi thời gian hiểu mục tiêu, lý do chết/rút sớm, lạc đường, hiểu cue và có
   tự muốn chơi lại không. Đo cold start, whole-run và replay trên thiết bị thật.
   Đầu ra là vấn đề quan sát được và baseline, chưa mở rộng content.
2. **Tách bản phát hành Lite và sửa theo dữ liệu.** Entry gọn, không tải/khởi
   tạo controller ngoài phạm vi, chạy lượt solo khi server không có; test đường
   chuẩn bị → kết quả → replay và lỗi tải asset trên production build. Điều kiện
   qua là có bằng chứng gameplay, network và thiết bị, thay vì chỉ build pass.
3. **Co-op hai người cùng kho.** Tái dùng lobby/protocol/replication phù hợp;
   đưa simulation/world validation cần thiết lên server, thống nhất collider,
   custody, HP, AI, extraction và receipt. Không nhận kết quả solo làm reward
   online; chưa cần economy/DB khi chỉ thử phiên chơi không lưu tiến trình.
   Nghiệm thu hai client thấy cùng đồ/ma/cửa; tranh pickup không nhân đôi,
   disconnect/reconnect và kết thúc lượt có kết quả nhất quán.
4. **Mở lên bốn người và nội dung nhỏ.** Kiểm thử tải server/network, thiết bị,
   shared extraction và hành vi khi host rời. Chỉ thêm ma/map khi một map đã
   giữ được hứng thú; không lấy room bốn người đang có làm bằng chứng hoàn tất.

Mốc 1–2 tiếp tục mục tiêu solo của [roadmap hiện tại](ROADMAP.md). Mốc 3–4 là
đề xuất sản phẩm tiếp theo theo mong muốn mới, chưa nằm trong nghiệm thu solo
L0–L5 và chưa được triển khai ở nhiệm vụ đánh giá này. Không cam kết lịch tuần
khi chưa biết nhân lực, thiết bị, hosting và kết quả playtest.

Nếu triển khai luật mới, cập nhật cùng lúc design contract, đặc tả, runtime
JSON/mirror/schema và acceptance matrix; giữ dữ liệu đang lưu tương thích.
Art mới cần hồ sơ nguyên bản và manifest tương ứng.

## Kiểm chứng trong đợt đánh giá này

- Đọc tài liệu và đối chiếu module thực tế; working tree ban đầu sạch.
- `pnpm build`: pass; giữ các cảnh báo bundle/dependency nêu trên.
- Chạy ba file test hiện có của LiteRun, LiteSession và lite config:
  **30/30 pass**, không skip. Không viết test chỉ để kiểm tài liệu.
- Kiểm tra định dạng, liên kết file của tài liệu thay đổi và `git diff --check`.
- Không chạy lại toàn bộ lint/unit/E2E, không benchmark browser/FPS, không
  playtest và không kiểm thiết bị thật trong đợt đánh giá này. Kết quả QA cũ
  nằm ở [Lite validation](LITE_VALIDATION.md), không gọi là kết quả chạy mới.

Chỉ cập nhật hồ sơ đánh giá và liên kết định hướng; không sửa runtime,
dependency, gameplay config hoặc asset/manifest.
