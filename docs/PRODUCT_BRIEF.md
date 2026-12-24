# DA HANH – NIGHTSHIFT ANOMALY

**Tên tiếng Việt:** Dạ Hành – Hồ sơ dị giới.
**Trạng thái:** Brief sản phẩm đã được ghi nhận; có [GDD đề xuất v0.1](game-design-document.md)
và [đặc tả chuyên sâu](design/README.md). Đã có [prototype Lite solo](LITE_GAMEPLAY.md)
và các runtime/lab riêng; chưa hoàn tất sản phẩm co-op theo tầm nhìn bên dưới.

**Ưu tiên đề xuất 23/12/2026:** [Đánh giá lại theo hướng web lite](WEB_LITE_REASSESSMENT.md)
theo yêu cầu tham khảo Tiểu Đội Quậy Ma: tập trung khám phá/thu hồi/né ma/rút lui,
kiểm chứng bản solo nhỏ rồi tích hợp co-op cùng map. Đây là đề xuất thu gọn
phát hành, chưa thay luật runtime, balance hoặc canon của brief dài hạn.

## Tầm nhìn

Game web 3D **Co-op Horror Extraction**, chơi solo hoặc phối hợp 1–4 người.
Trải nghiệm kết hợp khám phá siêu nhiên, vận chuyển cổ vật có hành vi riêng,
nhận diện và thu phục linh thể, sinh tồn và rút lui. Tông chủ đạo là kinh dị
nhẹ xen hài hước từ tình huống và tương tác đồng đội.

Tiến trình dài hạn gồm nâng cấp nhân vật, thiết bị, căn cứ; sưu tập và chăm
sóc linh thể; nghiên cứu để mở khóa tri thức; khám phá cốt truyện qua nhiệm vụ.

Tham khảo thể loại co-op horror extraction, đồng thời tạo cách thể hiện,
nhân vật, không gian, hệ thống hình ảnh và câu chuyện riêng.

## Thế giới

Năm **2042**, hiện tượng **Đêm Lệch Pha** khiến nhiều địa điểm kết nối với
một chiều không gian khác. Người chơi là thành viên **Trạm Điều Tra Số 13**,
thực hiện nhiệm vụ nghiên cứu linh thể và thu hồi cổ vật.

Thế giới mang bản sắc Việt Nam hư cấu. Địa điểm, nhân vật, sinh vật và câu
chuyện phải được sáng tạo nguyên bản, không mượn bố cục hay hình tượng nhận
diện của một IP có sẵn. Những chi tiết ngoài brief cần được ghi rõ là đề xuất
thiết kế, chưa mặc nhiên trở thành canon.

## Vòng chơi cốt lõi

**Lobby → Preparation → Exploration → Artifact Collection → Ghost Encounter
→ Resonance Capture → Extraction → Rewards → Base Upgrade.**

1. Vào trạm/lobby, chọn nhiệm vụ và đội hình.
2. Chuẩn bị thiết bị, xem hồ sơ và phân công vai trò.
3. Khám phá khu vực, quan sát dấu hiệu dị thường và tìm cổ vật.
4. Thu thập, vận chuyển cổ vật, đối phó với hành vi riêng của chúng.
5. Gặp linh thể, sử dụng bằng chứng để nhận diện và chọn cách ứng phó.
6. Tạo cộng hưởng phù hợp để thu phục; phối hợp giúp kiểm soát rủi ro.
7. Đưa người, cổ vật và linh thể đã thu phục đến điểm rút lui.
8. Nhận phần thưởng và tiến độ nghiên cứu theo kết quả thực tế của nhiệm vụ.
9. Nâng cấp căn cứ/thiết bị, chăm sóc linh thể và mở nhiệm vụ tiếp theo.

## Các hệ thống đặc trưng

| Hệ thống | Mục đích và hành vi cần có |
| --- | --- |
| Anomaly System | Mức dị biến phản ứng với hành động người chơi; áp lực có nguyên nhân và dấu hiệu quan sát được. |
| Living Artifacts | Mỗi cổ vật có hành vi ảnh hưởng đến vận chuyển, quyết định và tình huống hài hước. |
| Resonance Capture | Nhận diện linh thể và thiết lập cộng hưởng để thu phục; có tiến trình, phản hồi và điều kiện thất bại rõ ràng. |
| Dynamic Environment | Trạng thái môi trường thay đổi trong trận theo diễn biến dị biến. |
| Cooperative Interaction | Tương tác vật lý và phối hợp đồng đội có vai trò thực tế; game vẫn chơi được solo. |
| Research Progression | Nghiên cứu linh thể mở tri thức, nội dung và lựa chọn cho những chuyến đi sau. |

Giá trị balance, danh sách vật phẩm, loại linh thể, thông số capture, economy
và độ khó có baseline đề xuất trong GDD/config v0.1, chưa được playtest/chốt.
Chúng phải nằm trong dữ liệu có cấu trúc và được
điều chỉnh bằng playtest; không hardcode trong UI hoặc renderer.

## Yêu cầu kỹ thuật và trải nghiệm

- React, TypeScript strict, Vite; Three.js, React Three Fiber, Drei; Rapier;
  Zustand; Colyseus và WebSocket; Node.js, PostgreSQL, Redis; Vitest,
  Playwright; Docker và Nginx.
- Kiến trúc modular, data-driven, tách simulation/rendering/networking/UI.
- Single-player prototype trước; multiplayer dùng authoritative server.
- Desktop, tablet và mobile, có input và giao diện thích ứng.
- Tiếng Việt và tiếng Anh, có accessibility settings.
- Quản lý và giải phóng tài nguyên theo lifecycle rõ ràng.
- CSS Modules hoặc CSS thuần với design tokens.
- Không sử dụng tài sản thiếu giấy phép; duy trì asset license manifest và
  hồ sơ thiết kế nguyên bản.

## Tiêu chuẩn hoàn thành sản phẩm

Không gọi một prototype là game hoàn chỉnh. Bản hoàn chỉnh cần vòng chơi
đầy đủ, co-op 1–4 người hoạt động thực tế, tiến trình lưu bền vững, các hệ
thống đặc trưng, nội dung nguyên bản, hỗ trợ thiết bị/ngôn ngữ/accessibility
đã được kiểm chứng, kiểm thử và quy trình vận hành phù hợp.

Phạm vi từng mốc, các điều kiện nghiệm thu và phần chưa có được theo dõi ở
[roadmap](ROADMAP.md). Tài liệu này giữ yêu cầu sản phẩm; không chứng minh tính năng
đã được triển khai.
