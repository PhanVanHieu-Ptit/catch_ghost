# Story & Game Modes — runtime 13/12/2026

Điểm vào: menu chính → **Hồ sơ dài hạn & chế độ chơi**, hoặc `/#story`.
Nguồn runtime: `packages/content/src/story.default.json`, được parse bằng Zod.
Đây là nội dung nguyên bản viết theo yêu cầu sáu chương; chưa playtest balance
hoặc nghiệm thu art/canon cuối cùng. Bổ sung này thay proposal `hs13_001..003`
trong phạm vi campaign mới, không tự chuyển các flag proposal thành tiến trình.

## Phạm vi triển khai

- Sáu chương, mỗi chương hai nhiệm vụ tuần tự: ghi tín hiệu ở bàn điều hành,
  rồi nghiên cứu mẫu và thu hồi cargo trị giá ít nhất 200. Mục tiêu lấy từ JSON.
  Có thể chơi lại các nhiệm vụ đã mở; không cần đọc lore để hiểu mục tiêu.
- 36 entry Việt/Anh: mỗi chương có briefing, research log, artifact memory,
  environmental clue, dialogue ba câu và unlockable archive. Tổng 18 câu thoại.
- Chơi thực trên MissionSystem với bản đồ node hiện tại, extraction và settlement
  hiện có. Bàn điều hành là tên narrative của socket `story`/buồng cộng hưởng.
  Không phải sáu bản đồ 3D hoàn chỉnh; catalog pack 12 story mission vẫn độc lập,
  không được tự promote hoặc tính lại vào campaign runtime này.
- Story solo lưu trên thiết bị. Sáu mode còn lại hỗ trợ solo và room `mission`
  Colyseus thật 1–4 người, gồm Custom Room có mã phòng. Room cũ và lobby
  `nightshift` giữ luồng riêng. Story online/account campaign chưa triển khai.
- Không tự tuyên bố hoàn tất gate M1/M2/M3 hoặc hỗ trợ thiết bị chưa kiểm tra.

## Sáu chương và tuyến hé lộ

| Chương                      | Phát hiện                                                                                                       | Câu hỏi nối tiếp                                                                                         |
| --------------------------- | --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| 1. Tín hiệu đầu tiên        | Ga tàu số 0 phát nhịp đợi người nhận ca qua đường dây đứt.                                                      | Vì sao nhịp đó có trên sơ đồ những phòng không có cửa?                                                   |
| 2. Những căn phòng biến mất | Phòng bị xóa khỏi sổ đi vào khoảng thời gian không có người phụ trách. Ghi công việc bỏ dở giúp phòng hiện lại. | Mực sửa sổ trùng tem niêm phong của trạm.                                                                |
| 3. Ký ức trong cổ vật       | Đồ vật ghi thao tác bàn giao, không phải bản quay khách quan. Trạm từng là mạng lưới bàn giao dân dụng.         | Các giao điểm thành phố cùng mất nhịp.                                                                   |
| 4. Thành phố lệch pha       | Chuỗi xác nhận theo thứ tự tạo tuyến ổn định; phát một nhịp đồng loạt làm các điểm giằng nhau.                  | Bản sửa quy trình gộp hai người giao/nhận thành chữ ký tự động.                                          |
| 5. Bí mật Trạm 13           | Tự ký xác nhận những việc không ai làm. Trạm công bố bản gốc và nhận trách nhiệm về ca trống.                   | Tắt tự ký chưa giải phóng các công việc cũ.                                                              |
| 6. Bên kia màn sương        | Chuỗi bàn giao hai chiều ổn định ranh giới với Miền Vọng; không cần tiêu diệt một kẻ thù.                       | Kết thúc hồ sơ chính, mở nhiệm vụ chăm sóc tuyến/nghiên cứu tiếp; không reset bí mật để farm cốt truyện. |

Lâm An, Đỗ Nghi và Vũ Mộc kế thừa hồ sơ nội bộ. Hội thoại mới được viết riêng,
không che hướng dẫn nguy hiểm hoặc sửa luật gameplay. Ký ức cổ vật là mẫu âm
vọng tái dựng sau thu hồi cargo, không thêm ngầm một item/model mới cho mỗi
đồ vật được nhắc trong văn bản. Bản đồ node giữ cùng socket/dữ kiện giữa lần chơi;
không tuyên bố đã author environmental placement trên sáu map 3D.

## Quyền sở hữu và mở khóa

`StoryProgression` nhận manifest từ authority sau settlement, riêng từng người.
Chỉ mode `story`, outcome `Success`, cá nhân `Extracted`, mọi primary `Committed`
và đầy đủ các mission trước đó mới ghi tiến trình. Khách/manifest vượt tiến trình
không được lưu success chờ hồi tố. Replay một mission cũ không đẩy mission sau.
Đọc, skip, tìm kiếm, import hợp lệ và replay hội thoại không phát thưởng.

`ChapterDefinition` có thứ tự, prerequisite, recap key và hai mission definitions.
Content gate kiểm tra chuỗi sáu chương không cycle, unique IDs, reference chương,
đủ sáu kênh/chương, objective và localization vi/en. Runtime save parser kiểm tra
version, prefix mission hoàn tất, ownership và cursor trước khi restore.

| Kênh               | Mở khóa                                                          | Đọc lại                                                    |
| ------------------ | ---------------------------------------------------------------- | ---------------------------------------------------------- |
| Mission briefing   | Bắt đầu một nhiệm vụ đã đủ prerequisite của chương.              | Archive ngay cả khi chuyến đi bị gián đoạn.                |
| Character dialogue | Cùng điều kiện briefing.                                         | Ba câu, mở lại từ đầu; cursor hiện tại được lưu.           |
| Research log       | Success/Extracted có discovery `research/*`.                     | Archive; không yêu cầu nghiên cứu lần đầu một lần nữa.     |
| Artifact memory    | Success/Extracted có cargo cổ vật thật ở custody `extracted`.    | Archive; không phát thưởng đọc.                            |
| Environmental clue | Success/Extracted có discovery `secret/*` từ khảo sát lối khuất. | Có thể replay mission chương đó để bổ sung.                |
| Unlockable archive | Hoàn tất cả hai mission của chương.                              | Kết luận/recap, không hiển thị trước cho chương đang khóa. |

`ArchiveSystem` lọc chỉ entry sở hữu, tìm trong title/body/thoại theo locale,
đánh dấu đã đọc idempotent. `DialogueSystem` có open/next/skip/current. Skip đóng
reader và đánh dấu đã xử lý nội dung, giữ transcript; không đổi objective/reward.
Reader không pause timer nhiệm vụ hoặc bắt các thành viên khác chờ; người chơi
có thể đọc briefing trước deploy và đọc lại sau chuyến đi.

## GameModeRegistry và luật riêng

Registry clone catalog cho mỗi run, snapshot rules trong MissionSystem. Đổi mode
hoặc custom rules cần một run mới. `configure` không đổi hợp đồng hoặc difficulty
của run có mode; difficulty cố định standard. Không sửa base catalog dùng chung.

| Mode                | Gameplay                                                                                                             | Reward rules                                                                                                                                                                                                                        |
| ------------------- | -------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Story Mode          | Campaign prerequisite cá nhân, hai primary template/chương, deadline 600s, hazard 12s.                               | Cargo ×1; contract 100; optional 25; spirit 80 credits/20 research; discovery 5 (failure cap 10); return 10/người. Salvage, XP/mastery và archive eligibility.                                                                      |
| Standard Expedition | Contract collection, 600s, hazard 12s.                                                                               | Các mức chuẩn như Story nhưng không mở story flags/archive mới. Có salvage và progression.                                                                                                                                          |
| Research Expedition | Contract research, 900s, hazard 24s.                                                                                 | Không credits từ cargo/contract/optional/return; spirit 40 research; discovery 10 (failure cap 20). Có character progression; không materials/fragments/collections hoặc base grants.                                               |
| Endless Anomaly     | Contract stabilization, không deadline; mỗi 45s một đợt; hazard threshold `max(6, 12/(1 + waveIndex*0.2))` giây.     | Cargo ×1; contract 80; optional 10; spirit 60 credits/15 research; discovery 3, failure cap 0; return 5/người. Mỗi đợt đã ổn định và sống qua hết đợt thêm 30 credits, chỉ khi Success/Extracted; tổng bonus đợt có cap 100000/run. |
| Custom Room         | Chọn collection/research/exploration/stabilization; deadline nguyên 120–1800s; bật/tắt hazard. Solo hoặc online 1–4. | Economy/progression/salvage tắt: không tiền, research, XP, mastery, achievements, item collection, căn cứ hay story.                                                                                                                |
| Training Mode       | Contract training, không deadline/hazard; tự do luyện move/task/capture/extraction.                                  | Mọi reward và durable progression tắt.                                                                                                                                                                                              |
| Relaxed Exploration | Contract exploration, không deadline/hazard hoặc downing; đọc lại archive sở hữu.                                    | Mọi reward và durable progression tắt; không mở story canon mới.                                                                                                                                                                    |

Hazard là exposure trên node relay, không phải một Anomaly director mới.
Endless chỉ thêm fact stabilization duy nhất cho mỗi đợt. Thưởng đợt chỉ tính
sau khi đợt kết thúc và có khảo sát trạm tiếp sóng trong đợt đó: đứng yên ở
extraction không tự tích thưởng. Khi rời relay về node an toàn, exposure Endless
reset; sàn 6s giữ task 3s + đường rời 2s có thể làm solo. Replay task trong cùng
đợt không nhân thưởng. Vẫn có thể rút sớm bằng xác nhận; outcome `Withdrawn`
không nhận contract/wave bonus. Failure không nhận wave/cargo credits.

Calculator áp dụng `economy`, `artifactFactor`, các rates riêng và `salvage`
trước khi cấp materials/fragments/collections. CharacterAuthority kiểm tra riêng
`progression`; BaseGrant kiểm tra `salvage`. Không chỉ ẩn con số trên UI. Existing
settlement receipt và discovery ledger giữ idempotence; không tạo thêm chapter
completion bonus có thể nhận lặp bằng reader. Reward rates chưa playtest.

Server parse creation options và tự resolve registry. Client chỉ chọn mode và
custom bounds; không gửi giá trị rewards, waves, position hoặc complete chapter.
Joiner dùng snapshot mode của host, không ghi đè bằng mode đang chọn cục bộ.
Không nhận save Story của client làm tiến trình authoritative online.

## Lưu và tiếp tục

`LocalStoryController` dùng `da-hanh.story.v1`, schemaVersion 1 và contentVersion.
Lưu chapter/mission hoàn tất, entry sở hữu/đã đọc và entryId/line của reader qua
Zustand snapshot theo sự kiện. Không React state theo frame. Import/export JSON,
write failure và nút retry có trạng thái hiển thị; save lỗi hoặc khác version giữ
nguyên bản cũ đến khi import hợp lệ. Không tự reset hoặc quảng cáo migration
chưa có. Đây là bản lưu solo độc lập với IndexedDB economy/character/base.

Run dở không serialize vị trí/cargo/simulation: reload tiếp tục mission chưa
hoàn tất từ đầu, giữ kết quả đã settlement và cursor đọc. Reader có thể dùng
trong/chưa bắt đầu run. Session owns fixed-step timer, room listeners/socket;
exit/dispose dọn chúng qua MissionController. Story online/durable account,
cloud sync, voice acting và sáu campaign map 3D chưa nằm trong implementation.

## Kiểm chứng và tuning

- `apps/client/src/runtime/StorySystem.test.ts`: chạy đủ 12 mission thật, mở đủ
  36 entry, restore, prerequisites, idempotence, skip/replay/search, sandbox reward
  gates, research-only reward, deadline/no-deadline và Endless wave banking/loss.
- `StoryController.test.ts`: save/cursor/reload/import, corrupt preservation,
  storage failure/retry. `MissionRoom.test.ts`: hai client thật, custom snapshot,
  chống đổi contract và cấm forged creation options/reward injection.
- `tests/e2e/story-system.spec.ts`: reader/reload/skip → deploy → story task →
  extraction → tiếp mission sau; relaxed ở viewport cảm ứng 390×844.
- `pnpm content:story:sync/check`: đồng bộ `config/story.default.json`, JSON
  schema catalog/save. JSON Schema kiểm kiểu; parser Zod chạy thêm graph/ref/i18n
  semantic checks, không coi JSON Schema tự đủ để chứng minh reachability.

Mở rộng chương/contentVersion cần migration tường minh và kiểm thử trước khi
thay save cũ. Không bổ sung dịch vụ/dependency hoặc tài sản ngoài cho hệ này.
