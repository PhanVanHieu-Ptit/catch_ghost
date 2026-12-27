# Dạ Hành — Kế hoạch phác thảo toàn bộ trải nghiệm

**Đã bắt đầu triển khai theo yêu cầu tiếp theo của chủ dự án:**
[Nightshift art slice](../../NIGHTSHIFT_ART_SLICE.md) thực hiện phần kỹ thuật
Mai Khuê/Ma Chuông/phòng mẫu của DH26-A/B. [Báo cáo](../../testing/2026-12-26/nightshift-slice.md)
ghi kết quả chạy; chưa đóng gate thẩm mỹ hoặc triển khai DH26-C–G.
Nội dung kế hoạch bên dưới giữ baseline tại thời điểm lập, không là trạng
thái completion hiện tại.

Ngày **26/12/2026**. Yêu cầu: bản hiện tại chưa đúng mong muốn; tập trung phác
thảo trải nghiệm gần tinh thần Tiểu Đội Quậy Ma ở **tất cả** khía cạnh, có đầy đủ
nhân vật và cốt truyện. Đây là **đề xuất tiền sản xuất**, chưa chốt canon,
chưa đổi gameplay runtime, chưa phải bằng chứng nghiệm thu sản phẩm.

## Kết quả cần hướng tới

Một đội điều tra viên có khuôn mặt, tính cách và quan hệ riêng bước vào những
địa điểm Việt Nam hư cấu; tìm vật chứng, ứng phó linh thể, cứu nhau và mang đồ
về Trạm 13. Trạm là nơi gặp lại nhân vật, thấy thành quả và hiểu thêm bí mật
của ca trực trước. Người chơi phải nhận ra cả đội và hiểu lý do chuyến đi ngay
từ lượt đầu, rồi thực sự muốn đi tiếp sau khi trở về.

![Concept 01: bốn điều tra viên, Trạm 13, khám phá và rút lui](assets/da-hanh-concept-01.png)

Hình trên được tạo bằng công cụ image_gen tích hợp, là concept mỹ thuật;
không phải ảnh chụp game, model 3D, UI hoạt động hoặc cam kết chất lượng render.
Biểu tượng xuất hiện trong ảnh cũng chỉ là thử nghiệm, chưa thay logo dự án.
[Prompt đầy đủ](assets/concept-prompt.txt). Hồ sơ: `DH-DES-EXPERIENCE-002`;
asset: `dh-concept-experience-001` trong [manifest](../../../assets/licenses.json).

Đọc kèm [hồ sơ nhân vật và toàn bộ truyện](characters-and-story.md) và
[storyboard, màn hình và yêu cầu mỹ thuật](visual-storyboard.md).

## Tham khảo đã kiểm tra và cách chuyển thành thiết kế

Trang được người dùng gửi là `https://quayma.garena.vn/VN`. Công cụ đọc web
không mở được đường dẫn đó trực tiếp, nhưng đã đọc được
[trang tiếng Việt](https://quayma.garena.vn/VN/vn) và
[bài giới thiệu chính thức](https://quayma.garena.vn/VN/vn/news/veVdsOI2dDY)
ngày 26/12/2026. Trang có các mục nhân viên, quái vật và vật phẩm. Bài giới
thiệu mô tả khám phá solo/nhóm tối đa bốn người, tìm cổ vật, quyết định lấy
thêm hay rút lui, kinh dị xen hài và các hoạt động nghỉ giữa chuyến đi.

Đây là đối chiếu nội dung công khai, **chưa trực tiếp chơi hoặc phân tích
trailer của game tham khảo**. Không suy ra toàn bộ cốt truyện, camera, balance,
độ trễ mạng hay chất lượng trên thiết bị từ website quảng bá.

| Điều người dùng cần cảm nhận        | Chuyển thành yêu cầu cho Dạ Hành                                            | Bằng chứng cần thấy trong game                                    |
| ----------------------------------- | --------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Nhân vật khiến người chơi muốn chọn | Bốn điều tra viên có dáng, gương mặt, trang phục, giọng và hành trình riêng | Nhìn đội hình ở trạm và trong map vẫn nhận ra từng người          |
| Không gian có chất game 3D          | Art kit đồng nhất; bố cục có chiều sâu; nhân vật và đạo cụ có model riêng   | Ảnh trong engine ở ba khoảng cách; đường đi và tương tác đọc được |
| Đi cùng nhau vừa sợ vừa vui         | Cổ vật gây tình huống; phân công, mang đôi, hỗ trợ và cứu hộ có tác dụng    | Hai rồi bốn client thật hoàn thành một chuyến trong cùng map      |
| Chuyến đi có rủi ro và phần thưởng  | Tìm thêm đồ hay rút sớm; dấu hiệu nguy hiểm có thể đọc                      | Người chơi giải thích được vì sao bị phát hiện và vì sao chọn rút |
| Ma đáng nhớ                         | Danh tính hình ảnh và hành vi riêng theo loài                               | Phân biệt được silhouette và telegraph, có phản ứng hợp lệ        |
| Trở về có ý nghĩa                   | Vật trưng bày, nghiên cứu, chăm sóc, hội thoại và hồ sơ mới                 | Kết quả chuyến đi thực sự thay đổi trạng thái trạm                |
| Câu chuyện có đầu đuôi              | Sáu chương/12 nhiệm vụ có vật chứng nối nhau và kết thúc mùa đầu            | Có thể kể lại nguyên nhân, sự thật và cách giải quyết             |

Nhân vật, ma, bố cục, UI và truyện trong kế hoạch là thiết kế riêng. Không nhập
tài sản từ website tham khảo. Nông trại/câu cá không trở thành yêu cầu của Dạ
Hành chỉ vì game tham khảo có; nhu cầu nghỉ giữa trận được đáp bằng trạm và
chăm sóc linh thể đúng thế giới dự án.

## Hiện trạng kiểm từ source

Baseline HEAD `70fe83c`, có thay đổi staged sẵn trong working tree. Đã đọc
source và tài liệu liên quan; nhiệm vụ này không chạy lại game hoặc bộ test
runtime để chứng nhận các hành vi dưới đây. Các báo cáo kiểm thử cũ là lịch sử.

| Thành phần             | Bằng chứng trong repository                                                                                   | Khoảng cách tới mục tiêu                                                                      |
| ---------------------- | ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Solo map liên tục      | `LiteGame`, `LiteSession`, `LiteWorld`, `game-core/src/lite/run.ts`; chuẩn bị, nhặt đồ, nấp, thoát và kết quả | Vòng solo prototype; chưa là campaign/capture/co-op trong cùng map                            |
| Nhân vật đang hiển thị | `rendering/visual/CharacterRig.tsx`, `ArchivePreview.tsx`; rig procedural, hai outfit carrier/quiet           | Hai outfit/kit chưa phải bốn nhân vật có danh tính và model riêng                             |
| Vai trò và tiến trình  | `content/src/characters.default.json`; scout, technician, researcher, carrier                                 | Có dữ liệu và controller ở flow riêng; chưa mặc nhiên áp dụng vào Lite                        |
| Cốt truyện             | `story.default.json`, `StoryController.ts`, `game-core/src/story.ts`, `StoryOperations.tsx`                   | Có sáu chương/12 mission, hồ sơ và thoại; gameplay theo node, chưa dàn dựng trên sáu map 3D   |
| Content mở rộng        | `content/src/packs/manifest.json` và sáu pack opt-in                                                          | Có định nghĩa sáu map/24 loài; không đồng nghĩa sáu map và 24 model/AI sản phẩm đã xong       |
| Co-op                  | `server/src/rooms/MultiplayerRoom.ts`, `server/src/multiplayer/MatchSimulation.ts`, `MultiplayerWorld.tsx`    | Có room và đồng bộ buồng theo node; chưa chung world Rapier của Lite/Ga tàu số 0              |
| Base, economy, care    | Các module Base/Economy/Character/Story riêng và save riêng                                                   | Chưa là một tiến trình hợp nhất nối liền mọi chuyến 3D; không nhập ví/XP bằng cách cộng thẳng |
| Art pipeline           | `ModelPipeline.ts`, GLB đèn, rig và sprite hiện có; [Visual direction](../../VISUAL_DIRECTION.md)             | Có nền kỹ thuật; chưa có bộ nhân vật skeletal và art production cho toàn campaign             |

Không viết lại toàn dự án. Tái sử dụng simulation, collision/input, lifecycle,
network validation, save và localization theo trách nhiệm hiện có. Nâng chất
lượng asset và nối các hệ thống là hai đầu việc cần cùng tồn tại.

## Phạm vi sản phẩm được phác thảo

- **Dàn người:** bốn nhân vật chơi được, ba NPC hiện có được phát triển đầy đủ,
  một nhân vật lịch sử xuất hiện qua vật chứng. Không cần thêm nghề mới.
- **Mùa truyện đầu:** sáu chương, 12 nhiệm vụ được dàn dựng trên sáu địa điểm
  đã có catalog; mở đầu, tuyến manh mối, sự thật, cao trào và hậu truyện rõ.
- **Linh thể:** lập art brief cho toàn bộ 24 loài trong pack; sản xuất theo
  từng địa điểm. Các loài runtime ngoài pack giữ riêng, không gộp sai số lượng.
- **Vòng chơi:** trạm → chọn người/nghề/kit → briefing → khám phá → vật chứng/
  cổ vật → encounter/capture khi mission yêu cầu → extraction → debrief → trạm.
- **Hậu cần và thư giãn:** trưng bày cổ vật, nghiên cứu, chăm sóc, trang trí
  trạm và trò chuyện; không thêm hoạt động không liên quan để làm đầy menu.
- **Social:** đội hình, ready, lời mời, ping/quick chat, hỗ trợ và cứu hộ.
  Voice theo khoảng cách là backlog riêng sau co-op; cần quyết định privacy,
  moderation, mute/block, hạ tầng và QA, không là gate bản đầu.

Tổng thể được thiết kế đầy đủ ngay trong preproduction. Phần chơi được phát
triển theo lát cắt, không tuyên bố hoàn thành cả mùa khi mới có một map.

## Quyết định trải nghiệm cần giữ xuyên sản xuất

Camera trong nhiệm vụ mặc định góc nhìn thứ nhất theo GDD để giữ đọc vật
chứng và áp lực không gian; nhân vật thấy rõ qua đồng đội, trạm, màn chọn và
debrief. Concept góc rộng chỉ là storyboard; không ngầm đổi sang third person.
Nếu sau này chọn camera thứ ba, phải có thử nghiệm clearance/occlusion/LOS
riêng trước khi đổi contract.

Danh tính nhân vật là lớp narrative/cosmetic, nghề là lớp gameplay riêng.
Mai Khuê–scout, Trần Bách–technician, Hà Vy–researcher, Lê Sơn–carrier là đội
hình gợi ý cho truyện. Người chơi vẫn được đổi nghề trước deploy và chọn trùng
nhân vật/nghề. Truyện nhận diện các vai trò trong hồ sơ; không spawn thêm một
đội NPC đồng hành để lấp người chơi vắng mặt. Không chặn solo bằng puzzle hai
người. Thoại mô tả người thực sự có mặt, không mặc định lúc nào cũng bốn người.

Kỹ năng giữ nguồn runtime `characters.default.json`; hình ảnh không cấp chỉ
số, không thay collider. Kit quiet/carrier của Lite không tự biến thành bốn
nghề; cần adapter được đặc tả và kiểm thử khi tích hợp. Không dùng tên kỹ năng
trong proposal GDD cũ để ghi đè nghề runtime hiện tại.

## Kế hoạch triển khai theo thứ tự phụ thuộc

Các mã DH26 dưới đây là workstream của đề xuất này, không đổi nghĩa P0/P1/P2
hoặc tự đóng các mốc M1–M5 của GDD. Chưa chốt ngày hoàn thành: chưa có capacity
artist/animator, ngân sách asset và thiết bị QA để ước lượng đáng tin.

| Mốc                                      | Công việc và đầu ra cụ thể                                                                                                                                    | Phụ thuộc                                                              | Gate chuyển bước                                                                                                                  |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| DH26-A — Khóa hướng mỹ thuật             | Concept bốn người, ba NPC, Ma Chuông, một góc ga và HUD; turnaround, palette, expression và bảng so concept/in-engine                                         | Bản phác thảo này; artist review                                       | Chủ dự án đánh giá đúng hướng về nhân vật, không khí, độ rõ và bản sắc; có danh sách sửa cụ thể                                   |
| DH26-B — Dựng nhân vật mẫu và một phòng  | Mai Khuê có GLB/rig/animation; Ma Chuông có model hoặc bộ góc đủ cho hướng art chọn; phòng vé có vật liệu/đèn/prop; ảnh trong engine                          | DH26-A                                                                 | Nhân vật nhận diện được trong đèn gameplay; cầm đồ/cúi/chạy đúng; giữ collision/LOS và cleanup; đo tải trên thiết bị mục tiêu     |
| DH26-C — Một chương solo liền mạch       | Ga tàu số 0, hai nhiệm vụ chương 1, briefing/encounter/vật chứng/extraction/debrief, save thật, cơ chế đọc/bỏ qua truyện                                      | DH26-B; đặc tả story/world adapter và settlement                       | Chơi từ entry người dùng tới kết chương không qua lab/debug; có success/withdraw/lost, replay và recap; chưa gọi đây là full P0   |
| DH26-D — Co-op cùng map                  | Dùng cùng định nghĩa world/collision; server chạy authority, input/interaction/capture/extraction; kiểm hai client trước rồi bốn; thêm hỗ trợ/mang đôi/cứu hộ | DH26-C; quyết định headless world/server physics và protocol migration | Cùng thấy người/vật/ma/cửa; disconnect/reconnect không nhân đồ/XP; không lấy chamber cũ làm chứng cứ full-map                     |
| DH26-E — Dàn người và trạm có tiến trình | Hoàn thiện ba người chơi còn lại, NPC, base/care/display; nối reward policy và save; chương 2                                                                 | DH26-C; authority online của DH26-D cho phần co-op                     | Chọn người/nghề, kết quả, trưng bày/nghiên cứu có tác dụng thật; mở lại giữ tiến trình; persistence online được kiểm bằng DB thật |
| DH26-F — Mùa truyện đầu đầy đủ           | Sản xuất chương 3–6 theo cùng template; 24 loài được author/test; mỗi map hai mission, hồ sơ/thoại/art riêng                                                  | DH26-E; duyệt từng chương                                              | Hoàn tất 12 mission; có đoạn kết/hậu truyện; story và pack IDs ánh xạ rõ; party lệch tiến trình/replay vẫn đúng                   |
| DH26-G — Bản phát hành                   | Art polish, mix/captions, VI/EN, touch, accessibility, thiết bị, deployment/recovery và vận hành                                                              | Toàn bộ scope được chọn để phát hành                                   | QA gameplay/asset/provenance/save/network/performance trên thiết bị ghi rõ; không đóng gate còn blocked                           |

**Phần bắt đầu tiếp theo:** DH26-A và DH26-B. Sau khi có một nhân vật và một
phòng thực sự đạt hướng hình ảnh trong engine, hoàn thiện chương solo rồi
nối co-op. Không quay lại chỉ đổi màu primitive/HUD để coi là đã giải quyết
yêu cầu nhân vật và trải nghiệm tổng thể.

DH26-A có điểm review mỹ thuật vì cần so với mong muốn của chủ dự án; nó là
gate chất lượng trong kế hoạch tương lai, không phải yêu cầu dừng nhiệm vụ
lập kế hoạch này để xin thêm quyền.

## Gói công việc đầu tiên, có thể giao sản xuất

1. Vẽ front/side/back, sáu biểu cảm, palette và prop sheet của Mai Khuê;
   xác lập tỉ lệ/face style dùng cho ba người còn lại.
2. Vẽ ba trạng thái Ma Chuông: tuần tra, cảnh báo, truy đuổi; một trạng thái
   đã containment; tách phần mỹ thuật khỏi recipe/AI đang có.
3. Author GLB Mai Khuê với joint/action contract hiện có; giữ rig procedural
   làm fallback trong thời gian tích hợp; tránh sửa save/kit để phục vụ preview.
4. Author kit phòng vé: cửa, quầy, tủ vé, gạch, biển chỉ dẫn, đèn và vật chứng
   ca trực; metadata pivot/bounds/LOD/collision và giấy phép đi cùng file.
5. Tích hợp vào cùng ánh sáng gameplay; chụp đứng yên, đang cầm cổ vật, cận
   mặt và khoảng cách encounter. Concept không được dùng thay ảnh thực.
6. So hai bản ở cùng camera/ánh sáng/preset; ghi finding về mặt, silhouette,
   độ tối, vật liệu, animation, tải/khung hình và quyết định sửa tiếp.

Chưa thêm dependency/service, chưa bỏ sprite hiện có hoặc thay balance trong
nhiệm vụ lập kế hoạch. Âm thanh tương lai cần provenance và accessibility;
không nhập nhạc/âm thanh của game tham chiếu.

## Cách tích hợp và quản trị dữ liệu

| Trách nhiệm               | Nguồn tái sử dụng                                                       | Đầu việc khi triển khai                                                                                                   |
| ------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Simulation/clock/custody  | `packages/game-core/src/lite/`, core loop và các domain system          | Giữ một mission authority; tạo seam đủ cho story/ghost/capture, không chạy hai terminal song song                         |
| Map/physics/LOS           | `LiteWorld`, `MapCollisionWorld`, map geometry và fixture contracts     | Chọn định nghĩa world chung cho client/server; kiểm support/clearance/door occupancy và safe spawn                        |
| Asset/animation/rendering | `ModelPipeline`, `PlayerAnimations`, `AnimationManager`, R3F            | Load/dispose GLB, retarget theo contract, material/LOD budgets, refs trong frame loop                                     |
| Identity và nghề          | `content/characters.default.json`, Character controller, i18n           | Đề xuất schema identity tách profession; mapping portrait/model/voice keys; validate refs, không hardcode trong component |
| Story/map/mission         | `story.default.json`, opt-in packs, `StoryProgression`, mission catalog | Author mapping chapter→mission→map→evidence; giữ ID cũ/save version; không ghi đè pack hoặc unlock bằng xem thoại         |
| Persistence               | `StoryController`, save service, server persistence/economy             | Đặc tả migration và reward owner; solo save không cấp online progress; retry/settlement idempotent                        |
| UI và giao tiếp           | Zustand snapshots, VI/EN keys, input/settings, multiplayer protocol     | Một navigation flow; HUD đọc dữ liệu thật; hiển thị network/save failures, mute/block và touch                            |

Hai hệ ID story và content pack hiện chưa đồng nghĩa. Hồ sơ truyện nêu mapping
đề xuất cho đủ 12 nhiệm vụ; phải triển khai adapter/validation trước khi dùng
để unlock/reward. Không rename ID theo tiêu đề mới hoặc reset save người dùng.

Khi thay luật gameplay ở các mốc tương lai, mỗi patch phải cập nhật đồng bộ
[design contract](../../design/design-contract.md), đặc tả hệ thống liên quan,
JSON runtime, mirror/schema và [acceptance matrix](../../design/acceptance-matrix.md).
Các số tuning hiện tại không đổi trong bản phác thảo này. Narrative event
không tự cấp loot/reward, không che dấu hiệu nguy hiểm và không ép xem cutscene.

## Nghiệm thu đề xuất và bằng chứng cần thu

| ID      | Tiêu chí                                                               | Kiểm chứng dự kiến                                                                              |
| ------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| DH26-01 | Bốn người khác mặt/dáng/trang phục, nhận ra cả khi bỏ màu              | Turnaround, silhouette grayscale, ảnh cùng đèn gameplay và review người chơi                    |
| DH26-02 | Từ entry tới mission/results/base là luồng thật                        | Playwright journey và video chơi thủ công; mọi nút trong bản ship có hành vi thật               |
| DH26-03 | Solo mặc định hoàn thành chương đầu không cần class/teammate đặc biệt  | Domain test, nhiều seed và playtest người mới; không dùng NPC giả làm người thứ hai             |
| DH26-04 | Có quyết định lấy thêm/rút, encounter có dấu báo và cách đối phó       | Quan sát người chơi, câu hỏi debrief; caption/visual cues khi tắt tiếng                         |
| DH26-05 | Co-op trên cùng map bảo toàn authority/custody                         | Hai/bốn client, latency/disconnect/rejoin, contest pickup/capture/extract, retry settlement     |
| DH26-06 | Đủ 12 mission nối bằng vật chứng, mỗi chương có kết luận               | Content refs/schema, story graph, walkthrough từ save mới tới ending và party lệch progress     |
| DH26-07 | Replay/skip/thiếu locale/lưu lỗi không phá tiến trình                  | Story/save tests có ý nghĩa, migration fixtures, keyboard/touch E2E; lỗi hiện rõ                |
| DH26-08 | Trở về thay đổi display/research/care đúng kết quả                     | Success/withdraw/lost; reload, repeated settlement, online DB test và backup recovery           |
| DH26-09 | VI/EN, giảm chuyển động/chớp, subtitles, sensitivity, volume hoạt động | Review UI thật trên desktop/tablet/mobile và điều khiển bàn phím/cảm ứng                        |
| DH26-10 | Chất lượng render và tải phù hợp thiết bị được chọn                    | Ghi device/browser/preset/network/asset bytes/frame time/memory; chưa đặt số FPS như kết quả đo |
| DH26-11 | Art có nguồn, lifecycle sạch và fallback rõ                            | Manifest/path/license checks; load failure, route exit, replay, late-load disposal và profiling |

Các tiêu chí này là **backlog acceptance cho hướng phát triển**, chưa thêm vào
runtime matrix như các dòng đã pass. Kết quả nhiệm vụ hiện tại chỉ là kế hoạch,
storyboard và concept. Kiểm tra tài liệu/đường dẫn/định dạng và manifest; không
dùng kết quả test cũ để tuyên bố nội dung mới đã chạy.
