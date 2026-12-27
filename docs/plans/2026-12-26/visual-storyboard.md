# Dạ Hành — Storyboard và brief mỹ thuật

Ngày **26/12/2026**, đề xuất `DH-DES-EXPERIENCE-002`. Đây là gói phác thảo
cho [kế hoạch tổng thể](README.md) và [nhân vật/cốt truyện](characters-and-story.md),
chưa thay art direction runtime hoặc là UI đã triển khai.

## Hướng hình ảnh

**Stylized 3D với nhân vật giàu biểu cảm, vật liệu có độ dày và không gian
đọc được trong ánh sáng ca đêm.** Giữ sắc Việt Nam hư cấu qua công trình,
biển nghiệp vụ, gạch, mái hiên mưa và đạo cụ lao động; tránh chỉ gắn chữ Việt
lên một kho chung chung. Không chỉ làm primitive nhiều chi tiết hơn.

Concept 01 thể hiện hướng nâng chất lượng so với rig procedural hiện tại:
mặt/tóc/trang phục riêng, dáng có nhịp, vật liệu sờ thấy được, đội hình có
quan hệ. Đây là đích art review; chưa hứa browser render giống hệt ảnh.

| Lớp           | Brief cho artist                                                                                      | Dấu hiệu chưa đạt                                                            |
| ------------- | ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Mặt và tóc    | Bốn cấu trúc mặt, line mắt/lông mày/miệng và tóc riêng; biểu cảm sợ, tập trung, nhẹ nhõm rõ           | Một mặt dùng lại và chỉ thay áo/màu                                          |
| Tỉ lệ và dáng | Hơi cách điệu, đầu khoảng 1/6 chiều cao như định hướng thử; tay/chân có khớp, trọng lượng có cảm giác | Cánh tay ống cứng, chân trượt, vai và cổ không ăn nhập                       |
| Trang phục    | Áo mưa/cape/gile có mép, nếp chính và khoảng trống để tay cầm đồ                                      | Quá nhiều túi/đồ che silhouette hoặc outfit thay collider                    |
| Ma            | Silhouette độc lập theo loài, vật liệu/khối liên quan ký ức công việc                                 | Một ma áo rủ dùng lại cho mọi loài hoặc chỉ đổi màu                          |
| Môi trường    | Modular kit có lối đi, landmark và vết sử dụng có chủ đích; vật chứng nằm trong nghề nghiệp nơi đó    | Tường/phòng lặp không điểm nhớ; prop đẹp nhưng lối đi hoặc tương tác khó đọc |
| Ánh sáng      | Ấm ở chỗ an toàn, xanh mực/ngọc trong nguy cơ, fill đủ đọc mặt và tay                                 | Mọi thứ tối đồng màu, phải bloom mới biết vật nào là mục tiêu                |
| UI            | Gọn quanh thao tác, thông tin nguy hiểm ưu tiên; trạm cho người chơi nhìn người và không gian         | Màn hình bị văn bản hoặc panel lab che gần hết cảnh                          |

Palette thử: mực `#172B32`, xanh ngọc `#85C9B6`, vàng đất `#D5A04C`, tím
`#8F6C94`, cam gạch `#B96D4F`, giấy `#E9DFC8`. Đây là palette concept,
không tự ghi đè `visual.ts`/design tokens. Trạng thái phải có icon/text/hình,
không phân biệt chỉ bằng màu. Tránh strobe/flash hoặc camera rung bắt buộc.

## Tám khung trải nghiệm

Các tỷ lệ bố cục là gợi ý mỹ thuật, chưa là CSS/layout contract. Storyboard
có thể dùng camera điện ảnh để kể ý; gameplay mission giữ camera góc nhìn
thứ nhất theo kế hoạch. Cảnh chỉ hiển thị đồng đội thực sự có trong phiên.

| Khung                       | Người chơi nhìn thấy                                                                          | Việc người chơi làm                                               | Phản hồi thật cần có                                                                   |
| --------------------------- | --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| **01 — Vào ca**             | Hiên mưa, ánh đèn bàn, Lâm An và bảng trực; avatar ở góc cảnh thay ảnh nền quảng bá           | Chơi solo, vào nhóm khi tính năng sẵn sàng, mở cài đặt            | Entry đúng capability; không nút tạo nhóm giả trong bản solo                           |
| **02 — Chọn điều tra viên** | Một người toàn thân trung tâm, portrait bốn người dưới; tên/cá tính/nghề gợi ý gọn            | Chọn ngoại hình, nghề, kit và ready                               | Preview đúng model/outfit; selection lưu; nghề và kit không bị đánh đồng               |
| **03 — Briefing tại trạm**  | Đội bên bàn tuyến, cuống vé và ảnh ga; Lâm An chỉ điểm đến                                    | Xem mục tiêu, đường rút, loadout; đọc/bỏ qua thoại                | Mục tiêu từ mission data; solo path rõ; ready đổi khi thay loadout                     |
| **04 — Vào ga**             | Tay găng/scanner, quầy vé, tường gạch và ánh đèn an toàn phía sau; teammate phía trước nếu có | Định hướng, đánh dấu, quan sát vật chứng, nhặt/cầm                | Prompt theo reach/LOS và custody thật; đường rút đọc được không cần minimap reveal     |
| **05 — Có thứ đang chờ**    | Vé/kim loại rung có dấu báo, Ma Chuông có silhouette ở cuối lối; caption ở vị trí ổn định     | Lùi, nấp, scan hoặc dùng kit phù hợp                              | AI nhìn/nghe cùng world; telegraph trước nguy; tắt tiếng vẫn nhận biết                 |
| **06 — Cùng giữ nhịp**      | Khi mission hỗ trợ: thiết bị neo, hộp containment, trạng thái đồng đội và cổ vật ở tay        | Quan sát bằng chứng, thực hiện capture/hỗ trợ, giữ hoặc đặt cargo | Coherence/evidence từ authority; sai recipe có lý do; VFX không quyết định thành công  |
| **07 — Mang về**            | Đèn exit ấm qua màn mưa, đồng đội/mang đôi, ma phía sau có occlusion                          | Quyết định lấy thêm/rút, cứu người, commit extraction             | Cargo/player roster và thời hạn thật; không hoàn thành do bước qua vùng sáng trong ảnh |
| **08 — Hết ca**             | Đội đã trở về quanh bàn; món vừa thu hồi trên kệ, một trang hồ sơ mở, khu chăm sóc sáng yên   | Đọc debrief, nghiên cứu/chăm sóc, chọn chuyến tiếp                | Reward/progress/display theo settlement; lưu lỗi hiển thị; replay không nhân thưởng    |

Hình minh họa hiện có bao quát khung 02/03/04/07. Các khung còn lại là brief
bằng văn bản, **chưa có concept raster riêng**. Không gọi đây là bộ tám ảnh
hoàn thiện hoặc đầy đủ asset sản xuất.

## Sơ đồ luồng người chơi

```mermaid
flowchart LR
    A[Trạm 13] --> B[Chọn người / nghề / kit]
    B --> C[Briefing / ready]
    C --> D[Khám phá map 3D]
    D --> E[Vật chứng / cổ vật / encounter]
    E --> F{Tiếp tục hay rút?}
    F -->|Lấy thêm| D
    F -->|Rút| G[Extraction có kiểm chứng]
    E --> H[Kết quả thất bại / rút sớm]
    G --> I[Debrief / lưu hợp lệ]
    H --> I
    I --> J[Trưng bày / nghiên cứu / chăm sóc]
    J --> A
```

Kết quả thất bại vẫn có recap/tri thức được phép theo contract; không tự cấp
story completion hoặc durable reward. Luồng trên là mục tiêu tích hợp, chưa
thay flow Lite hiện tại bằng các màn mới.

## Phác thảo bố cục ba màn chính

| Màn               | Vùng chính                                             | Vùng phụ                                                                   | Mobile / accessibility                                                                                    |
| ----------------- | ------------------------------------------------------ | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Chọn người ở trạm | Model toàn thân và mặt đủ lớn, chỉ một focus hành động | Portrait, nghề/kit, mô tả ngắn, primary ready/deploy                       | Model co theo chiều dọc, sheet chọn thay panel cố định; bàn phím duyệt được, không buộc drag              |
| Trong mission     | World chiếm ưu thế, tâm ngắm/prompt cạnh vật hợp lệ    | Objective tóm tắt, đội, HP/pin/cargo; caption ưu tiên; chi tiết mở khi cần | Touch không đè target/telegraph/caption, hỗ trợ đổi sensitivity/size, contrast; thông tin không chỉ có âm |
| Debrief           | Đội/cargo trở về và kết luận một câu                   | Kết quả từng người, vật thu hồi, reward, trang mới, lưu thành công/lỗi     | Danh sách cuộn theo chiều dọc, focus vào tiêu đề kết quả, có đọc lại và đi tiếp rõ                        |

Màn trạm dùng bảng giấy/đèn/khung ảnh như đạo cụ, UI tương tác vẫn là HTML
accessible. Không nhúng toàn bộ chữ hướng dẫn vào ảnh concept. Cỡ chữ/contrast
phải theo design system hiện có và kiểm thật ở viewport đích.

## Ga tàu số 0 — nhịp không gian chương đầu

Sử dụng kit Ga tàu số 0 đã định hướng; sơ đồ dưới là **route kể chuyện khái
niệm**, không phải layout collider mới hoặc đề nghị sửa Lite map ngay.

```mermaid
flowchart TD
    X[Hiên / extraction] <--> A[Sảnh / bảng trực]
    A <--> B[Quầy vé / cuống vé]
    A <--> C[Phòng chờ / dấu thiếu người]
    B <--> D[Kho hành lý / cổ vật]
    C <--> D
    D <--> E[Điều hành / tín hiệu]
    E <--> F[Sân ga / đường dây đứt]
    F <--> A
```

Lối vòng tạo lựa chọn vận chuyển và rút lui; không đưa story clue bắt buộc
vào nhánh chỉ mở bằng class hoặc loot random. Art dressing phải bám landmark:
sảnh đọc quân số, quầy vé đọc tuyến, kho quyết định cargo, điều hành kiểm nhịp,
sân ga kiểm đường dây. Mỗi landmark cần ảnh cùng camera/đèn gameplay để
đánh giá người mới có nhớ được đường về.

## Đặc điểm hình ảnh sáu map

| Map                  | Landmark và vật liệu                                                 | Câu chuyện môi trường                                         | Setpiece cần thiết kế/kiểm riêng                                            |
| -------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Ga tàu số 0          | Gạch xanh xám, quầy vé gỗ mòn, mái sân ga, khung bảng trực           | Một ca chờ xác nhận, đồ sẵn sàng nhưng không ai nhận          | Đường dây đứt vẫn có nhịp; ma xuất hiện có khoảng nhìn/lùi                  |
| Trường học không tên | Hành lang vàng nhạt, phòng số bị gạch, tủ trực nhật, bảng thiếu dòng | Không gian chứa công việc đã bị xóa khỏi sổ                   | Phòng vắng theo dấu quan sát; không xóa đường primary/extraction            |
| Chợ Đêm Vô Tận       | Bạt tím đất, cân cơ, đèn quầy, giấy giao hàng, xe đẩy                | Hàng được ghi nhận đã giao nhưng chưa có người nhận           | Đối chiếu ba góc ký ức tại tuyến chợ, không dùng mê cung vô hạn             |
| Chung cư tầng 13     | Bê tông ẩm, ống nước, ô thư, cầu thang và giếng trời                 | Các tầng giữ những giờ bàn giao khác nhau                     | Nối tuyến theo thứ tự, solo tuần tự; không puzzle giữ nhiều nút bắt buộc    |
| Nhà hát rối cạn      | Vải đỏ cũ, khung sân khấu, bảng cue và kho đạo cụ                    | Vai người giao/nhận bị một bộ máy diễn thay                   | Bản gốc/cảnh báo nằm trong tuyến hậu đài có lý do; giữ đường về             |
| Làng bên kia sương   | Tre/gỗ/đất nung, bến, giếng và trạm nhận hai phía                    | Có cộng đồng ký ức chờ giao trả, không là nơi chỉ để săn diệt | Khoảng lặng và tiếng đáp có cue thay âm; sương ổn định bằng trạng thái thật |

## Gói asset và cách nghiệm thu

| Gói               | Nội dung artist cần giao                                                                                        | Kiểm khi tích hợp                                                                                                         |
| ----------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Mỗi điều tra viên | Turnaround, expression sheet, model GLB/LOD, texture/material source, rig/actions, first-person hands, portrait | Skinning, trọng lượng/cầm đồ, clipping, collider độc lập, màu dưới Low, import/fallback/dispose                           |
| Mỗi NPC           | Silhouette/face sheet, outfit, idle/talk/interaction và portrait                                                | Không blocking primary; talk có skip; speaker/caption đúng; resource cleanup                                              |
| Mỗi linh thể      | Loài/silhouette, representation 3D hoặc sprite đủ góc được duyệt, pose/telegraph/terminal, cue tĩnh             | Bounds/LOS không do hiệu ứng quyết định; đọc được không bloom/âm thanh; không sprite lộ xoay nếu hướng art yêu cầu volume |
| Mỗi map           | Modular kit, landmark/prop/vật chứng, material palette, lighting plan, collision metadata                       | Clearance, safe spawn/exit, read distance, seed/story facts, load/chunk/LOD và streaming nếu cần                          |
| UI                | Portrait/icon nguồn, trạng thái focus/disabled/error/loading, layout VI/EN hẹp và rộng                          | Dùng design tokens, keyboard/touch/contrast, mọi control thật, không hardcode chuỗi                                       |
| Audio             | Original ambience/SFX/thoại có provenance, event map và cue/caption thay thế                                    | Autoplay/mute/volume, ưu tiên cue, occlusion, pause/cleanup, không phụ thuộc mic                                          |

Chưa đặt polycount/texture/FPS mới khi chưa profile. Dùng ngân sách và
quality presets hiện có làm baseline; chọn thiết bị/browser, đo một cảnh
đại diện có đủ người/ma/cargo, rồi chốt budget trước khi làm hàng loạt. Không
hạ chất lượng mặt hoặc bỏ telegraph chỉ để báo một số FPS chưa kiểm chứng.

## Definition of review cho concept và art trong engine

Review cần trả lời: có muốn chọn từng nhân vật không; có nhận ra họ ở xa và
trong bóng không; trạm và vùng nguy có khác cảm xúc không; biết mình đang ở
địa điểm nào không; ma có dấu riêng không; đường đi/prompt/cargo có đọc được
không; cảm giác vui có đến từ người và tình huống không; vật liệu/animation
có hợp nhau không. Lưu ảnh và finding cụ thể, không chỉ ghi “đã đẹp hơn”.

Các kiểm tra này bổ sung review thẩm mỹ và playtest cho automation hiện có.
Một concept đẹp không đóng gate gameplay, một bài test pass không đóng gate
mỹ thuật, và touch emulation không chứng nhận thiết bị mobile thật.
