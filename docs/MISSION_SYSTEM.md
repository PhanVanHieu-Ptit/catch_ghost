# Mission & Extraction System — runtime 08/12/2026

Mở `/#missions` hoặc **Điều hành nhiệm vụ** từ trạm. Đây là một vòng nhiệm vụ
chơi được trên sơ đồ Ga tàu số 0, solo và Colyseus 1–4 người. Các lab 3D,
physics cổ vật, inventory workbench và AI chiến đấu vẫn độc lập. Sơ đồ này là
scenario tự viết, không phải output của procedural-map generator.

## Module và dữ liệu

- `packages/shared/src/missions.ts`: lifecycle, commands, snapshots, manifest.
- `packages/content/src/missions.default.json`: tám template theo yêu cầu,
  training, graph, cargo và tuning; `missions.ts` validate schema, graph và quota.
- `packages/game-core/src/missions.ts`: authority 30 Hz, không React/DOM/network.
  Vị trí là node trong graph, mỗi lệnh move phải qua cạnh hợp lệ và channel.
- `packages/game-core/src/mission-settlement.ts`: reward calculator và repository
  atomic trong bộ nhớ; port để thay bằng transaction database sau này.
- `packages/protocol/src/missions.ts`: strict intents, không nhận actor ID,
  tọa độ, objective completion, credits hoặc outcome do client tự báo.
- `apps/server/src/rooms/MissionRoom.ts`: cùng core, session identity từ socket,
  giới hạn message, reconnect và settlement tự động sau manifest.
- `apps/client/src/runtime/MissionController.ts`: timer/socket lifecycle, Zustand
  snapshot 10 Hz; UI trong `app/MissionOperations.tsx`, VI/EN trong `i18n/missions.ts`.

Nguồn tuning là JSON runtime, clone/freeze khi tạo phiên. `pnpm
content:missions:sync` sinh baseline/schema thiết kế cùng `cfg.missionsRuntime`;
`content:missions:check` phát hiện drift. `cfg.missions`, `cfg.extraction` và
economy của proposal v0.1 vẫn lưu để tham khảo, không điều khiển board này.

## Lifecycle

`Created → Preparing → Loading → Exploring → Extraction → Completed/Failed → Settlement`.

Preparing chọn contract/difficulty; đổi cấu hình hoặc roster xóa ready. Chỉ
leader đang kết nối được configure/deploy; host rời thì người còn lại tiếp quản.
Deploy yêu cầu mọi người sẵn sàng, đóng roster, không late join. Loading đợi
từng client xác nhận sơ đồ có thật đã tải; timer nhiệm vụ chưa chạy. Load gate
không xong trong disconnect grace thì SystemAbort. Ready trước deploy và
quota không đổi do disconnect sau deploy. Countdown cancel trở lại Exploring.

Template collection yêu cầu cargo value ≥ 200 và một hộp linh thể; capture
template chỉ cần một hộp. Research, exploration, transport, stabilization,
support, story dùng các predicate tương ứng. Training dùng research nhưng
không cấp thưởng. Story hiện là đọc hồ sơ tại buồng cộng hưởng, chưa unlock
canon/prerequisite cá nhân. Balance là baseline chưa playtest.

Support có assisted/self revive thực (token thuộc người nhận, tiêu khi hoàn tất)
hoặc phục hồi pin tại supply cho người ở cùng node. Không ghi progress nếu
không có người cần pin. Solo có thể self-revive để đạt support; không cần tạo
đồng đội giả. Relay gây gục khi tích lũy đủ thời gian phơi nhiễm; bleedout vẫn chạy.

## Objective predicates

Required quyết định Success; optional không chặn rút lui. Hidden chỉ hiện trong
tracker sau sự kiện tương ứng. Timed dùng simulation timestamp, không đồng hồ
UI; quá hạn thành Impossible, sự kiện đến muộn không sửa kết quả. Cooperative
optional cần hai người thực giữ task tại cùng node; người bắt đầu trước chờ
helper hoàn tất, không yêu cầu bắt đầu cùng tick. Required đều làm được solo.

`Pending → Satisfied → Committed`; rút cargo về tay làm predicate giảm ngay.
Artifact/capsule chỉ tính khi ở escrow, không chỉ vì người mang đã onboard.
Fact ledger chỉ được tạo từ channel authority hoặc evidence thật của
`CaptureSession`; ID sự kiện/node được deduplicate, không có command complete.
Capture dùng lại bảy bước/năm khóa hiện có với tầm tương tác theo node,
pin, tay trống, reservation và một seal duy nhất. Hộp seal thành cargo thật.
Không có shortcut capture bằng nút cấp thưởng.

## Extraction

Extraction node là `entry`. Chỉ Active, connected, đứng tại neo, không travel,
không channel/capture khác được launch/deposit. Một người mang tối đa một item.
Deposit giữ theo config, chuyển cùng ID từ carried sang escrow. Withdraw yêu
cầu tay trống tại neo, giữ nguyên value; chưa có physics/integrity adapter ở board.

Thiếu required, còn người ở ngoài hoặc có hàng đang mang: cần xác nhận rõ
`confirmedRevision`. Revision gắn roster/cargo/thao tác, không gắn clock mỗi frame.
Thay đổi state làm xác nhận/hold/countdown cũ vô hiệu; không đổi operator ngầm.
Hold 2 giây rồi countdown 5 giây theo baseline, mission deadline 600 giây vẫn chạy.
Active ở neo có thể cancel; operator di chuyển/gục/disconnect hủy countdown.
Board hiện hủy countdown bảo thủ khi có bất kỳ thay đổi revision gameplay,
bao gồm tương tác của đồng đội. Không hoàn thời gian khi cancel.

Trong mỗi tick: disconnect expiry/hazard/bleedout → capture → channel/deposit →
kiểm tra wipe → manifest → deadline. Commit đúng deadline hợp lệ, sau deadline
thì Lost. Ít nhất operator Active có kết nối phải còn ở neo. Downed trong vùng
được rescue; Active/Downed ngoài vùng LeftBehind. Lost/Abandoned không được cứu.
Người disconnect trong grace vẫn là entity ở vị trí cũ, có thể được cứu bởi
operator khác; không tự launch nếu không còn ai kết nối.

Success = launch hợp lệ và toàn bộ required satisfied; Withdrawn = launch hợp
lệ còn thiếu required; Lost = deadline/wipe/anomaly terminal. Không có auto-save
escrow khi thua. Ngoài launch, manifest không có cargo. Manifest được freeze
một lần, mọi gameplay command sau đó bị chặn. Snapshot là copy, UI không sửa authority.

Disconnect dừng channel, hạ cargo cùng ID tại node đang đứng, release capture,
hủy operator. Grace 20 giây theo config, không dừng mission clock. Reconnect
giữ vị trí/status/token/pin/cargo đã hạ và roster; hết grace thành Abandoned.
Pre-deploy leave loại khỏi roster và reset ready. Toàn đội hết grace → Abandoned.

## Reward và settlement

Với cá nhân Extracted (cùng basis manifest, không chia theo người nhặt):

`credits = floor((artifactValue + spiritCount × captureCredits + objectiveBonus + returnedMembers × returnBonus) × difficultyMultiplier)`.

Objective bonus = contractBonus + optionalBonus × min(optional committed, cap),
chỉ Success. Withdrawn giữ cargo/capture/member rewards thật, không objective
bonus. Research = deliveredSpiritCount × captureResearch + discovery mới ×
discoveryResearch. Research không nhân difficulty. Lost/LeftBehind/Abandoned
không credits/capture reward, discovery research có failure cap. Code đã paid
không được trả lại trong mission khác; code ngoài cap vẫn chưa paid. Training
và SystemAbort không có credits/research. UI trình bày breakdown sáu yếu tố.

Key idempotency là `(missionId, playerId)`, encode tuple để tránh collision.
Repository tính receipts, paid discoveries và wallet trên bản sao rồi commit
đồng thời trong một lượt synchronous. Request lặp hoặc người khác yêu cầu settle
không cộng lại. Repository lỗi trả `settlement`, giữ terminal manifest để retry,
không bắt đầu mission mới. Room tự settle khi commit, nên không phụ thuộc client
nhận packet; UI cũng có nút retry dùng cùng manifest/key.

**Giới hạn:** repository online ở bộ nhớ một process, identity là session ID,
chưa phải account authentication/PostgreSQL/Redis. Không có bảo đảm chống nhận
lặp xuyên process/restart hoặc phục hồi mission sau khi room bị dispose. Solo
cũng chỉ giữ ledger trong bộ nhớ trang; không tự import sang online. Chưa có
story flags, species collection, inventory persistence hoặc consumable refund.
Adapter production cần unique key và transaction durable cho toàn bộ receipt,
wallet, paid discoveries, mission manifest và tiến trình; không chỉ cache Redis.

## Kiểm chứng

- `MissionSystem.test.ts`: đủ tám dạng mission, training, capture thật, escrow
  đảo ngược, exact deadline, hazard precedence, success/failure/partial extraction,
  rescue, disconnect/reconnect/all abandoned, objectives hidden/timed/cooperative,
  cấu hình snapshot, replay, first discovery và settlement lỗi/thử lại.
- `MissionRoom.test.ts`: hai socket thật, input giả bị từ chối, partial
  extraction, settlement replay và reconnect cùng entity.
- Content/protocol tests: config không giải được, graph/ID sai, required co-op
  không solo được và forged actor/outcome/reward bị chặn.
- `mission-system.spec.ts`: briefing→tracker→research→extraction→results,
  VI/EN không reset mission, repeat settlement, viewport 390 px và hai browser.

Chưa nghiệm thu thiết bị di động thật, WAN hoặc full P0/P1 3D gameplay.
