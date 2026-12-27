# Dạ Hành — Hồ sơ nhân vật và cốt truyện mùa đầu

Ngày **26/12/2026**, đề xuất `DH-DES-EXPERIENCE-002`. Đọc cùng
[kế hoạch sản xuất](README.md) và [storyboard](visual-storyboard.md).
Tên người chơi, tuổi, ngoại hình, quan hệ, nhân vật lịch sử và dàn dựng mới
trong tài liệu này **chưa được duyệt canon hoặc tích hợp vào runtime**.

## Nền truyện và ranh giới kế thừa

Giữ thế giới Việt Nam hư cấu năm 2042, Vân Triều, Trạm Điều Tra Số 13,
Miền Vọng và Đêm Lệch Pha. Giữ ba NPC Lâm An, Đỗ Nghi, Vũ Mộc; tên sáu
chương và trục phát hiện đã có trong `packages/content/src/story.default.json`.
Sáu địa điểm và 24 loài lấy danh tính từ sáu content pack của dự án.

Phần viết mới là bốn điều tra viên cụ thể, quan hệ và character arcs, nhân
vật lịch sử Tạ Miên, cách đưa mỗi chương lên map 3D và các cảnh đối thoại.
Chi tiết này không biến proposal cũ thành canon; các memory là lời kể của
đồ vật, không phải camera quá khứ đáng tin tuyệt đối.

**Logline:** Bốn nhân viên ca đêm thu hồi những đồ vật còn nhớ công việc
chưa được bàn giao. Theo dấu một ca trực mất tích, họ phát hiện quy trình
tự ký nhận của chính Trạm 13 đang khiến thành phố mắc kẹt giữa hai phía.
Muốn chặn Đêm Lệch Pha, họ phải tìm người nhận ca thay vì xóa những người chờ.

## Bốn điều tra viên chơi được

Trong truyện, đây là một tổ công tác luân phiên; solo là một người được điều
đến hiện trường, các thành viên khác có thể ở trạm/liên lạc. Không có bắt buộc
đủ bốn người hoặc dùng đúng nghề. Người chơi chọn trùng danh tính được biểu
diễn như hồ sơ ngoại hình cho avatar, không sinh thêm nhiều bản sao canon
trong các cảnh truyện. Hội thoại dùng speaker thực tế hoặc lời dẫn trung tính.

| Danh tính đề xuất      | Nghề gợi ý, ID runtime        | Silhouette/đồ dùng                                                                    | Điểm tính cách                                                   |
| ---------------------- | ----------------------------- | ------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| **Mai Khuê**, nữ, 26   | Trinh sát — `scout`           | Người thanh, tóc bob lệch, áo mưa xanh ngọc vạt tách; cuộn dấu tuyến và scanner       | Nhạy hướng, luôn nhìn đường về, nói ngắn khi sợ                  |
| **Trần Bách**, nam, 31 | Kỹ thuật viên — `technician`  | Dáng gầy hơi nghiêng, tóc vuốt sau, áo vàng đất xắn tay; pin chữ nhật và đèn sửa chữa | Hài khô, tin số đo, hay giải thích nỗi sợ bằng lỗi máy           |
| **Hà Vy**, nữ, 29      | Nhà nghiên cứu — `researcher` | Mặt tròn, tóc xoăn buộc, cape tím ngắn; sổ ngà và hộp mẫu                             | Điềm tĩnh với ma, vụng khi nói chuyện cá nhân, quan sát cụ thể   |
| **Lê Sơn**, nam, 34    | Người vận chuyển — `carrier`  | Vai rộng, tóc sát, áo gile cam gạch; khung hàng và găng lớn                           | Sợ rất thành thật, luôn quay lại kiểm quân số, không bỏ đồng đội |

Không lấy khác biệt hình thể làm khác collider, reach hoặc AI visibility.
Kỹ năng/passive/cooldown dùng catalog runtime, chưa thay bằng năng lực siêu
nhiên mới. Trùng nghề hợp lệ, nghề không khóa lời giải hoặc bằng chứng.

### Mai Khuê — người luôn để lại đường về

- **Trước Trạm 13:** từng khảo sát tuyến giao đêm cho mạng hạ tầng Vân Triều.
  Một tuyến đúng bản đồ lại đưa đội khảo sát về sai đầu cầu trong sự cố 2041.
- **Muốn gì:** chứng minh mọi lối đi đều có thể đo và đánh dấu. **Sợ gì:**
  dẫn người khác đi lạc lần nữa. Thói quen: nhìn lại cửa sau khi vào phòng.
- **Mâu thuẫn:** tự mình kiểm hết đường làm chậm đội; ban đầu khó tin ping
  của người khác. Bách cho rằng cô lo quá xa, Sơn hiểu vì sao cô đếm người.
- **Hành trình:** chương 1 thấy đường vật lý không đủ; chương 2 học hỏi người
  dùng phòng; chương 4 phối hợp chuỗi xác nhận; chương 6 chủ động chờ tiếng
  đáp từ bên kia thay vì lao vào sương để chứng minh mình đúng.
- **Nhịp diễn:** idle siết dây đánh dấu; scan nghiêng đầu; báo nguy bằng tay;
  khi an toàn mới thở ra. Reduced motion dùng pose tĩnh tương đương.
- **Thoại mới mẫu:** “Có đường vào rồi. Tôi đánh dấu đường về trước.”
- **Yêu cầu asset:** turnaround ba hướng, cận mặt/sáu biểu cảm, bàn tay góc
  nhìn thứ nhất, scanner/coil, outfit trạm/hiện trường dùng cùng rig.

### Trần Bách — người từng bỏ qua một ô cảnh báo

- **Trước Trạm 13:** bảo trì thiết bị hành chính của thành phố, từng nghiệm
  thu một terminal dùng bản sao biểu mẫu thiếu trang; không phải người tạo
  ra cơ chế tự ký và không biết nó gây lệch pha.
- **Muốn gì:** sửa hỏng ngay, không để ai chờ. **Sợ gì:** sự im lặng sau khi
  máy báo mọi thứ bình thường. Đỗ Nghi là người hướng dẫn, cũng hay bắt bẻ.
- **Mâu thuẫn:** có xu hướng coi người dùng là biến sai; Vy buộc anh nghe
  những dấu không được máy ghi. Giấu sự xấu hổ bằng chuyện đùa về bảo hành.
- **Hành trình:** chương 1 phát hiện dây đứt mà tín hiệu còn; chương 3 nhận
  ra việc kiểm định của mình chưa đủ; chương 5 công bố bản nghiệm thu thiếu
  trang và tự sửa quy trình kiểm tra, chương 6 chừa ô cho người nhận tự ký.
- **Nhịp diễn:** gõ nhẹ đồng hồ bằng ngón tay; sửa máy tập trung, khi máy
  không giải thích được thì đứng im trước khi nói. Không gag chen telegraph.
- **Thoại mới mẫu:** “Đèn còn pin. Phần tự tin thì tôi chưa thay được.”
- **Yêu cầu asset:** mặt mệt nhưng ấm, túi pin dễ đọc, thao tác cấp pin/sửa,
  hai tay carry/capture không xuyên áo hoặc vật phẩm.

### Hà Vy — người học cách để ký ức được trở về

- **Trước Trạm 13:** ghi nhận lời kể và dấu vật liệu ở các công trình bị
  bỏ trống. Vào trạm vì không muốn những phần việc vô danh bị xóa khỏi sổ.
- **Muốn gì:** lưu mọi dấu nhớ trước khi mất. **Sợ gì:** nghiên cứu trở thành
  cách giữ linh thể lại mãi. Vũ Mộc là đồng nghiệp hướng dẫn, có lúc bất đồng
  về thời điểm ngừng đo và đưa một linh thể về nơi phù hợp.
- **Mâu thuẫn:** ở lại lấy thêm mẫu có thể gây nguy cho đội. Khuê giúp Vy
  chấp nhận giới hạn chuyến đi; Sơn nhắc mẫu vật không quan trọng hơn người.
- **Hành trình:** chương 2 lắng nghe phần việc bị xóa; chương 3 học đối chiếu
  ba góc nhớ thay vì tin một vật; chương 5 công khai giới hạn kết luận; chương
  6 giao trả vật giữ nhịp, lưu hồ sơ thay vì chiếm hữu tất cả cổ vật.
- **Nhịp diễn:** nhìn vật trước khi nhìn scanner; chạm mép sổ khi suy nghĩ;
  vui kín đáo khi linh thể ổn định. Không đứng đọc giữa pha nguy hiểm bắt buộc.
- **Thoại mới mẫu:** “Để nó kể hết. Mình vẫn cần kiểm chứng, nhưng đừng ngắt lời.”
- **Yêu cầu asset:** cape ngắn không che tay/đồ, hộp mẫu đọc được khi Low,
  pose nghiên cứu/chăm sóc, biểu cảm tò mò khác biểu cảm sợ.

### Lê Sơn — người không để bảng quân số thiếu một dòng

- **Trước Trạm 13:** vận chuyển và cứu hộ hạ tầng ban đêm. Từng đưa được
  hàng ra nhưng quay lại không thấy tên người cộng sự trên biên bản; anh còn
  nhớ người đó, chưa có bằng chứng họ bị xóa hay hồ sơ chỉ bị thất lạc.
- **Muốn gì:** người và vật đến đúng nơi có người nhận. **Sợ gì:** một chuyến
  được đánh dấu thành công trong khi còn người ở lại. Không có năng lực nhìn
  thấy ma đặc biệt hoặc vai trò “trâu đỡ đòn” bất tử.
- **Mâu thuẫn:** sẵn sàng bỏ loot để quay lại, đôi khi quay lại quá sớm mà
  chưa hỏi vị trí đồng đội. Khuê dạy anh dùng dấu tuyến; anh dạy cô chia việc.
- **Hành trình:** chương 1 kiểm người trước cân hàng; chương 3 nhận ra tên
  người nhận quan trọng hơn giá trị cargo; chương 4 cứu hộ theo phối hợp;
  chương 6 chấp nhận người bên kia có quyền quyết định nhận hay không.
- **Nhịp diễn:** giật mình rõ nhưng vẫn giữ hàng; kiểm dây trước khi nâng;
  đùa sau khi đã an toàn. Carry humor không tự drop hoặc khóa input.
- **Thoại mới mẫu:** “Thiếu một cái hộp thì còn mua được. Đếm người lại đã.”
- **Yêu cầu asset:** silhouette khung hàng, tay/găng lớn, carry đôi/đặt nhẹ,
  cúi qua cửa không clipping; hình thể không đổi collider gameplay.

## NPC và nhân vật lịch sử

| Người                                | Ngoại hình/giọng đề xuất                                                                         | Vai trò chơi và động lực                                                                 | Bí mật/diễn biến                                                                                                                                       |
| ------------------------------------ | ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Lâm An**, nữ, 46                   | Tóc ngắn có sợi bạc, áo khoác xanh mực gọn, sổ trực gáy đỏ; lời ngắn, luôn hỏi đường rút         | Trưởng trạm, giao nhiệm vụ, debrief và chịu trách nhiệm; muốn giữ đội an toàn            | Biết hồ sơ công khai không đầy đủ nhưng chưa biết toàn bộ cơ chế. Chương 5 công bố bản gốc, nhận trách nhiệm của trạm; không che luật gameplay         |
| **Đỗ Nghi**, nam, 54                 | Kính vuông, tóc muối tiêu, áo bảo trì nhiều túi và đèn bàn; hài khô                              | Thiết bị, crafting và tutorial kỹ thuật; muốn quy trình có thể kiểm chứng                | Từng nhận bản sao tiêu chuẩn thiếu trang; đối chiếu bản gốc rồi sửa phương pháp kiểm định, không đổ hết lỗi cho Bách                                   |
| **Vũ Mộc**, người phi nhị nguyên, 38 | Tóc buộc thấp, áo chàm mềm, găng chăm sóc màu sáng; nói chậm bằng quan sát                       | Nghiên cứu, chăm sóc và giải nghĩa bằng chứng; muốn containment an toàn                  | Nhận ra “giữ lại để nghiên cứu” cũng có thể là ca trực không được kết thúc; giúp Vy học giao trả                                                       |
| **Tạ Miên**, nữ, 37 ở thời điểm 2041 | Đồng phục giao nhận xanh xám cũ, bút chì ngắn, vạt áo vá; không làm bản sao NPC tương tác ở trạm | Người kiểm định ca Bến Sương; chỉ hiện qua hồ sơ, tranh ký ức và tín hiệu được đối chiếu | Người từng từ chối tự ký thay người nhận. Trạng thái hiện tại chưa xác định; chương 6 có lời đáp ghi nhận trong hồ sơ, không khẳng định đã cứu sống cô |

Tuổi/giới/ngoại hình của ba NPC là bổ sung mới, không suy ra từ tên hoặc coi
là thông tin đã có trong catalog. Tạ Miên không thay thế vai trò của ba NPC,
không trở thành “trùm ác”. Không giải thích toàn bộ dị giới bằng một kẻ phản bội.

**Mạng quan hệ:** Khuê–Sơn học tin việc chia tuyến và kiểm người; Bách–Vy học
đối chiếu máy với ký ức; Bách–Nghi học công khai lỗi kiểm định; Vy–Mộc học
ranh giới chăm sóc; Lâm An chịu trách nhiệm cho cả đội; Tạ Miên là dấu vết
cho thấy đã có người phản đối quy trình trước họ.

## Cốt truyện đầy đủ — bí mật và kết thúc

Năm 2036 xuất hiện sai lệch ở các điểm giao ca. Năm 2039 kỹ thuật đọc âm vọng
được dùng để kiểm vật liệu. Mạng bàn giao dân dụng tiền thân Trạm 13 tồn tại
trước tên chính thức. Năm 2041, để giảm ca trống, một bản sửa quy trình gộp
chữ ký người giao và người nhận thành xác nhận tự động. Người vận hành nghĩ
việc đã xong; Miền Vọng tiếp tục giữ thao tác chưa có người thật tiếp nhận.

Ca Bến Sương bị gián đoạn. Tạ Miên để lại cảnh báo trong bản kiểm định;
trang cảnh báo biến mất khi sao chụp/biên tập hồ sơ công khai. Đề xuất không
khẳng định ai cố tình gây thảm họa: chỉ xác nhận quy trình đã bị sửa và người
trách nhiệm đã bỏ qua cảnh báo. Danh tính người phê duyệt chỉ mở nhánh sau nếu
có brief mới, không dùng làm cái cớ bỏ kết thúc mùa đầu.

Năm 2042, phần việc tích tụ trở thành Đêm Lệch Pha, kéo không gian và thứ tự
thời gian chồng lên nhau. Tắt tự ký ngăn lỗi mới nhưng không giải phóng những
ca trực cũ. Đội phải tìm lại tuyến giao nhận và có lời đáp từ cả hai phía.
Cuối mùa, họ lập được chuỗi bàn giao hai chiều, chặn sương lấn vào thành phố,
công khai hồ sơ và tiếp tục duy trì ranh giới. Miền Vọng vẫn tồn tại; bí mật
chính được giải quyết, các chuyến sau có mục đích nghiên cứu/bảo trì mới.

Không có boss bị giết để mọi thứ tự biến mất. Cao trào là encounter và chuỗi
bàn giao dưới áp lực bằng các hệ thống đã học. Không bắt sacrifice, không
khóa ending tốt bởi nghề/cosmetic hoặc lựa chọn hội thoại mơ hồ.

## Sáu chương, 12 nhiệm vụ trên sáu địa điểm

Tên chương giữ `story.default.json`; tên nhiệm vụ cụ thể kế thừa pack. Cặp ID
trong bảng là **mapping authoring đề xuất**, chưa có adapter runtime nối hai
catalog. Mục tiêu là dàn dựng lại hai mission mỗi chương, không tạo thêm 12
mission để rồi đếm thành 24. Không đổi ID/save hiện có theo tiêu đề trong bảng.

| Chương và map                                                                   | Hai mission: story ID → pack ID                                                                                                                          | Việc người chơi thực sự làm                                                                                                                                | Manh mối và chuyển biến                                                                                                                                                                                                       |
| ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. Tín hiệu đầu tiên** — `station-zero`, Ga tàu số 0                          | `chapter-01-mission-1` → `story`: **Chuyến không hành khách**; `chapter-01-mission-2` → `story-station-stub`: **Vé gửi tới lớp trống**                   | A: đọc bảng trực, đo nhịp bàn điều hành, gặp Ma Chuông và mang vật chứng ra. B: đối chiếu cuống vé với tuyến gửi đến trường rồi extraction                 | Đường dây đã đứt vẫn phát tín hiệu vì đang chờ người nhận ca. Ô xác nhận trống và vé chỉ đến phòng học bị gạch tên. Khuê thôi chỉ tin bản đồ; Sơn ưu tiên kiểm quân số                                                        |
| **2. Những căn phòng biến mất** — `unnamed-school`, Trường học không tên        | `chapter-02-mission-1` → `story-school-seat`: **Chỗ ngồi không người**; `chapter-02-mission-2` → `story-school-debt`: **Học phí tính bằng bước**         | A: đối chiếu số phòng/sổ trực và tìm đồ dùng của phòng bị xóa. B: khôi phục chuỗi bàn giao qua dấu bước đã quan sát, đưa vật chứng về                      | Diện tích không mất, bị giữ ở khoảng thời gian không người phụ trách. Dấu sửa có mực giống niêm phong Trạm 13. Vy học rằng hồ sơ thiếu không có nghĩa công việc chưa từng tồn tại                                             |
| **3. Ký ức trong cổ vật** — `endless-market`, Chợ Đêm Vô Tận                    | `chapter-03-mission-1` → `story-market-scale`: **Món nợ của hành lang**; `chapter-03-mission-2` → `story-market-return`: **Giao hàng tới tầng chưa xây** | A: đo cân/phiếu qua ba đồ vật và đối chiếu dấu môi trường. B: xác định nơi giao thực, tìm thẻ tuyến chung cư, mang cargo ra                                | Ba góc nhớ chỉ cùng nhịp nhưng khác thứ tự người. Tem trạm có trước ngày thành lập. Bách nhận ra bản kiểm định mình dùng đã thiếu trang; Sơn tìm thấy biên nhận không có người nhận                                           |
| **4. Thành phố lệch pha** — `floor-thirteen`, Chung cư tầng 13                  | `chapter-04-mission-1` → `story-flats-water`: **Nước chảy lên ký ức**; `chapter-04-mission-2` → `story-flats-curtain`: **Màn sau giếng trời**            | A: đo tuyến nước/bảo trì để nối lối đi an toàn. B: lần lượt xác nhận các điểm giao, thu sơ đồ chuyển cảnh dẫn đến nhà hát                                  | Ép mọi điểm phát cùng nhịp gây giằng pha; xác nhận có thứ tự ổn định đường. Sơ đồ cho thấy bản sửa gộp hai chữ ký. Khuê và Sơn phối hợp, solo dùng cùng tuyến tuần tự                                                         |
| **5. Bí mật Trạm 13** — `dry-puppet-theatre`, Nhà hát rối cạn; debrief tại trạm | `chapter-05-mission-1` → `story-theatre-role`: **Vai của người giao nhận**; `chapter-05-mission-2` → `story-theatre-route`: **Cue về làng**              | A: dùng bảng cue/vai bàn giao để tìm bản quy trình gốc được giữ cùng đạo cụ. B: đối chiếu trang cảnh báo Tạ Miên, mang bản gốc ra và định tuyến làng sương | Nhà hát từng lưu vật liệu biểu diễn của mạng bàn giao dân dụng; vì thế có bản gốc. Tự ký không mở Miền Vọng có chủ ý nhưng giữ mọi việc dang dở. Lâm An công bố hồ sơ; Nghi/Bách sửa quy trình; Vy chấp nhận trả vật giữ nhịp |
| **6. Bên kia màn sương** — `fog-village`, Làng bên kia sương                    | `chapter-06-mission-1` → `story-village-posts`: **Trạm ở hai đầu dây**; `chapter-06-mission-2` → `story-village-shift`: **Ca trực được trả lại**         | A: tìm điểm nhận bên kia và xác thực tín hiệu đáp. B: dựng chuỗi bàn giao hai chiều, containment khi cần, đưa người/vật chứng về trước khi chốt debrief    | Người chơi chờ hết khoảng lặng rồi đáp; lời nhận không đến từ máy tự ký. Sương ngừng lấn, chuông thôi rung. Trạm công khai hồ sơ, ghi ca này có người nhận; mở hợp đồng bảo trì sau truyện                                    |

Các thao tác mới trong bảng là authoring intent, **chưa đổi objective metrics,
recipe hay topology runtime**. Trước khi tích hợp phải đặc tả fact/objective
nguồn authority, telegraph, failure, solo path, config và acceptance tương ứng.
Không dùng phản ứng đúng với ma như câu đố chỉ giải bằng đọc truyện.

### Nhịp dàn dựng chung cho mỗi chương

Mở bằng câu hỏi và một vật chứng cụ thể; mission A cho người chơi quan sát
hiện tượng; mission B kiểm giả thuyết bằng thao tác và mang bằng chứng về.
Debrief kết luận điều đã biết, phân biệt giả thuyết chưa kiểm và cho thấy điểm
đến tiếp theo. Thoại optional chỉ mở thêm tính cách; primary và đường rút
luôn được chỉ bằng objective/cue độc lập.

Hai mission trong một chương không được chỉ lặp “đo một mẫu rồi mang cargo”.
Mỗi map cần interaction/setpiece riêng, nhưng cùng motor, inventory, AI,
capture/extraction và authority contracts. Sự đa dạng phải thấy ở hành động
và không gian, không chỉ tên mission.

## Kịch bản các cảnh trọng tâm

Các câu dưới là thoại mới mẫu, chưa thay 18 câu VI/EN hiện có. Khi sản xuất,
đưa vào i18n keys và quy trình biên tập/dịch; không hardcode vào component.

**Mở đầu tại trạm:** mưa bên hiên, bảng ca đêm còn một ô chưa ký. Lâm An đặt
cuống vé lên bàn: “Ga đóng cửa rồi. Nhưng có người vẫn đang chờ nhận ca.”
Đỗ Nghi đẩy đèn đã kiểm sang phía người chơi: “Đèn này bảo hành đủ một chuyến.
Đừng dùng chuyến đi để thử bảo hành.” Người chơi tự cầm kit; tutorial bắt đầu
bằng thao tác thật, không tự dịch chuyển vào một cảnh không điều khiển được.

**Chạm trán đầu:** tiếng kim loại/caption báo nhịp, thẻ vé rung trước khi Ma
Chuông vào tầm nhìn. Khuê đánh dấu đường ra, Sơn giữ hộp không chạy. Bách nói
sau dấu báo: “Không phải chuông báo giờ. Có ai quên trả lời nó.” Người chơi
được chọn lùi/ẩn/quan sát; không ép chết để chứng minh ma nguy hiểm.

**Lật sự thật ở chương 5:** bản sao thiếu một dòng; bản gốc có ghi chú Tạ Miên
không chấp thuận ký thay. Bách: “Tôi đã kiểm cái máy. Tôi chưa kiểm trang nó
đang đọc.” Lâm An: “Đưa cả bản gốc vào hồ sơ. Phần trách nhiệm của trạm cũng
vậy.” Mission vẫn cần extraction thật; đọc xong chưa được cấp completion.

**Cao trào chương 6:** các điểm nhận sáng ổn định theo từng bước đã xác nhận;
không dùng strobe. Hai phía có khoảng lặng; UI thể hiện đang chờ đáp. Vy:
“Đừng phát lại. Bên kia đang nghe.” Sau đáp, Sơn kiểm người trước cargo. Solo
cùng tuyến tuần tự, co-op chia nhiệm vụ chứ không đòi giữ bốn nút đồng thời.

**Kết mùa:** ở trạm, ô người nhận do một người thật ký, hiện danh sách vật
chứng và kết luận được kiểm. Nghi cất terminal tự ký; Mộc mở khu chăm sóc
ổn định; người chơi thấy vật trưng bày từ chuyến vừa về. Tiếng chuông mới
được ghi nhãn ca mới, không phủ nhận việc đội đã giải quyết bí mật mùa đầu.

## Đủ 24 linh thể: danh tính và art brief

ID/tên dưới đây kế thừa pack nội bộ. Silhouette và trọng tâm diễn là **phác
thảo mỹ thuật mới**, không chứng nhận đã có 24 model, AI, animation hoặc
counterplay được tích hợp. Recipe và dấu evidence đúng phải theo catalog đã
validate; đề xuất đổi hành vi cần patch gameplay/config/test riêng.

| Map      | ID — tên                              | Hướng hình ảnh nguyên bản / trọng tâm diễn                                                              |
| -------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Ga       | `ma-chuong` — Ma Chuông               | Thân lệch trục từ các mảnh chuông/vé treo, khoảng rỗng ở giữa; mảnh tách theo nhịp cảnh báo             |
| Ga       | `den-lac` — Đèn Lạc                   | Lồng đèn bảo trì lệch quai, thân sáng có vạch tuyến; chuyển hướng chậm trước khi trôi                   |
| Ga       | `nguoi-soat-ve-am` — Người Soát Vé Âm | Vai là quạt cuống vé, một tay kẹp dấu, khe mặt như ô nhận; động tác chờ vé rõ                           |
| Ga       | `ke-giu-nhip-ray` — Kẻ Giữ Nhịp Ray   | Chân dài như thanh giằng, thân mảnh có khối đối trọng; đổi nhịp bằng thế đứng                           |
| Trường   | `ke-trong-guong` — Kẻ Trong Gương     | Dáng ghép từ khung phản chiếu lệch, mặt không sao chép người chơi; nghiêng đầu rồi mới dịch             |
| Trường   | `ma-gia-vat` — Ma Giả Vật             | Vỏ đồ dùng học đường ghép sai tỉ lệ, đường nối cố ý lộ; không dùng mesh loot thật làm bằng chứng giả    |
| Trường   | `nguoi-diem-danh` — Người Điểm Danh   | Vai rộng từ trang sổ xếp tầng, ngón bút chì gãy; tư thế chờ lượt trả lời                                |
| Trường   | `ban-truc-nhat` — Bạn Trực Nhật       | Chổi/bảng lau ghép thành hình nhỏ thấp, đầu khối phấn; luôn chuẩn bị thao tác trước khi tiến            |
| Chợ      | `ba-can-bong` — Bà Cân Bóng           | Khung vai bất đối xứng mang hai đĩa cân, chân váy từ túi hàng; thế nghiêng cân dễ nhận                  |
| Chợ      | `nguoi-rao-nguoc` — Người Rao Ngược   | Dải biển hàng gấp như loa, cổ xoắn vải bạt; caption và ký hiệu thay cue chỉ có âm                       |
| Chợ      | `ke-doi-phieu` — Kẻ Đổi Phiếu         | Hai tay xoè phiếu thành quạt, thân rất hẹp; động tác đổi tay rõ trước hiệu ứng                          |
| Chợ      | `nguoi-don-cho` — Người Dọn Chợ       | Xe đẩy nghiêng với áo khoác tựa tay cầm, bao rỗng phồng; dừng/thu gom có pose riêng                     |
| Chung cư | `bong-suong` — Bóng Sương             | Mặt phẳng sương xếp như rèm cửa và số tầng đứt nét; có đường biên ổn định không cần bloom               |
| Chung cư | `ke-dao-gio` — Kẻ Đảo Giờ             | Lưng như lịch lật cong, cánh tay lệch chiều; pose đảo không đổi đồng hồ gameplay                        |
| Chung cư | `nguoi-go-cua` — Người Gõ Cửa         | Thân ghép khung cửa, bàn tay lớn phẳng; cử chỉ gõ được thay bằng cue hình học                           |
| Chung cư | `tho-bom-vang` — Thợ Bơm Vắng         | Bộ áo bảo trì rỗng với ống mềm và đồng hồ áp; căng/xẹp có nhịp vừa phải                                 |
| Nhà hát  | `con-roi-bo-vai` — Con Rối Bỏ Vai     | Mảnh gỗ sân khấu chưa sơn ghép lệch vai, dây lỏng hữu hạn; không mô phỏng trang phục nghi lễ thật       |
| Nhà hát  | `nguoi-nhac-cue` — Người Nhắc Cue     | Dáng gập quanh hộp nhắc bài, dải thẻ cue ở ngón; nhấc thẻ trước chuyển động                             |
| Nhà hát  | `bong-khan-gia` — Bóng Khán Giả       | Lưng cong theo ghế gấp, mặt vé trống; chuyển từ ngồi sang đứng dễ đọc                                   |
| Nhà hát  | `ke-keo-man` — Kẻ Kéo Màn             | Bó vải đỏ sẫm xoắn vào khung kéo, tay như vòng cáp; pose kéo căng, không chiếm toàn màn                 |
| Làng     | `nguoi-giu-gieng` — Người Giữ Giếng   | Vòng gầu và dây bện thành dáng vững, bề mặt như đất nung ẩm; đứng chờ thay lao bất ngờ                  |
| Làng     | `khach-do-suong` — Khách Đò Sương     | Khối áo tơi ngắn ghép ván mạn, mái chèo gãy; bóng nước có biên tĩnh trên Low                            |
| Làng     | `nguoi-gat-gio` — Người Gặt Gió       | Dáng cao từ thanh tre và dải vải phơi, tay trống không vũ khí; cúi theo luồng có báo trước              |
| Làng     | `tre-dan-loi` — Trẻ Đan Lối           | Sinh thể nhỏ làm từ nút dây/khung dệt, không hình hài trẻ em hiện thực; đan dấu tuyến bằng động tác tay |

Với mỗi loài cần front/side/back hoặc bộ góc phù hợp representation được
chọn, một pose nhận diện, telegraph, chase/interaction, containment, LOD và
cue tĩnh cho reduced effects. Sprite 2D hiện có không được coi là model 3D
đã hoàn tất. Phải thử silhouette trong cùng ánh sáng, khoảng cách và occlusion
gameplay; model đẹp trong viewer không đủ nghiệm thu.

## Quy tắc kể chuyện, lưu và multiplayer

- Bỏ qua/replay thoại không unlock chương hoặc cấp reward; vẫn xem lại trong
  archive. Lore không chiếm HUD telegraph/caption nguy hiểm.
- Story progression chỉ từ settlement hợp lệ, primary committed, người chơi
  extracted và đủ prerequisite theo contract hiện có. Thua không xóa chương
  đã mở; ghi chép chưa xác minh tách khỏi unlock canon.
- Khách đi cùng host ở chương cao được briefing cần thiết; không ghi success
  hồi tố cho chương chưa đủ prefix. Replay để đáp ứng điều kiện còn thiếu.
- Save cũ giữ IDs/version; identity mới không reset nghề/XP. Solo import không
  trở thành quyền cấp online progress; server giữ quyền settlement.
- Seed thay bố trí prop/socket nhưng không đảo dữ kiện trọng yếu; puzzle
  tuyến/bàn giao phải có đường solo hợp lệ và fallback rút lui.
- Không phạt người chơi vì chọn avatar/nghề khác đội hình gợi ý. Các arc
  kể qua hồ sơ/NPC/debrief nên vẫn đầy đủ dù một danh tính không vào trận.

## Checklist biên tập trước khi sản xuất một chương

Mỗi chương cần đủ: câu hỏi mở, hai mission khác hành động, map route và safe
exit, vật chứng gốc, nguồn đối chiếu, kết luận/giả thuyết còn lại, một bước arc
nhân vật, thoại có speaker/điều kiện, VI/EN keys, skip/replay/recap, fact source,
mission mapping và evidence về save/authority. Artist nhận prop sheet từ đúng
vật chứng trong kịch bản; không thêm lời giải chỉ có trong concept art.
