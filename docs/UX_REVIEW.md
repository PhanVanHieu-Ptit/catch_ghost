# Rà soát trải nghiệm Dạ Hành — 15/12/2026

Phạm vi là runtime hiện có, đối chiếu [contract UX](design/ui-ux-accessibility-localization.md),
[thiết kế](DESIGN_SYSTEM.md), [mission](MISSION_SYSTEM.md), [base](BASE_HUB_SYSTEM.md)
và [multiplayer](MULTIPLAYER_SYSTEM.md). Đây là kiểm thử hành trình bằng automation
và rà soát ảnh Chromium; chưa phải nghiên cứu usability có người tham gia hoặc
chứng nhận accessibility/thiết bị thật. Không nghiệm thu full P0/P1.

## Những điểm đã xử lý

| Khu vực               | Vấn đề phát hiện                                                 | Hành vi hiện tại                                                                                                                          |
| --------------------- | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Main Menu             | Quá nhiều CTA ngang hàng, đi vào lab dễ hơn vòng chơi            | Solo, tutorial, lobby và căn cứ ở nhóm chính; disclosure riêng cho phòng thử nghiệm; Settings trên thanh điều hướng                       |
| Lobby                 | Rời phòng ngay bằng một lần chạm                                 | Xác nhận rời khi còn phiên; hủy giữ phòng; mất kết nối có trạng thái và khóa thao tác như authority                                       |
| Mission Selection     | Hồ sơ làm quen mở mission training theo nút thay vì dạy thao tác | Hồ sơ làm quen mở tutorial tám bài; solo mở Mission Operations thực                                                                       |
| Character Selection   | Dễ hiểu nhầm chọn nghề là bắt buộc phải chơi online              | Chọn nghề vẫn ở Personnel và briefing thực; solo là CTA chính, không buộc tạo phòng                                                       |
| Equipment Preparation | Bàn thiết bị có thể bị hiểu nhầm là loadout mission              | Thông báo bàn độc lập, chưa transfer sang mission theo nút; lesson thiết bị chỉ có một nhân vật thật trong simulation                     |
| In-game HUD           | Cài đặt/phím/cargo phủ phần lớn viewport sandbox                 | Settings/cargo mở theo nhu cầu; safe area và 100dvh; objective, thao tác và captions vẫn truy cập được; HUD mẫu tiếp tục được ghi nhãn    |
| Inventory             | Phải kéo thả mới tìm ra thao tác, chi tiết ở xa khi touch        | Giữ tap item → Equip/Use và keyboard, không buộc drag; tutorial mobile đưa chi tiết đã chọn lên trước lưới; trạng thái trống có hướng dẫn |
| Capture UI            | Bằng chứng là raw code; nhịp thiếu thời gian chờ                 | Nhãn/miêu tả dấu hiệu VI/EN; số đích tần số/pha; đếm ngược nhịp hỗ trợ, nút chờ có disabled; hình + chữ không phụ thuộc màu/âm            |
| Extraction UI         | Người mới không biết ký gửi trước khởi hành                      | “Việc tiếp theo” nêu mang hàng/ký gửi; giữ confirm theo revision khi bỏ mục tiêu/đồng đội, đếm ngược và roster thực                       |
| Results               | Dễ bỏ qua quyết toán hoặc không biết về căn cứ                   | “Chưa quyết toán” chỉ khi chưa có reward; giữ retry idempotent và breakdown cá nhân; CTA về căn cứ trong Mission Operations               |
| Base Hub              | Sensitivity không lưu, thiếu settings trong scene                | FOV/remap/sensitivity lưu dùng chung, Settings mở trong hub; lesson nâng cấp dùng BaseSystem riêng                                        |
| Settings              | Gameplay remap chỉ trong sandbox và mất khi mở lại               | Migration/bounds cho bindings/sensitivity/FOV/relaxed; chặn phím trùng, lưu tức thời; Settings trong mission/lobby/base/tutorial          |

FOV áp dụng camera người chơi của sandbox, tutorial 3D và base; camera tổng
quan của buồng co-op giữ thiết kế riêng. Remap movement và sensitivity đã dùng
trong buồng co-op; các thao tác theo node dùng button/keyboard focus, không giả
lập inventory hoặc FPS tương tác chưa nối. Đổi Settings online không dừng server.

“Ưu tiên độ khó thư giãn” mở mode **Relaxed Exploration** thực sự cho phiên
solo Mission Operations mới: không hạn giờ, không hazard, không thưởng/mở khóa,
theo policy có sẵn của Story & Game Modes. UI nói rõ các giới hạn này. Không sửa
mode của nhiệm vụ đang chơi hoặc mode do host chọn. Mức guided cũ chỉ ảnh hưởng
hệ số thưởng trong MissionSystem, nên không dùng nó để tuyên bố giảm nguy cơ.
Bài extraction dùng mode Training hiện có, cũng không hạn giờ/hazard.

## Tutorial tương tác

Mở `/#tutorial` hoặc CTA trên bàn trực. Tiến độ `dh.tutorial.v1` chỉ ghi checkpoint
bài tiếp theo, không ghi world dở dang. Bỏ qua không đánh dấu hoàn tất. Khi quay
lại, bài hiện tại bắt đầu lại; bước capture có thể cần dò/nhận diện lại sau reload.
“Làm lại bài này” hủy toàn bộ simulation tập luyện trước và khởi tạo bài hiện tại;
“Chơi lại từ đầu” ở màn hoàn tất quay về bài 1. Không đụng base/wallet/story thật.

| Bài              | Điều kiện mở nút tiếp                                                                    |
| ---------------- | ---------------------------------------------------------------------------------------- |
| Di chuyển/camera | Motor thật di chuyển ít nhất 1 m và camera xoay ít nhất 0,2 rad                          |
| Nhặt/vận chuyển  | Có vật đang cầm, vận chuyển liên tục ít nhất 1 m; thả rồi nhặt không cộng khoảng cách cũ |
| Thiết bị         | InventorySystem tạo scan effect từ thiết bị đã trang bị                                  |
| Nhận diện        | CaptureSession xác nhận giả thuyết; chọn sai không qua bài                               |
| Thu phục         | Hoàn tất các khóa và authority trả captured sau seal                                     |
| Dị biến          | Thu hồi mẫu và kích hoạt neo tại archive qua topology hợp lệ                             |
| Extraction       | MissionSystem training có outcome Success và ít nhất một cổ vật thực sự extracted        |
| Nâng cấp         | BaseSystem tập luyện mua open-rest và trừ chi phí đúng một lần                           |

Các bài dùng SceneManager/Rapier, InventorySystem, CaptureSession, AnomalySession,
MissionSystem và BaseSystem hiện có. Tách simulation khỏi React; snapshot theo
nhịp giới hạn. Timer/input/physics/audio/GPU được cleanup khi skip/restart/unmount.
Các bài dùng các fixture khác nhau, không chuyển mẫu thu phục hay loadout giữa
fixture. Điều này được nói rõ trong hướng dẫn, không gọi đây là mission 3D liền mạch.

## Hành trình kiểm thử

| ID    | Hành trình và điều kiện thành công                                                                                                               | Bằng chứng                                                |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------- |
| UJ-01 | Người mới: menu → tám bài → hoàn tất → replay; không ảnh hưởng base thật                                                                         | `experience.spec.ts`, `TutorialSession.test.ts`           |
| UJ-02 | Bỏ qua, quay lại checkpoint, VI→EN ở 390×844, 844×390 và tablet 768×1024; cỡ chữ 150%, contrast/reduced/mute                                     | `experience.spec.ts`, ảnh training-touch                  |
| UJ-03 | Đổi phím, từ chối trùng, sensitivity/FOV, reload; solo mới Relaxed không hạn giờ/nguy cơ/thưởng; mở Settings trong mission; hủy rời giữ cấu hình | `experience.spec.ts`, `gamepad.test.ts`, preference tests |
| UJ-04 | Briefing → ready → deploy → research → extraction → kết quả → retry không nhân thưởng; VI/EN và touch                                            | `mission-system.spec.ts`                                  |
| UJ-05 | Hai trình duyệt: vào phòng, ready/load, một người ở ngoài khi rút sớm; kết quả cá nhân đúng                                                      | `mission-system.spec.ts`, multiplayer regression          |
| UJ-06 | Keyboard/touch sandbox: nhặt/mang/đặt, pause/blur, input độc lập, context/asset failure; căn cứ và inventory                                     | engine/artifact/base/inventory regression                 |
| UJ-07 | Menu focus trap/restore, gamepad menu, subtitles/mute/autoplay, loading chunk retry                                                              | design-system/audio/foundation regression                 |

Automation không đo được khả năng người chơi tự hiểu câu chữ, thời gian học,
cảm giác sợ/hài hay mức dễ chịu của camera. Playtest có người tham gia vẫn cần:
ít nhất người mới keyboard, người dùng touch/tablet, người chơi cần chữ lớn,
người chơi không dùng âm thanh; ghi task success, thời gian, lần nhờ trợ giúp,
mis-tap và nhận xét trước khi sửa balance. Không có số liệu người dùng thật được
suy diễn từ kết quả automation.

## Khả năng tiếp cận và trạng thái biên

- Desktop keyboard/mouse và touch giữ đường thao tác không hover/right-click;
  gamepad chuẩn có stick movement/look, A jump, X interact, Y drop, B crouch và
  stick trái sprint trong InputManager khi canvas có focus. Menu chính có gamepad
  riêng. Chưa nghiệm thu gamepad vật lý/toàn bộ co-op.
- Text scale 80–150%, high contrast, chỉ báo chữ/hình/số, captions, reduced
  motion/flashes, audio buses và graphics presets giữ VI/EN. Không tuyên bố
  gameplay 3D hoàn toàn chơi được bằng screen reader.
- Cargo rỗng chỉ dẫn khám phá; lỗi kết nối có retry/solo; disconnect khóa thao
  tác và nói giữ tab; không hứa reconnect khi server đã đóng phiên.
- Lazy import/render error có reload/về trạm. Tutorial 3D lỗi có retry/skip.
  Storage lỗi không chặn học và có cảnh báo; reset settings phải xác nhận.
- Confirmation rời/đổi phiên không tự cấp extraction/reward; giữ confirm theo
  revision cho extraction. Có focus trap và restore từ component UI dùng chung.

## Kết quả kiểm chứng

- Lint và dependency boundaries, typecheck toàn workspace, production build,
  định dạng các file mã đã đổi, visual provenance/asset snapshots và catalog
  sáu content pack đều đạt.
- Bộ unit/integration đã chạy với 520 test đạt và 7 test PostgreSQL bỏ qua do
  chưa cấu hình database. Các test bổ sung cho preference/input/tutorial (16)
  và mode Training/Relaxed (13) đều đạt sau các thay đổi cuối.
- Hồi quy Chromium bao phủ 79 ca; các ca đã sửa được chạy lại. Tổng cộng 77 ca
  có kết quả đạt, 2 ca bỏ qua (online wallet cần PostgreSQL và native Pointer Lock
  bị headless từ chối). Bộ engine/tutorial/mission chạy trên build cuối đạt
  19/20, với đúng ca native Pointer Lock bỏ qua; fallback kéo camera vẫn đạt.
- Rà soát ảnh phát hiện và sửa tiêu đề tutorial bị ép chữ ở 150%, đồng thời
  sửa vùng footer bị audio dock che. Không chỉ dựa vào assertion không overflow.

## Giới hạn còn lại

Chưa gộp tất cả labs, node mission, buồng co-op và sáu map thành một thế giới 3D;
chưa transfer inventory/base budgets đồng nhất; chưa hỗ trợ mọi browser, notch,
bàn phím ảo, gamepad vật lý, screen reader và mọi thiết bị mobile thật. Các fixture
và màn HUD/results mẫu còn giữ dưới nhãn prototype để phục vụ review. Cần QA thủ
công các vùng nhìn HUD ở chữ lớn trên thiết bị thật và kiểm thử độ tương phản bằng
công cụ chuyên dụng trước release. Các gate UX-01…05 tổng thể vẫn có phần chờ.
