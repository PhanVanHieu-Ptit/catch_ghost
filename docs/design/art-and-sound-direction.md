# Art direction và sound direction

**Ưu tiên:** P0 visual/audio language, original blockout và critical cues;
P1 polished modular kit và mix; P2 cinematics/cosmetics mở rộng.
Phụ thuộc: [world](world-and-narrative.md), [accessibility](ui-ux-accessibility-localization.md),
[provenance](../ORIGINALITY.md). Đây là art brief, không có asset production ở bước này.

## Visual language

Thesis: một cơ sở hạ tầng Việt Nam hư cấu được nhân viên ca đêm bảo dưỡng tới
năm 2042, nay lệch khỏi chính nhịp sinh hoạt của nó. Chọn hình khối dân dụng
và dấu tay sửa chữa, tránh cyberpunk neon phủ kín hoặc horror gothic vay mượn.

| Lớp | Chất liệu/hình | Vai trò đọc hình |
| --- | --- | --- |
| Kiến trúc | Tường sơn cũ, cửa chớp, mái tôn, sàn chống ẩm, kênh phản chiếu | Silhouette route/cửa rõ, ít micro-detail gây shimmer trên mobile. |
| Thiết bị Trạm 13 | Vỏ polymer đã sửa, tay nắm tròn, vòng dây cộng hưởng, nhãn kỹ thuật tiếng Việt | Nhìn biết grip và trạng thái charge, không dùng logo/UI của IP khác. |
| Cổ vật | Đồ giao nhận/quy hoạch biến đổi theo ký ức, mỗi loại một profile dễ nhận | Outline giữ được khi tối/giảm hiệu ứng, kích thước thống nhất carry clearance. |
| Linh thể | Đường chỉ thời gian, nếp giấy, phản xạ lệch một nhịp | Threat state qua pose/pattern, không chỉ đổi màu hoặc độ trong suốt. |
| Giao diện | Bảng nghiệp vụ hiện đại, biểu đồ nhịp đơn giản, icon gốc | Quy trình dễ đọc, không nhồi màn hình giả cổ làm khó xem HUD. |

Palette proposal: đêm `#101D2B`, surface `#203343`, chữ sáng `#EDF2F3`, đồng
ấm `#DAB06A`, resonance `#65D8CC`, cảnh báo `#EF957A`. Đây là art tokens đề
xuất, không phải giấy chứng nhận contrast; cặp chữ/nền cần QA và điều chỉnh.
Các màu này chưa là CSS runtime. Danger có contour/pattern/caption riêng.

Lighting dùng key/bounce đọc silhouette và practical lights có câu chuyện.
Không dùng vùng đen tuyệt đối để che objective. Đèn đeo người đủ hỗ trợ tìm
route; low tier giảm shadow/postprocess chứ không xóa evidence hoặc ghost cue.
Flash/strobe mặc định tắt theo UX; không chớp toàn màn hình để ép jumpscare.

## Character và creature brief

Nhân viên có trang phục bảo hộ thực dụng, băng tên và thiết bị đeo; không làm
class silhouette quá khác để ảnh hưởng hitbox/AI. Texture không dùng phù hiệu
hoặc cơ quan thật nếu chưa có quyết định nội dung riêng.

- Bóng Khâu Giờ: mảng nửa trong suốt được đường chỉ nối lệch vị trí, động tác
  lặp rồi hoàn tất muộn; parallel-seam cue luôn đọc được ở low tier.
- Người Gấp Lối: lớp giấy/phiến mỏng gấp thành đường viền người thiếu một góc;
  chuyển hướng bằng mở nếp, không copy monster silhouette của trò chơi khác.
- Windup pose mở rõ khỏi idle; Sealed không tiếp tục pose tấn công trong capsule.
  Reduced motion thay micro-jitter bằng pattern/pose tĩnh tương đương.

P1 Kẻ Hứng Mưa/Khách Trễ Đèn có behavior/evidence profile trong AI spec/catalog,
nhưng vẫn cần concept hình ảnh và asset trước production. Không gán biểu tượng
tín ngưỡng thật làm shorthand ác quỷ.

## Animation và technical art

Gameplay state điều khiển animation, không ngược lại. Attack/capture timings
theo simulation event; clip visual không tự cấp damage. Rig/simple mesh có
LOD/material budget theo benchmark, shared materials và ownership rõ.
Module pack phải có collider đơn giản, bounds, portals, nav/cargo metadata,
evidence/anchor sockets và version. Không dùng high-poly collider toàn cảnh.

VFX thể hiện resonance bằng vòng/nhịp/pattern, không fullscreen noise làm mất
caption hoặc reticle. Low/reduced mode giữ timing và signal count tương đương.
Asset unload khi đổi location/session; cache có owner, không dispose tài sản
đang dùng chung hoặc giữ texture sau khi quay trạm nhiều lần.

## Sound palette và mix rules

| Bus | Nội dung | Quy tắc ưu tiên |
| --- | --- | --- |
| Ambience | Mái tôn co nhiệt, nước kênh, quạt chậm, giấy sột soạt | Không tạo code evidence thật nếu chỉ là trang trí. |
| Gameplay effects | Scanner lock, carry strain, artifact pulse, windup, countdown | Critical cues rõ hơn ambience/music, không vượt volume người dùng chọn. |
| Creature | Chữ ký nhịp đều/lệch và âm sắc riêng | Caption/pattern đồng nghĩa; không bắt nghe pitch chính xác. |
| Dialogue | Trạm/đội và phản hồi ngắn | Không nói đè critical cue; có speaker/subtitle/history. |
| Music | Motif ca trực, lớp nhịp căng thẳng | Duck khi evidence/attack/launch, không giả noise mà AI có thể nghe. |

AI nghe **simulation noise events**, không nghe mixer output. Mute/mono/subtitles
không thay threat. Distance/occlusion dùng world queries phù hợp và không làm
caption lộ phòng chưa cảm nhận. Không có jumpscare volume spike, clipping hoặc
ép bật tai nghe. Master limiter/ducking cần QA loudness thực khi có assets;
không ghi một số LUFS tùy tiện như kết quả đã master.

Hài qua vật cưỡng lại quy trình và thoại ngắn của Nghi; không nhạc châm chọc
người gục hoặc phá telegraph. Chưa có nhu cầu TTS/nhạc/image generation ở bước GDD.

## Asset provenance và acceptance

- Mỗi asset nội bộ/ngoài có ID, creator, source, license evidence, attribution,
  modifications và đường dẫn trong manifest trước khi nhập build.
- Concept cần design record; không dùng moodboard copy trực tiếp làm final
  texture/UI. Không tự gán open license cho ảnh/tool output.
- **AS-01 (P0):** mỗi cue quan trọng có visual + caption/audio thay thế, low
  tier/reduced mode giữ ý nghĩa và timing; ghost/cargo silhouette phân biệt được.
- **AS-02 (P1):** module kit đạt collider/nav/cargo metadata contract; lặp vào/
  ra location không tăng GPU/audio resources không giới hạn.
- **AS-03 (P1):** mọi asset shipped có provenance và attribution thực sự trong
  phân phối; không asset thiếu giấy phép; critical sound rõ ở mono/mute captions.

## Design System UI — cập nhật 01/12/2026

Theo art direction trực tiếp của chủ dự án, UI dùng nền xanh mực/ngọc tối,
accent hổ phách cho hành động và tím cho năng lượng dị giới. Xanh ngọc còn
biểu thị trạng thái/tín hiệu ổn định. Chi tiết triển khai và provenance theo
[Design System](../DESIGN_SYSTEM.md). Đây là cập nhật presentation, không đổi
balance, điều kiện capture hoặc nội dung canon đề xuất trong GDD.

## Visual runtime — 14/12/2026

Brief mới của chủ dự án chọn **Stylized Low Poly Horror Comedy**. Bộ kit
procedural và pipeline đang chạy được mô tả trong [Visual direction](../VISUAL_DIRECTION.md):
nhân viên ca trực, ba motif linh thể, chi tiết môi trường/đồ nghề/cổ vật,
animation hai layer, VFX, fog, selective bloom, contact shadows, vertex bake,
quality presets và accessibility dùng chung các cảnh 3D hiện có. `/#visuals`
là xưởng duyệt trình diễn; không phải nhiệm vụ hoặc production content pack.
Màu runtime giữ nền mực, đồng ấm, ngọc ổn định và tím dị giới theo UI brief.
Không đổi sound/gameplay/balance/authority. AS-01…03 cần tiếp tục QA thiết bị,
artist review và profiling; test kỹ thuật VIS không tự hoàn tất các gate đó.

## Audio runtime — 14/12/2026

[Audio System](../AUDIO_SYSTEM.md) triển khai procedural music/ambience, bus mix,
material footsteps, positional cues/occlusion, adaptive transitions và tín hiệu
VI/EN trong runtime hiện có. Tuning âm thanh ở `audio/config.ts`; không đổi
balance gameplay. Không asset audio bên ngoài; provenance theo `dh-audio-system-001`.
Chưa voice/recordings, full-map acoustics hoặc chứng nhận mix/thiết bị thật.
