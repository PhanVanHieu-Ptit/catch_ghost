# Thiết kế nguyên bản và nguồn gốc tài sản

## Nightshift art slice — DH-ART-NIGHTSHIFT-001

Ngày **26/12/2026**, theo yêu cầu triển khai [roadmap](plans/2026-12-26/README.md),
Codex author trực tiếp geometry/rig/animation bằng mã trong
`tools/build-nightshift-assets.mjs`. Tài sản mới gồm Mai Khuê có skeleton,
mặt sculpt liền, tóc bob, áo mưa, scanner/cuộn dây, 12 clip; Ma Chuông với
các đoạn chuông rỗng và thẻ vé; tủ vé có ngăn kéo. Mỗi loại có GLB thường
và Low, dùng glTF exporter từ dependency Three.js đang cài, không thêm
dependency, model, mocap, texture, font hoặc recording bên ngoài.

Lớp phòng vé/bảng giao ca nằm trên geometry/cover hiện có; chữ lấy từ i18n
VI/EN, không là evidence hoặc mục tiêu mới. Mai Khuê dùng trong chuẩn bị,
Ma Chuông và tủ vé trong Lite; các rig/sprite cũ giữ fallback và các consumer
khác. Danh tính/ngoại hình là prototype theo concept nội bộ
`DH-DES-EXPERIENCE-002`, không tự xác nhận đã duyệt canon hay art production.
Không đổi collision, AI, loot, balance, reward, save hoặc authority.

Manifest `dh-nightshift-slice-001` liệt kê source và sáu GLB thực tế. Tool
gốc nằm trong repository, asset generation có kiểm byte parity và test parse,
normalized skin weights, deformation, LOD/bounds. Open-source dependencies
giữ giấy phép riêng; không tự gán giấy phép công khai cho nội dung dự án.
Không có âm thanh/nhạc mới trong đợt triển khai này.

## Experience concept — DH-DES-EXPERIENCE-002

Ngày **26/12/2026**, Codex soạn theo yêu cầu chủ dự án về kế hoạch/phác thảo
toàn bộ trải nghiệm, đầy đủ nhân vật và cốt truyện. [Kế hoạch](plans/2026-12-26/README.md),
[hồ sơ truyện](plans/2026-12-26/characters-and-story.md) và
[storyboard](plans/2026-12-26/visual-storyboard.md) kế thừa thế giới, ba NPC,
sáu chương và danh tính content pack nội bộ; bổ sung Mai Khuê, Trần Bách,
Hà Vy, Lê Sơn, Tạ Miên, ngoại hình/quan hệ/arc, dàn dựng 12 nhiệm vụ và
silhouette brief cho 24 loài. Tất cả chi tiết mới là đề xuất chưa duyệt canon.

Đã đọc trang giới thiệu chính thức của game tham khảo qua
[trang tiếng Việt](https://quayma.garena.vn/VN/vn) và
[bài công bố](https://quayma.garena.vn/VN/vn/news/veVdsOI2dDY) để xác định
nhu cầu thể loại: khám phá nhóm nhỏ, thu hồi cổ vật, rủi ro rút lui, kinh dị
xen hài và nghỉ giữa chuyến. Không nhập ảnh, model, screenshot, font, nhạc,
âm thanh, nhân vật, truyện hoặc UI của game đó vào repository hay prompt.

Concept 01 được tạo mới bằng **OpenAI image_gen tích hợp**, không ảnh tham
chiếu, ngày 26/12/2026. [PNG lưu trong workspace](plans/2026-12-26/assets/da-hanh-concept-01.png)
được copy nguyên byte từ output công cụ; [prompt](plans/2026-12-26/assets/concept-prompt.txt)
được giữ đầy đủ. Hình là bảng mỹ thuật bốn người và ba cảnh; không phải
gameplay screenshot, model 3D, sprite hoặc logo chính thức. Các khung còn lại
trong storyboard chỉ được mô tả bằng văn bản. Manifest `dh-concept-experience-001`
ghi phạm vi concept và nguồn công cụ, không gán giấy phép nguồn mở hay khẳng
định độc quyền. Điều khoản tham khảo: [OpenAI Terms of Use](https://openai.com/policies/terms-of-use/),
mục Content; hồ sơ không thay thế điều khoản thực tế áp dụng cho tài khoản.
Không có nhạc/âm thanh mới trong nhiệm vụ này.

## Resonance Capture — DH-DES-CAPTURE-001

Ngày **06/12/2026**, theo yêu cầu chủ dự án, Codex viết trực tiếp UI buồng
cộng hưởng, đồ hình SVG orbit/tam giác/linh thể dạng nét và Hộp Lưu Ảnh,
hai waveform liền/đứt, chuỗi hình học có tên/số, CSS animation chậm và toàn bộ
copy VI/EN. Không nhập model, texture, recording, font hoặc hình tượng từ IP
khác. Cue dùng lại oscillator nội bộ của AudioManager (đã có provenance),
không dùng audio bên ngoài. Tuning/mini-game là đề xuất để playtest, chưa tự
chốt canon. Manifest `dh-resonance-capture-001` ghi các file thực; không tự
gán giấy phép công khai cho nội dung thuộc chủ dự án. Contract:
[Resonance Capture System](RESONANCE_CAPTURE_SYSTEM.md).

## Nguyên tắc

DA HANH chỉ tham khảo ở cấp độ thể loại. Không sao chép tên, logo, thương
hiệu, nhân vật, sinh vật, model, texture, animation, bản đồ/bố cục đặc trưng,
UI, icon, hiệu ứng nhận diện, âm thanh, nhạc, cốt truyện, lời thoại hoặc mã
nguồn của IP khác.

Không nhập tài sản khi chưa xác định được nguồn gốc và quyền sử dụng.
Không suy ra rằng tài sản được đăng công khai thì có thể dùng trong game.
Giấy phép dependency phần mềm được theo dõi cùng dependency/lockfile khi
được cài đặt; manifest ở đây dành cho nội dung và tài sản của game.

## Hồ sơ thiết kế hiện có

Các ý tưởng dưới đây do người dùng cung cấp trong brief ngày 29/11/2026;
chưa có asset đồ họa/âm thanh hoặc nội dung game được sản xuất.

| Mục | Nguồn | Trạng thái |
| --- | --- | --- |
| DA HANH – NIGHTSHIFT ANOMALY / Dạ Hành – Hồ sơ dị giới | Brief người dùng | Tên tạm thời |
| Năm 2042, Đêm Lệch Pha, Trạm Điều Tra Số 13 | Brief người dùng | Bối cảnh nền |
| Anomaly System, Living Artifacts, Resonance Capture | Brief người dùng | Định hướng hệ thống, chưa có chi tiết thiết kế |
| Dynamic Environment, Cooperative Interaction, Research Progression | Brief người dùng | Định hướng hệ thống, chưa có implementation |

## Thiết kế đề xuất bổ sung — GDD v0.1

Ngày soạn: 29/11/2026. Người soạn: Codex theo yêu cầu GDD của chủ dự án.
Nguồn: brief người dùng và thiết kế nội bộ trong phiên làm việc; không sử
dụng tài sản/thoại/cốt truyện từ IP khác. Trạng thái: đề xuất chưa phê duyệt
canon, chưa có model/texture/audio/animation hoặc implementation.

| Design record | Nội dung | Hồ sơ |
| --- | --- | --- |
| DH-DES-WORLD-001 | Vân Triều, Miền Vọng, Bến Sương, Kênh Vắng, timeline và các hồ sơ hs13 | [World & narrative](design/world-and-narrative.md) |
| DH-DES-CHAR-001 | Lâm An, Đỗ Nghi, Vũ Mộc và bốn nghề nghiệp | [Characters](design/characters-and-skills.md) |
| DH-DES-SPIRIT-001 | Bóng Khâu Giờ, Người Gấp Lối, Kẻ Hứng Mưa, Khách Trễ Đèn; evidence/recipe riêng | [Ghost AI](design/ghost-ai.md), [catalog](design/config/content.catalog.json) |
| DH-DES-ARTIFACT-001 | Sáu cổ vật, hành vi vận chuyển và counterplay | [Physics/artifacts](design/physics-and-artifacts.md), [catalog](design/config/content.catalog.json) |
| DH-DES-CAPTURE-001 | Neo tự triển khai solo, recipe/tuning/coherence và helpers có cap | [Resonance](design/resonance-capture.md) |
| DH-DES-PRESENTATION-001 | Palette đêm, thiết bị sửa chữa, silhouette giấy/chỉ, motif âm ca trực | [Art/sound](design/art-and-sound-direction.md) |

Khác biệt chủ đích: nghề điều tra ca đêm tại hạ tầng hư cấu, cổ vật lưu hành
vi công việc, thu phục bằng ổn định nhịp có thông tin tiếp cận đa kênh, chăm
sóc liên kết loài không phạt offline. Đây là hồ sơ sáng tạo, không là kết quả
tra cứu nhãn hiệu hoặc bảo đảm pháp lý về tính độc quyền tên/ý tưởng.
Ở bước GDD, manifest asset vẫn rỗng vì chỉ tạo tài liệu và cấu hình thiết kế.

Đây là ghi nhận provenance thiết kế, không phải kết luận pháp lý về đăng ký
thương hiệu hoặc quyền sở hữu. Những kiểm tra đó chưa được thực hiện.

## Khi thêm thiết kế mới

Ghi lại ID, ngày, người tạo, mô tả, tài liệu/phác thảo liên quan, nguồn cảm
hứng ở mức khái niệm và các quyết định tạo bản sắc riêng. Phân biệt đề xuất
chưa duyệt với nội dung đã chốt. Liên kết asset thực tế qua ID trong manifest.

## Asset license manifest

`assets/licenses.json` ghi các asset thực tế, kể cả hình vẽ bằng mã nội bộ.
Mỗi asset hoặc bộ asset cùng nguồn/giấy phép cần một entry:

| Trường | Nội dung |
| --- | --- |
| `id` | ID ổn định, duy nhất |
| `paths` | Các file cụ thể trong repository; không trỏ tới file chưa tồn tại |
| `kind` | model, texture, animation, audio, font, icon, image hoặc loại phù hợp |
| `title` | Tên tài sản |
| `creator` | Tác giả/đơn vị cung cấp thực tế |
| `source` | URL nguồn hoặc tham chiếu hồ sơ nội bộ |
| `license` | SPDX identifier nếu có; nếu không, tên điều khoản cụ thể |
| `licenseEvidence` | URL hoặc file chứa văn bản/điều khoản cho phép sử dụng |
| `attribution` | Nội dung attribution bắt buộc; chuỗi rỗng nếu không yêu cầu |
| `modifications` | Những chỉnh sửa đã thực hiện |
| `createdOrAcquiredOn` | Ngày tạo hoặc lấy tài sản, dạng YYYY-MM-DD |
| `provenanceNotes` | Ghi chú quyền sử dụng, công cụ tạo và giới hạn liên quan |

Asset tự tạo cũng phải ghi provenance, không tự gán CC0 cho tài sản nếu chủ
sở hữu chưa quyết định giấy phép. Asset được tạo bằng công cụ AI cần ghi
công cụ, thời điểm, tham chiếu yêu cầu tạo và điều khoản sử dụng liên quan;
không giả định đầu ra tự động có một giấy phép nguồn mở.

Khi có nghĩa vụ attribution hoặc phân phối văn bản giấy phép, bổ sung file
credits/license tương ứng vào bản phân phối thực tế, không chỉ giữ manifest.

## Design System — DH-DES-UI-001

Ngày: **01/12/2026**. Tác giả thực hiện: Codex theo yêu cầu Design System và
art direction của chủ dự án. Trạng thái: UI prototype đã triển khai; chưa là
renderer gameplay, thiết kế nhân vật cuối cùng hoặc canon mới.

Thiết kế nội bộ “Bàn trực Trạm 13” gồm nền xanh mực/ngọc tối, hành động hổ phách,
năng lượng dị giới tím, khung thiết bị đo cũ và số hồ sơ. SVG nguyên bản mô tả
bến thư hư cấu qua cửa kính bàn quan sát, máy đo tín hiệu, đường dây, mặt nước
và đường chỉ tím. Biểu trưng trạm, icon và glyph nghề do Codex vẽ trực tiếp bằng
SVG/CSS; không nhập hoặc tái tạo asset, UI, bố cục nhận diện từ game tham chiếu.
Font chỉ dùng system stacks, không phân phối file font ngoài.

Tài liệu: [Design System](DESIGN_SYSTEM.md). Asset ID `dh-ui-vectors-001` trong
[manifest](../assets/licenses.json) trỏ đến file thực. Đây là tác phẩm nội bộ
theo yêu cầu dự án; không tự gán CC0 hay giấy phép nguồn mở cho chủ sở hữu.
Không có nguồn bên thứ ba hoặc nghĩa vụ attribution bên thứ ba được đưa vào
bộ hình vẽ này. Ghi nhận provenance không phải kết luận pháp lý về bản quyền.

## Buồng kiểm định engine — DH-DES-ENGINE-001

Ngày: **01/12/2026**. Tác giả: Codex theo yêu cầu nền tảng engine của chủ dự án.
Phòng chữ nhật nối hành lang thẳng, bàn/tủ/thùng khối, cửa trượt có hai công tắc,
mẫu kiểm định tím, vạch bắt đầu và bảng kết thúc xanh là nội dung sandbox kỹ thuật
tự thiết kế trong repo; không trở thành địa điểm/cổ vật canon của GDD.
Texture ô gạch SVG, animation quay mẫu và cue cửa/nhặt/từ chối/kết thúc tổng hợp
bằng Web Audio được viết trực tiếp; không nhập model, ảnh, font hoặc audio ngoài.
Asset ID `dh-engine-kit-001` trong manifest; hồ sơ [engine](ENGINE_FOUNDATION.md).
Giấy phép dependency theo lockfile và license của package; nội dung nội bộ không
tự gán CC0 hoặc giấy phép công khai khi chủ sở hữu chưa quyết định.

## Player Controller — DH-DES-PLAYER-001

Ngày **01/12/2026**, Codex thực hiện theo yêu cầu Player Controller. Avatar
blockout bằng hộp, rig tay/chân, mười animation state và cue bước chân Web Audio
được viết trực tiếp trong repo; không nhập model, motion capture, texture hay
recording ngoài. Đây là presentation sandbox, chưa là nhân vật canon.
Asset `dh-player-presentation-001` trong manifest ghi file thực; không tự gán
giấy phép công khai cho nội dung nội bộ. Xem [controller](PLAYER_CONTROLLER.md).

Ngày **22/12/2026**, bổ sung hai pose Hiding/Captured bằng các keyframe và rig
nội bộ hiện có, đồng thời nối biểu cảm Captured và tránh hạ posture hai lần
khi nấp. Do Codex sửa trực tiếp theo yêu cầu hoàn thiện controller; không nhập
animation, motion capture hoặc tài sản ngoài. Bộ state hiện có mười hai pose.

## Interaction fixtures — DH-DES-INTERACTION-001

Ngày **02/12/2026**, Codex thực hiện theo yêu cầu Interaction/Physics Objects.
Mẫu Chuông Im, Hòm Đếm Nhịp, Khung Đồng Nhịp, bệ thấp và máy đo kiểm định là
fixture sandbox tự thiết kế bằng primitive và văn bản VI/EN trong repo; chưa
là canon/cổ vật Living Artifacts. Khung placement, highlight và cue drop/place/
inspect/use/recovery/damage do code tạo, không nhập mesh/ảnh/font/audio ngoài.
Asset `dh-interaction-fixtures-001` ghi provenance và file thực trong manifest.
Quyền nội dung nội bộ theo chủ dự án, không tự gán giấy phép công khai.

## Ga tàu số 0 — DH-DES-MAP-001

Ngày **03/12/2026**, Codex thực hiện Map System theo brief mới của chủ dự án:
sảnh, phòng vé/chờ/hành lý/điều hành, sân ga, hầm kỹ thuật, khu bí mật và
extraction. Modular floorplan, 18 template primitive, portal/socket conventions,
props blockout và viewer SVG/3D được viết trực tiếp trong repository, không
tham chiếu bố cục nhà ga thật hoặc bản đồ/IP game khác. Đây là kit đầu tiên
thay Bến Sương theo yêu cầu mới, chưa là art hoặc world story cuối cùng.

Chuông giao ca, Đồng hồ sân ga, Vé khứ hồi; Hành khách cuối, Người giữ tín hiệu;
Thông báo trống, Luồng lạnh, Tín hiệu trễ là tên fixture VI/EN nội bộ để kiểm tra
placement, chưa phê duyệt canon/behavior/AI/audio. Không nhập model, ảnh, texture,
font hoặc recording. Asset `dh-map-station-zero-001` trong manifest ghi các file
thực; nội dung giữ quyền theo chủ dự án, không tự gán giấy phép công khai.
Contract và giới hạn: [Map System](MAP_SYSTEM.md).

## Living Artifacts — DH-DES-ARTIFACT-002

Ngày **04/12/2026**, Codex thực hiện Artifact System theo yêu cầu chủ dự án.
Catalog mở rộng sáu tên đề xuất DH-DES-ARTIFACT-001 thành 30 cổ vật, năm mỗi
rarity, với mô tả VI/EN, counterplay, model primitive, âm tổng hợp và ảnh vọng
wireframe viết trực tiếp. Đồ vật lấy ý niệm phổ quát về công việc ca đêm,
hạ tầng ga và ký ức vật chất; không nhập thiết kế, model, âm hay lore/IP ngoài.
Tên, mô tả và hành vi mới vẫn chưa phê duyệt canon/balance playtest. Không tự
gán giấy phép công khai cho nội dung của chủ dự án. Asset `dh-artifacts-002`
trong manifest ghi file thực; contract tại [Artifact System](ARTIFACT_SYSTEM.md).

## Ghost AI — DH-DES-GHOST-001

Ngày **05/12/2026**, Codex triển khai theo yêu cầu chủ dự án sáu tên Ma Chuông,
Kẻ Trong Gương, Ma Giả Vật, Đèn Lạc, Bóng Sương, Kẻ Đảo Giờ. Mô tả, evidence,
cue VI/EN, recipe/counterplay, arena hai khoang/cửa dưới và presentation primitive/
wireframe/vòng sáng viết trực tiếp trong repo. Không nhập model, texture, font,
audio hoặc hình tượng nhận diện/IP ngoài. Tên do người dùng chỉ định; chi tiết
nội bộ chưa phê duyệt canon/balance playtest, blockout chưa là art cuối.
Manifest `dh-ghost-lab-001` ghi file thực; quyền nội dung thuộc chủ dự án theo
điều khoản hiện có, không tự gán giấy phép công khai. Contract:
[Ghost AI System](GHOST_AI_SYSTEM.md).

## Anomaly instrument — DH-DES-ANOMALY-001

Ngày **07/12/2026**, Codex thực hiện meter, HUD cảnh báo VI/EN, graph fixture
sáu phòng và event captions theo yêu cầu Anomaly System của chủ dự án.
SVG/CSS và nội dung viết trực tiếp trong repo, không nhập tài sản/IP ngoài.
Đây là lab kỹ thuật, chưa là map/canon/art cuối hoặc balance đã playtest.
Manifest `dh-anomaly-lab-001` ghi file thực; quyền nội dung theo chủ dự án,
không tự gán giấy phép công khai. Xem [Anomaly System](ANOMALY_SYSTEM.md).

## Inventory workbench — DH-DES-INVENTORY-001

Ngày **07/12/2026**, Codex triển khai tám tên thiết bị theo yêu cầu chủ dự án,
mô tả VI/EN, giao diện ba lô/ô trang bị, ký hiệu hình học và tín hiệu fixture
viết trực tiếp trong repository. Không nhập ảnh/model/font/audio/IP ngoài.
Cue âm tái dùng AudioManager tổng hợp nội bộ. Đây là workbench kỹ thuật, chưa
là canon/art/balance đã playtest. Manifest `dh-inventory-workbench-001` ghi
file thực; quyền nội dung theo chủ dự án, không tự gán giấy phép công khai.

## Mission operations — DH-DES-MISSION-001

Ngày 08/12/2026. Board Ga tàu số 0 gồm bảy node, hồ sơ ca trực thất lạc,
briefing, objective/extraction/results và nội dung VI/EN được viết riêng cho
Dạ Hành theo yêu cầu Mission/Extraction. Các template và balance là nội dung
runtime thử nghiệm, chưa canon hoặc playtest. Reuse giao diện capture và ghost
catalog nội bộ, không nhập tài sản bên ngoài, không sao chép bản đồ/IP khác.
Provenance: `dh-mission-operations-001` trong `assets/licenses.json`.

## Character files — DH-DES-CHAR-002

Ngày 09/12/2026, Codex triển khai bốn vai trò do chủ dự án chỉ định, cây kỹ năng,
XP/rank/mastery/achievement, cosmetic color variants và giao diện hồ sơ Trạm 13.
Typography, CSS phù hiệu và ký hiệu Unicode hệ thống, nội dung VI/EN được viết
trực tiếp; không nhập font/model/texture/audio, không dùng tên hoặc hình tượng
IP khác. Ngoại hình hiện là preview màu phù hiệu, chưa có model 3D. Balance là
đề xuất chưa playtest. Manifest `dh-character-files-001` ghi file thật; không tự
gán giấy phép công khai. Contract: [Character & Progression](CHARACTER_PROGRESSION_SYSTEM.md).

## Base Hub — DH-DES-BASE-001

Ngày **09/12/2026**, Codex thực hiện theo yêu cầu Trạm Điều Tra Số 13 tám khu
vực của chủ dự án. Bố cục hành lang/quầy, primitive architecture, ghế nghỉ,
liên kết linh thể dạng cầu, cổ vật trưng bày, đèn/cây giấy/biển trang trí,
markers tập luyện và copy VI/EN được viết trực tiếp trong mã. Không nhập
model/texture/font/âm thanh hoặc bố cục của IP khác. Các tên loài dùng catalog
nội bộ sẵn có. Đây là blockout chức năng, không artwork cuối hoặc canon bổ
sung đã phê duyệt; balance chưa playtest. Manifest `dh-base-hub-001` ghi file
thực. Thiết kế hệ thống theo [Base Hub](BASE_HUB_SYSTEM.md).

## Economy & Archive UI — DH-DES-ECONOMY-001

Ngày 10/12/2026, Codex viết trực tiếp Shop/Crafting/Collection UI, VI/EN copy,
CSS cabinet lighting, SVG chuông/hộp hồ sơ và catalog nội bộ theo yêu cầu chủ dự án.
Không nhập ảnh, model, font, audio hoặc nội dung của IP khác. Tái sử dụng design
tokens hiện có. Thiết kế balance mới chưa playtest hoặc xác nhận canon.
Manifest `dh-economy-interface-001`; contract [Economy System](ECONOMY_PERSISTENCE_SYSTEM.md).

## Multiplayer Lobby — DH-DES-NETWORK-001

Ngày **10/12/2026**, Codex viết UI điều phối ca trực, danh sách phòng, mã mời,
roster, thiết bị và copy VI/EN trực tiếp trong repository theo yêu cầu chủ dự
án. Dùng lại design tokens nội bộ; không nhập hình ảnh, model, font hoặc âm
thanh ngoài. Manifest `dh-multiplayer-lobby-001` ghi nhận các file nội dung.

## Multiplayer chambers — DH-DES-NETWORK-001

Ngày **11/12/2026**, Codex tạo blockout buồng multiplayer và Network Debug Overlay
cho yêu cầu đồng bộ của chủ dự án. Capsule investigator, sphere/cone spirit,
box cargo, partition cửa, floor/wall và animation chân là primitive procedural
viết trực tiếp trong `MultiplayerScene.tsx`; copy VI/EN viết cho dự án.
Không nhập model, texture, font, âm thanh hoặc tài sản IP bên ngoài. Đây là
blockout kiểm chứng mạng, chưa là thiết kế map/nhân vật final hoặc canon mới.

## Cooperative crew — DH-DES-COOP-001

Ngày **12/12/2026**, Codex tạo ping rings/diamond, emote poses, mũ lệch pha,
ảnh giả vòng/tinh thể và đèn lồng cúi chào trực tiếp bằng primitive trong
MultiplayerScene; UI phối hợp/copy VI/EN viết riêng cho dự án theo yêu cầu chủ
sở hữu. Không nhập model, texture, font, audio hoặc IP khác; không dùng giọng
thật, không clone/giả giọng đồng đội. Đây là blockout kỹ thuật có TTL, chưa là
art final hoặc canon bổ sung. Manifest `dh-cooperative-crew-001` ghi các file thật.

## Content packs — DH-DES-CONTENT-001

Ngày 12/12/2026. Sáu địa điểm theo yêu cầu người dùng được triển khai dưới dạng
catalog dữ liệu có phiên bản. Hồ sơ VI/EN, dấu nhận diện, điều kiện thu phục,
quan hệ sinh thái, câu chuyện môi trường, nhiệm vụ, sự kiện, đồ trang trí và
primitive assembly trong `packages/content/src/packs/` được sáng tác cho Dạ Hành.
Nội dung cũ giữ ID và nguồn gốc thông qua `runtimeId`; không tính hai lần.
Không nhập model, texture, âm thanh, font hoặc tài sản bên ngoài. Tài sản
procedural là công thức hình học blockout, không phải artwork hoàn thiện.
Chi tiết truyện mới là đề xuất để duyệt/playtest. Manifest: `dh-content-packs-001`.

## Story and game modes — DH-DES-STORY-001

Ngày 13/12/2026, theo yêu cầu chủ dự án, Codex sáng tác sáu chương: Tín hiệu đầu
tiên; Những căn phòng biến mất; Ký ức trong cổ vật; Thành phố lệch pha; Bí mật
Trạm 13; Bên kia màn sương. 36 entry, 18 câu thoại và bản dịch VI/EN được viết
trực tiếp cho Dạ Hành trong `packages/content/src/story.default.json`, dựa trên
quy luật Miền Vọng và ba nhân vật nội bộ Lâm An/Đỗ Nghi/Vũ Mộc. Không lấy tình
tiết, nhân vật hay lời thoại từ game tham chiếu. UI/CSS và copy điều khiển viết
riêng, không nhập font/ảnh/model/audio. Chưa voice acting hoặc art final; balance
và truyện là nội dung triển khai để review/playtest. Manifest `dh-story-modes-001`.

## Visual kit — DH-VISUAL-KIT-001

Ngày 14/12/2026, theo brief Stylized Low Poly Horror Comedy của chủ dự án,
Codex thiết kế trực tiếp trong code bộ hình ca trực: rig người bảo trì tỷ lệ
trưởng thành với túi lệch bên, mặt geometry có mày/miệng, ba khối linh thể gấp/
khâu/hứng, cửa gió, quạt, nẹp đồng, thiết bị mặt ngọc, thẻ cổ vật và đèn ca
trực. Capture dùng vòng lục giác/hạt co; anomaly dùng contour tam giác/hạt tỏa.
Đèn GLB/glTF hai LOD có vertex irradiance bake; nguồn procedural giữ trong
`tools/build-visual-assets.mjs`. Không nhập concept, texture, rig, animation,
silhouette hoặc character proportions từ game tham chiếu. Đây là bộ placeholder
nội bộ đang sử dụng, chưa tự nhận là final character art hoặc canon được duyệt.

`dh-visual-kit-001` ghi các path, creator, nguồn, license nội bộ, sửa đổi và
usage status trong `assets/licenses.json`. `dh-visual-basis-decoder-001` ghi
riêng phần mềm transcoder Basis từ package Three.js đã khóa; Apache-2.0,
README/LICENSE/NOTICE được phân phối cạnh JS/WASM, không là visual asset của IP
khác. Manifest/credits xuất vào public assets và có link ở xưởng hình ảnh.
Chi tiết kỹ thuật và giới hạn: [Visual direction](VISUAL_DIRECTION.md).

## Audio System — DH-DES-AUDIO-001

Ngày 14/12/2026, theo yêu cầu chủ dự án, Codex sáng tác trực tiếp trong code
motif ca đêm calm/tension/danger/extraction, hum/rustle môi trường, footsteps
concrete/metal/wood/water, cửa rít, thiết bị bíp, cảnh báo nhịp linh thể,
niêm phong, rút lui và UI tick. Cổ vật giữ recipe nội bộ đã có. Mọi PCM được
sinh từ oscillator math/noise seed; không nhập sample, recording, melody, giọng
nói hoặc âm thanh từ IP khác. Chỉ báo/phụ đề VI/EN được viết riêng cho Dạ Hành.
Đây là procedural runtime để playtest, chưa mix production hoặc canon mới.
Manifest `dh-audio-system-001`; giấy phép nội bộ, chưa gán giấy phép mở riêng.

## Interactive training — DH-DES-UX-002

Ngày 15/12/2026, Codex viết mới hướng dẫn tám bài, nhãn UX VI/EN, diễn giải dấu
hiệu từ hồ sơ linh thể nội bộ, layout tutorial và điều khiển cảm ứng. Dùng lại
các buồng thử, simulation, glyph, màu và âm thanh nội bộ; không nhập asset hoặc
nội dung từ IP khác. Đây là lời hướng dẫn cho prototype hiện tại, không bổ sung
canon hay balance đã playtest. Manifest `dh-interactive-training-001`.

## Safety and privacy — DH-DES-SAFETY-001

Ngày 16/12/2026, Codex viết mới SafetyPanel, nhãn và hướng dẫn VI/EN cho
mute/block/report, lobby moderation, privacy, retention và account deletion.
Dùng lại HTML controls và design tokens nội bộ; không nhập asset, icon, font,
audio hoặc nội dung từ IP khác. Manifest `dh-safety-interface-001`.

## Web Lite — DH-DES-LITE-001

Ngày 17/12/2026, theo yêu cầu thiết kế lại gameplay Tiểu Đội Gọi Ma Web Lite,
Codex viết riêng layout Kho Lưu Trữ Mưa (hai đường vòng, kệ/thùng/marker/cửa),
primitive presentation, giao diện chuẩn bị/HUD/kết quả, copy VI/EN và các luật
túi/nấp/rút lui. Tái dùng danh tính và geometry/audio/AI nội bộ đã ghi manifest
của Dạ Hành. Không nhập tài nguyên, mã, bố cục, silhouette, UI hoặc nhận diện
của Tomb Busters hay IP khác. Đây là blockout chức năng để playtest, chưa art
final/canon hoặc tuning được cân bằng thực nghiệm. Manifest `dh-lite-gameplay-001`;
contract [Web Lite](LITE_GAMEPLAY.md).

Ngày 24/12/2026, Sprint 2 tái dùng giao diện/copy settings này trong màn chuẩn
bị và pause qua `LiteSettings.tsx`, thêm composition solo cho bản web chơi thử.
Không thêm tài sản bên ngoài, âm thanh, thiết kế gameplay hoặc tuning mới;
manifest `dh-lite-gameplay-001` bổ sung đường dẫn UI đã tách.

## Cải tổ module — 19/12/2026

Không thêm tài sản bên ngoài hoặc thiết kế gameplay mới. Implementation Web Audio
chuyển từ `rendering/AudioManager.ts` sang `audio/AudioManager.ts`, giữ re-export cũ;
manifest bổ sung đường dẫn mới vào các hồ sơ nguồn đã có. Layout/fixtures Lite chỉ
tách trách nhiệm và tham số hóa cùng transforms, không đổi bản đồ hoặc seed.

## Archive presentation — DH-DES-LITE-002

Ngày 22/12/2026, theo phản hồi cần tăng cảm giác chơi game và tham chiếu thể
loại từ trang Garena Tomb Busters, Codex viết riêng lớp trình bày thám hiểm
cho Dạ Hành. Kho dùng nền gạch, tủ hồ sơ, nẹp chân tường, xà trần, vạch dẫn
đường, biển chữ VI/EN sinh bằng canvas nội bộ và đèn/găng tay procedural.
Màn chuẩn bị dùng góc nhìn tĩnh của cùng bộ geometry và rig nhân viên bảo trì
nội bộ; HUD lấy mục tiêu, thời gian và túi từ snapshot thật. Không tải font,
model, texture, âm thanh, ảnh quảng bá hoặc mã của game tham chiếu.

Đây là art prototype do dự án tự tạo; không phải art final hoặc bổ sung canon.
Manifest mở rộng `dh-lite-gameplay-001`. Luật, seed, hitbox, balance, quyền sở
hữu cổ vật và tiến trình của Lite giữ theo contract đang có.

## Field guidance and spectral shroud — DH-DES-LITE-003

Ngày 23/12/2026, theo phản hồi khó hiểu cách chơi và tạo hình ma của chủ dự án,
Codex viết hướng dẫn ba bước VI/EN, gợi ý theo snapshot và một model linh thể
áo rủ lơ lửng cho Dạ Hành. Nếp vải liên tục, gấu áo không đều, mặt tái chìm
trong đầu phủ tối, hốc mắt, tay dài và ba thẻ niêm phong được dựng trực tiếp
bằng geometry/code. Danh tính loài/AI giữ catalog nội bộ. Đây là thiết kế
procedural để review, chưa là final art hay bổ sung canon.

Không nhập ảnh, model, texture, animation, audio, font hoặc mã từ game tham
chiếu. Không tái tạo nhân vật, silhouette hay dấu hiệu nhận diện của IP khác.
Manifest `dh-visual-kit-001` ghi model/geometry; `dh-lite-gameplay-001` ghi copy,
UI và bộ chọn gợi ý. Tài sản thuộc nội dung nội bộ của dự án, chưa gán giấy phép
công khai riêng; không phát sinh nghĩa vụ attribution bên thứ ba.

## Sculpted archive mourner — DH-ART-SPIRIT-002

Ngày 23/12/2026, theo phản hồi tạo hình vẫn chưa đẹp, Codex dựng lại bề mặt
mặt linh thể với hốc mắt lõm, gò má, sống mũi, môi và hàm lệch bằng hàm geometry
viết riêng. Cowl mở phía trước, vai áo chồng lớp, tay áo cong, bàn tay năm ngón
với khớp và gấu áo mục thay các ellipsoid/cone ghép đơn giản. Animation có hai
tay vươn lệch nhịp, cổ tay rũ và đầu nghiêng; không thêm nhấp nháy.

Map màu/bump vải ẩm và da được sinh xác định bằng code nội bộ, không có ảnh
nguồn bên ngoài; 64 px ở Low, 128 px ở mức còn lại. Geometry/material/texture
được sở hữu bởi cây JSX R3F và dispose khi đổi LOD/rời scene. Thêm góc xem cận
cảnh và chọn tư thế trong xưởng hình ảnh; preview dùng cùng giá trị ánh sáng
nền/key/đèn pin của Lite. Không thay AI, collider hoặc luật nhận diện/thu phục.

Nguồn: `spiritGeometry.ts`, `spiritMaterials.ts`, `SpiritModel.tsx` và
`VisualStage.tsx`; manifest `dh-visual-kit-001`. Không lấy model, texture,
silhouette, animation hay tạo hình nhận diện từ IP khác. Đây là bản art đang
được duyệt trong engine, chưa có xác nhận thẩm mỹ của người dùng hoặc artist.

## Animated 2D spirit — DH-ART-SPRITE-001

Ngày 23/12/2026, người dùng cho phép chuyển ma sang hình 2D phẳng có di chuyển.
Codex dùng công cụ **image_gen tích hợp** tạo atlas RGBA 1254 × 1254, lưới 2 × 2:
hai khung lơ lửng và hai khung truy đuổi. Không cung cấp ảnh tham chiếu hoặc
tài sản IP ngoài cho công cụ. Tạo hình mới: linh thể giữ kho áo vải xanh xám
rách, tóc ướt, mặt tái, bàn tay dài và thẻ kiểm kê; đây là đề xuất mỹ thuật,
chưa tự xác lập loài/canon mới. Prompt đầy đủ lưu tại
[`archive-keeper-v1.prompt.txt`](../assets/source/archive-keeper-v1.prompt.txt).

PNG được sao chép nguyên byte vào `apps/client/public/assets/spirits/`, giữ alpha
gốc, không tô nền/cắt lại bằng công cụ khác. UV chọn cell tại runtime; sprite
luôn hướng về camera, dùng vị trí AI thật của scene, có depth test để tường che
được ma. Alpha/metadata và pose/pause được kiểm tra độc lập. Model sculpt trước
được giữ làm fallback khi tải ảnh lỗi hoặc AI đang ngụy trang.

Manifest `dh-spirit-sprite-001` ghi creator là OpenAI image_gen, source, prompt,
SHA-256, các sửa đổi và trạng thái đang dùng. Đây là tài sản AI nội bộ của dự án,
chưa được gán giấy phép mã nguồn mở riêng; hồ sơ không khẳng định độc quyền
copyright. Không phát sinh tài sản hoặc mục attribution của game bên thứ ba.

## Ready room and field art — DH-ART-FIELD-001

Ngày **25/12/2026**, theo yêu cầu đưa toàn bộ cảm giác chơi gần hơn với thể
loại trong trang tham chiếu Garena, Codex thiết kế lại lớp trình bày của DA HANH.
Trang quảng bá được xem để đối chiếu ở cấp độ thể loại; không lấy artwork,
nhân vật, silhouette, giao diện, bố cục, model, texture, font, âm thanh hoặc mã
của sản phẩm đó. Screenshot đối chiếu chỉ nằm trong thư mục kiểm tra tạm,
không đưa vào asset hay bản phân phối của dự án.

Nhân viên nội bộ có áo đi mưa màu đất, bảng tên, túi kiểm kê đeo chéo, găng,
giày, khuôn mặt và mũ riêng, dựng bằng geometry mềm hơn; giữ tên joint để dùng
animation hiện có. Hai màu áo/túi biểu thị hai kit thật của cùng nhân viên,
không tạo nhân vật/nghề hoặc kỹ năng mới. Sảnh là góc chân dung tại phòng vào
của kho nội bộ, có chuyển động thở rất nhẹ qua refs, tắt khi giảm chuyển động.

Sơn ẩm, gạch và vân gỗ được sinh bằng canvas với seed cố định, không dùng ảnh
nguồn. Bell/ticket/enamel cup, glyph SVG tương ứng, khung cửa, ống, cửa gió,
đèn pin và găng được viết riêng trong source. Geometry vật cản vẫn theo map
hiện có; fitting nằm trên bề mặt tường/trần. Màu, vật liệu, biển chữ và shader
không tạo luật gameplay mới. CanvasTexture khai báo qua JSX để R3F sở hữu và
dispose; texture biển chữ tiếp tục dispose theo lifecycle hiện có.

UI/copy VI/EN gồm thẻ brief, chọn kit với thông số thật, hướng dẫn mở được
trước khi chơi, HUD biểu tượng và thẻ thông tin cổ vật đang ngắm. Không tạo
hoặc sửa âm thanh/nhạc. Atlas linh thể nội bộ được giữ theo phép trước đó.
Manifest `dh-ready-room-001` ghi các file thực, tác giả, ngày, nguồn và phạm vi.
Đây là art prototype để review, chưa phải art production, canon đã duyệt hoặc
xác nhận tương đương chất lượng với game thương mại.

## Mini-game 2D — DH-ART-MINI2D-001

27/12/2026: chủ dự án yêu cầu chuyển sang mini-game 2D sau khi không hài lòng
với bản 3D. Cảnh ga đêm, Mai Khuê áo xanh, Ma Chuông, Đèn Lạc và cổ vật được
tạo mới bằng công cụ OpenAI image_gen tích hợp. Mockup nguyên bản của dự án
là ảnh tham chiếu; không đưa ảnh, asset hay nhân vật game Garena vào generator.
Bốn prompt và mockup giữ tại `assets/source/mini2d/`. Background có một lượt
sửa cửa để khớp lối chơi; PNG cuối và hai atlas được chép nguyên byte, giữ alpha.
Renderer chọn ô atlas và dải mái bằng UV, không có bước chỉnh PNG bằng mã.

Ba PNG runtime và SHA-256 ghi trong `assets/licenses.json` (`dh-mini2d-001`).
Art dùng nội bộ dự án, không gán giấy phép nguồn mở, không tuyên bố bản quyền
độc quyền đối với nội dung AI. Công cụ/creator được ghi đúng tên image_gen,
không suy đoán model. Câu chuyện mở/đóng ngắn, giao diện VI/EN và gameplay do
dự án viết riêng; chưa phải phê duyệt canon toàn bộ mùa truyện. Không tạo,
sao chép hay lấy nhạc/âm thanh ngoài trong lần chuyển 2D này.

## Station Zero story — DH-STORY-MINI2D-001

27/12/2026: theo yêu cầu mở rộng cốt truyện, dự án viết mới tuyến sáu hồ sơ
Ga tàu số 0, 18 ký ức đồ vật, 18 lời liên lạc, 12 lựa chọn và ba kết cục,
đầy đủ VI/EN. Nội dung trong `packages/content/src/mini2d-story.default.json`.
Kế thừa các tên/thế giới nguyên bản nội bộ (Khuê, An, Bách, Vy, Sơn, Nghi,
Mộc, Miên) từ brief và hồ sơ đề xuất 26/12, không chuyển toàn bộ kế hoạch
sáu map/đa nhân vật thành tính năng hiện có. Đây là tuyến triển khai 2D riêng.

Văn bản do Codex soạn trực tiếp cho dự án, không trích, dịch, cải biên lời thoại
hay cốt truyện game tham khảo. Logic ký ức/custody/debrief, UI nhật ký và local
save được viết trong repository. Không có asset hình mới, bản thu, voice,
nhạc hoặc font bên ngoài. Asset 2D hiện có giữ nguyên byte/provenance cũ.
Không gán giấy phép nguồn mở riêng cho văn bản nội bộ.

28/12/2026: bổ sung sáu mục tiêu xác minh tại hiện trường, lời cảnh báo và lời
đáp VI/EN nguyên bản; nối chúng vào channel/báo động/chạy thoát. Marker hình
thoi/vòng tròn được vẽ bằng primitive Three.js nội bộ, HUD chỉ hướng bằng chữ
và CSS. Không nhập hoặc tạo ảnh, nhạc, recording, voice hoặc font mới. Đây
là điều chỉnh prototype theo phản hồi nhịp chơi, chưa chốt canon/balance.
