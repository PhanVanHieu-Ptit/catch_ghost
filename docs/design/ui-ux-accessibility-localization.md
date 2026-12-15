# UI/UX, accessibility và localization

**Ưu tiên:** P0 vi/en, desktop/touch, critical accessibility; P1 online/care UI;
P2 customization nâng cao. Tuning: `cfg.ux`; gameplay parameters vẫn do simulation.
Phụ thuộc: [controls](controls-and-interaction.md), [art/sound](art-and-sound-direction.md).

## Information architecture

| Screen | Nội dung tối thiểu | Action và error state |
| --- | --- | --- |
| Entry/trạm | Tên game, chơi solo, tutorial, settings | P0 không hiện co-op giả; P1 thêm tạo/vào phòng. |
| Lobby/briefing | Roster, nghề, mission/difficulty, quota/kit | Ready bị xóa khi đổi config; mismatch version/load rõ lý do. |
| HUD | HP/downed/token, stamina theo ngữ cảnh, tool/pin, carry/load, anomaly band, objective, deadline | Critical alert không bị lore/chat che; chưa đủ pin/capsule/LOS có reason. |
| Notebook | Evidence theo type, hypothesis, recipe khi identified, map landmarks đã biết | Không lộ ghost hidden hoặc đánh code giả thành true evidence. |
| Extraction | Cargo escrow/required, boarded/outside, countdown | Xác nhận rút sớm/bỏ người gắn ledger version; cancel rõ. |
| Debrief | Team outcome + personal state, loot/research breakdown, lost/consumed items | Pending save khác saved; retry không grant lại. |
| Base/care (P1) | Wallet/rank, module sockets, species archive/comfort | Full active collection có swap/archive; không CTA mua nút vô tác dụng. |

HUD trình bày **việc cần làm tiếp**, không tràn metadata kỹ thuật. Không đưa
WebSocket/DB/tickrate vào gameplay trừ diagnostics panel tự mở. Caption nguy
hiểm ưu tiên cao hơn thoại đùa, có backlog cho câu bị cắt.

## Responsive và input

Full-page game canvas với UI overlay trong safe area; không là landing page.
Desktop dùng pointer lock có chủ ý; tablet/mobile drag-look và joystick.
Landscape khuyến nghị, portrait vẫn truy cập controls/menu/critical HUD, không
ép xoay bằng một màn chặn duy nhất. Touch targets/text min từ config; text
phóng lớn không chồng extraction/capture controls hoặc cắt tiếng Việt.

Keyboard focus visible và restore đúng sau dialog; Esc/back đóng overlay trước
khi rời trận. Không input xuyên UI xuống world; mất focus release actions.
Settings thay được ngoài/trong trận, ngoại trừ quality change cần rebuild scene
phải có thông báo; không reset mission hoặc tạo immunity trong co-op.

## Accessibility requirements

- Subtitles/captions mặc định theo config; tất cả âm thanh gameplay quan trọng
  có label loại sự kiện và hướng **chỉ khi người chơi thật sự cảm nhận được**.
  Không caption tên loài/địa chỉ ghost khi chỉ có một tiếng vọng mơ hồ.
- Màu đi kèm shape/pattern/text; anomaly/capture không chỉ là đỏ-xanh. Frequency
  là slider có số/nhãn và phím bước, cadence là lựa chọn có text và preview.
- Reduced motion loại bob/blur/whip/camera shake; reduced flash dùng fade/chữ
  thay strobe. Gameplay duration, cue timing và thông tin giữ nguyên.
- Separate master/music/ambience/effects/dialogue, mute, mono mix và caption size.
  Không yêu cầu âm lượng lớn hoặc đeo tai nghe để hoàn thành.
- FOV/sensitivity/UI scale theo range config; remap, invert look, hold/toggle
  cho sprint/interact/capture. Toggle vẫn bị server cancel theo luật.
- Không QTE nhấp nhanh, pitch discrimination thuần tai hoặc nhịp phản xạ bắt
  buộc. Guided mode giảm áp lực theo profile và giữ reward chuẩn.
- Menu có semantic labels, reading order và keyboard navigation. Gameplay 3D
  chưa được tuyên bố hoàn toàn chơi bằng screen reader; kiểm chứng menu riêng.

Contrast target và kích thước là mục tiêu nội bộ, không tự nhận chứng nhận
accessibility. QA low-vision/deaf/motor scenarios và thu feedback thực trước
khi công bố mức hỗ trợ.

## Localization contract

vi là locale mặc định, en cùng phạm vi tính năng. Dùng key ổn định cho mission,
item, loài, UI, captions, errors; content ID không dịch. Format số/thời gian
theo locale, không nối chuỗi thủ công cho quantity/gender/plural.

String entry định nghĩa key, context, placeholders, vi/en, độ ưu tiên và
caption speaker. Placeholder tên người/ID không render HTML; font có đủ dấu
tiếng Việt. Text field tên được giới hạn/sanitize ở authority khi online.
Đổi locale ngay không reload world; notebook dùng code nên evidence không đổi.
Fallback locale gốc chỉ để phục hồi lỗi; missing key là blocker cho critical
UI khi release, không hiển thị raw key cho người dùng.

## Error/recovery UX và edge cases

- WebGL không khả dụng/context lost: hướng dẫn retry/giảm quality, solo pause;
  co-op báo server vẫn chạy. Context restore không regrant baseline/rewards.
- Audio autoplay bị chặn: thao tác bật âm thanh riêng, captions vẫn hoạt động.
- Network reconnect: hiển thị grace còn lại và trạng thái nhân vật, không giả
  pause. Server SystemAbort khác với người dùng tự rời.
- Mission Resolving/DB pending: nút retry đồng bộ kết quả, không replay mission
  với cùng ID. Back/refresh không được báo saved khi chưa commit.
- Text expansion en/vi, keyboard ảo, notch và font scale phải giữ Cancel/Launch
  và Drop accessible. Không đưa button destructive sát primary khi touch.

## Acceptance criteria

- **UX-01 (P0):** full loop ở vi/en trên desktop và touch; mọi critical action
  truy cập được không hover/right-click; UI scale lớn vẫn đọc và thao tác được.
- **UX-02 (P0):** mute toàn bộ vẫn nhận diện/capture/né cue/extract bằng visual;
  grayscale vẫn phân biệt trạng thái; reduced flash/motion không mất thông tin.
- **UX-03 (P0):** keyboard-only menus/focus, remap và hold/toggle hoạt động;
  nhập text/menu không tạo command movement/use.
- **UX-04 (P1):** pending/save/reconnect/left-behind được trình bày đúng, UI
  không nói team Success đồng nghĩa người Lost nhận credits.
- **UX-05 (P0/P1):** không missing key critical, không placeholder sai/HTML injection;
  đổi locale trong notebook/capture không thay data hoặc hủy channel vô cớ.

## UI prototype đã triển khai — 01/12/2026

Xem [Design System](../DESIGN_SYSTEM.md) cho tokens, component APIs, 10 màn
hình và hành vi keyboard/touch/standard gamepad. Settings lưu VI/EN, cỡ chữ,
reduced motion, high contrast và captions mẫu. HUD/outcome là snapshot minh
họa được ghi nhãn, không là gameplay hoặc kết quả trận thật. Chưa nghiệm thu
UX-01/02/03 của vòng chơi; chưa có audio engine, quality, gameplay remap hoặc
chứng nhận thiết bị/accessibility. Các yêu cầu sản phẩm ở trên vẫn là mục tiêu.

## Audio runtime — 14/12/2026

[Audio System](../AUDIO_SYSTEM.md) thay ghi chú lịch sử “chưa có audio engine”
trong phạm vi scene/lab đang chạy: opt-in, bus volumes lưu, chỉ báo có hướng và
phụ đề VI/EN cho cue quan trọng. Tắt captions vẫn có tên hành vi và hướng;
master=0/autoplay bị chặn không tắt chỉ báo. Không thay QA screen reader/thiết bị thật.

## Runtime UX — 15/12/2026

[Rà soát UX và user journeys](../UX_REVIEW.md) ghi phạm vi từng màn, tutorial
8 bài dùng authority thật trong fixture độc lập, skip/checkpoint/replay,
remap/sensitivity/FOV lưu, preference mở mode Relaxed thực sự, Settings trong phiên, confirmation
rời/đổi phiên và cải thiện mobile/capture/recovery VI/EN. Không đổi balance,
reward policy hoặc authority. Mode Relaxed và Training dùng policy an toàn/không thưởng đã có.
Bằng chứng automation không thay playtest có người tham gia/thiết bị thật;
không nghiệm thu toàn bộ UX-01…05 hoặc P0/P1.
