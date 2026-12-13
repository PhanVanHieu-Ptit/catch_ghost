# Thế giới, timeline và narrative system

**Runtime 13/12/2026 — Story & Game Modes:** [Contract](../STORY_GAME_MODES_SYSTEM.md)
triển khai sáu chương/12 mission, 36 hồ sơ và 18 câu thoại VI/EN; skip/replay,
archive search và save/cursor solo có version. `GameModeRegistry` snapshot bảy
mode với gameplay/reward gates riêng; sáu mode ngoài Story hỗ trợ room
`mission` Colyseus 1–4 người, gồm Custom Room thật. Gameplay dùng map node;
chưa campaign sáu map 3D hoặc Story account/co-op persistence. Không nghiệm thu
M1/M2/M3. Tuning runtime `story.default.json`, gate `content:story:check`.


**Ưu tiên:** P0 nền thế giới/hồ sơ đầu; P1 chương truyện đầu; P2 nhánh truyện.
**Trạng thái:** đề xuất nguyên bản, không xác nhận lịch sử hay tín ngưỡng thực.
Phụ thuộc: [missions](quests-and-missions.md), [research](progression-and-economy.md).

## Quy luật thế giới

Miền Vọng phản chiếu các hành vi bị bỏ dở hơn là tái tạo nguyên xi một quá khứ.
Đồ vật gắn với công việc lặp dễ tích cộng hưởng; một thùng thư có thể nhớ
đường giao nhưng quên người nhận. Linh thể có nhu cầu/nhịp hành vi, không
mặc định thù địch. Đêm Lệch Pha khiến khoảng cách và thứ tự thời gian bị lệch.

Trạm 13 dùng quy trình kỹ thuật để quan sát, ổn định và chuyển linh thể về
nơi lưu trú. Capture là containment ít gây tổn hại, không phải tiêu diệt.
Pháp khí hoặc nghi lễ của cộng đồng thực không được biến thành vật phẩm
chế nhạo; các thiết bị và hệ tín hiệu là hư cấu.

## Timeline đề xuất

| Mốc | Thông tin công khai | Thông tin hé lộ dần |
| --- | --- | --- |
| 2036 | Đồng hồ hạ tầng lệch nhưng không rõ nguyên nhân | Sai lệch xuất hiện sớm tại các điểm giao ca. |
| 2039 | Kỹ thuật đọc âm vọng được dùng để kiểm tra vật liệu | Một số vật phản ứng với người quan sát thay vì nguồn phát. |
| 2041 | Ca trực Bến Sương bị gián đoạn | Nhật ký có chữ ký của người không có trong danh sách trực. |
| 2042 — Đêm Lệch Pha | Vân Triều xuất hiện vùng chồng pha | Một quy trình an toàn từng bị sửa đã khuếch đại sai lệch. |
| 2042 — hiện tại | Trạm 13 tái lập; người chơi bắt đầu ca đêm | Nhật ký trạm và hồ sơ thu hồi có chung các khoảng thời gian trống. |

Mốc năm là dữ liệu truyện, không phải thông số balance. Không thay lịch sử
để phục vụ sinh map ngẫu nhiên: socket lore bắt buộc luôn có dữ kiện tương đương.

## Địa điểm

- **Ga tàu số 0 (kit đầu tiên, yêu cầu 03/12/2026):** sảnh chính, phòng bán vé,
  phòng chờ, kho hành lý, phòng điều hành, sân ga, hầm kỹ thuật, khu bí mật và
  extraction. [Blockout runtime](../MAP_SYSTEM.md) đã có; truyện/mission chưa author.
- **Nhà Chuyển Thư Bến Sương (đề xuất về sau):** quầy tiếp nhận, phòng chia tuyến, kho
  khung thư, hành lang mái tôn và sân trung chuyển. Khám phá câu hỏi: ai vẫn
  đang giao thư sau khi trạm đóng cửa? Extraction ở sân, supply tại bàn trực.
- **Khu Lưu Trữ Kênh Vắng (P1):** kho hồ sơ điều tiết nước; ngăn kéo phản chiếu
  các tuyến đường không còn tồn tại. Dữ kiện nối thư thất lạc với sửa đổi quy trình.
- P2 thêm địa điểm sau khi có brief riêng; không dùng tên địa danh thật làm
  bằng chứng một sự kiện siêu nhiên đã xảy ra ở đó.

## Nhân vật truyện

| Nhân vật | Vai trò và giọng | Mâu thuẫn nội tại |
| --- | --- | --- |
| Lâm An | Trưởng trạm, ngắn gọn, quan tâm an toàn hơn thành tích | Biết quy trình cũ không hoàn chỉnh nhưng chưa đủ bằng chứng sửa nó. |
| Đỗ Nghi | Kỹ sư, hài khô về thiết bị và giấy tờ | Tin số đo, khó chấp nhận khi máy cũng lưu ký ức. |
| Vũ Mộc | Nghiên cứu viên/care, giải thích bằng quan sát cụ thể | Muốn coi linh thể là đối tác, chịu áp lực phải chứng minh an toàn. |

Không NPC nào cố tình nói sai luật bắt buộc. Dialogue hài không che telegraph,
caption nguy hiểm hoặc thông báo extraction.

## Story data và unlock rules

Mỗi node gồm ID, priority, prerequisites, điều kiện unlock, text keys,
evidence references, recap key và next IDs. Catalog hiện chứa node/đường nối
thiết kế, chưa phải kịch bản thoại hoặc bản dịch hoàn chỉnh.

- `hs13_001`: mở khi cá nhân Extracted trong Success của `ben_suong_recovery`.
  Nội dung: tờ biên nhận có giờ giao sau giờ đóng cửa; không khẳng định ai có lỗi.
- `hs13_002`: cần node đầu và phiên nghiên cứu loài lần đầu. Nội dung: cùng ký
  hiệu xuất hiện trên quy trình ở Kênh Vắng; mở câu hỏi cho chương tiếp.
- `hs13_003`: cần hs13_002 và Success cá nhân tại Kênh Vắng. Khép chương đầu:
  quy trình an toàn đã bị sửa có chủ đích, nhưng danh tính người sửa còn bỏ ngỏ;
  mở hướng điều tra P2, không khóa replay các contract đã có.
- Hồ sơ môi trường có thể đọc giữa trận; canon unlock được ghi khi debrief.
  Failure không unlock success node; evidence đã xác nhận có thể lưu dưới mục
  ghi chép chưa kiểm chứng, tách khỏi progression flags.
- Khách chơi cùng host vượt tiến trình vẫn xem briefing cần thiết và loot,
  nhưng node chỉ unlock khi đã đủ prerequisites; không queue retroactive
  story success. Sau đó replay mission được mở để đạt điều kiện.
- Riêng `first_species_research` là durable fact, không chỉ một callback:
  nếu nghiên cứu trước hs13_001, lưu fact rồi reevaluate node khi prerequisite
  đủ. Không bắt người chơi nhận first-session reward lần hai. Điều này không
  lưu hồi tố mission success cho khách đang thiếu story prerequisite.

## Edge cases

- Node bị thiếu localization: fallback cùng locale nền, log lỗi; không thay
  objective bằng đoạn lore. Primary luôn có hướng dẫn độc lập.
- Hai mission cùng hoàn tất node: unlock set idempotent; không phát reward hai lần.
- Archive đã đọc rồi: vẫn replay/có recap; không khóa nhóm vì người chưa đọc.
- Story graph có cycle hoặc node không thể đến: content validation fail trước Deploy.
- Dữ kiện mâu thuẫn có chủ ý phải đánh dấu `unreliable-narration` trong hồ sơ
  biên tập; không được thay evidence gameplay thực hoặc recipe đúng.

## Acceptance criteria

- **WN-01 (P0):** đọc briefing là hiểu vai trò, mục tiêu và đường rút; bỏ qua
  lore vẫn hoàn thành primary bằng notebook thiết bị.
- **WN-02 (P0):** các seed có cùng story node cung cấp cùng dữ kiện canon,
  dù socket và trang trí thay đổi.
- **WN-03 (P1):** party lệch tiến trình không skip prerequisite; repeat settlement
  không unlock/reward lặp; replay có thể đáp ứng điều kiện còn thiếu.
- **WN-04 (P1):** mọi node có recap, vi/en keys, source design record và next IDs hợp lệ.
