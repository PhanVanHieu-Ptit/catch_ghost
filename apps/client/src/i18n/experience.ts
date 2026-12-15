import type { Locale } from '@da-hanh/shared';
const vi = {
  play: 'Chơi nhiệm vụ solo',
  tutorial: 'Huấn luyện tương tác',
  labs: 'Phòng thử nghiệm',
  next: 'Bài tiếp theo',
  skip: 'Bỏ qua huấn luyện',
  replay: 'Chơi lại từ đầu',
  complete: 'Đã hoàn thành thao tác',
  waiting: 'Thực hiện hướng dẫn để tiếp tục',
  finished: 'Hoàn tất huấn luyện',
  practice: 'Khu huấn luyện độc lập; không tiêu tài nguyên, không cấp thưởng vào hồ sơ thật.',
  settings: 'Tùy chọn chơi',
  fov: 'Góc nhìn',
  relaxed: 'Ưu tiên độ khó thư giãn',
  relaxedHint:
    'Phiên solo mới dùng Khám phá thư giãn: không hạn giờ, không nguy cơ, không nhận thưởng. Chủ phòng chọn mode co-op.',
  relaxedActive:
    'Khám phá thư giãn · Không hạn giờ · Không nguy cơ · Không nhận thưởng hoặc mở khóa',
  remap: 'Đổi phím',
  remapHint: 'Chọn ô rồi nhấn phím. Tab chuyển ô; Escape hủy. Phím trùng sẽ bị từ chối.',
  controlsScope:
    'Phím lưu cho sandbox, huấn luyện 3D, căn cứ và di chuyển trong buồng co-op. Gamepad chuẩn: cần trái di chuyển, cần phải nhìn, A nhảy, X tương tác. Chạm: cần trái di chuyển, kéo vùng 3D để nhìn. Buồng co-op có điều khiển riêng.',
  cancel: 'Tiếp tục chơi',
  leave: 'Rời phiên hiện tại?',
  leaveHint:
    'Rời hoặc đổi phiên sẽ kết thúc phiên solo; trong co-op đồng đội vẫn tiếp tục. Tiến độ nhiệm vụ chưa rút lui sẽ mất.',
  confirm: 'Rời phiên',
  groundEmpty: 'Chưa có vật phẩm dưới đất. Chọn vật phẩm trong ba lô để trang bị hoặc sử dụng.',
  emptyCargo: 'Chưa có hàng ở đây. Khám phá khu vực khác hoặc mang cổ vật về điểm rút lui.',
  nextAction: 'Việc tiếp theo',
  prepare: 'Chọn nghề, loại nhiệm vụ và độ khó, rồi xác nhận sẵn sàng.',
  exploring: 'Theo dõi mục tiêu, mang hàng về Điểm neo rút lui và ký gửi trước khi khởi hành.',
  extraction: 'Đang rút lui. Theo dõi đếm ngược và vị trí đồng đội.',
  returnBase: 'Về căn cứ',
  pendingSave: 'Chưa quyết toán. Thử lại để ghi nhận phần thưởng; không nhận thưởng hai lần.',
  disconnected:
    'Mất kết nối. Điều khiển đã khóa; đang chờ kết nối lại. Không đóng tab để giữ cơ hội nối lại.',
  connectionError: 'Không thể mở phiên. Kiểm tra máy chủ và thử lại, hoặc chọn solo.',
  retry: 'Thử lại',
  equipmentScope: 'Bàn thiết bị độc lập; bộ đồ ở đây chưa chuyển sang nhiệm vụ theo nút.',
  progressLost: 'Không lưu được tiến độ hướng dẫn. Bạn vẫn có thể học và chơi lại trong phiên này.',
  movement: 'Di chuyển và camera',
  movementHint:
    'Chọn vùng 3D, di chuyển ít nhất 1 m và xoay camera. Dùng phím đã gán hoặc cần cảm ứng; kéo vùng quan sát để nhìn.',
  carry: 'Nhặt và vận chuyển cổ vật',
  carryHint:
    'Đến mẫu Chuông Im ở phía trước, nhìn vào mẫu rồi tương tác. Mang mẫu đi ít nhất 1 m; có thể thả hoặc đặt lại.',
  equipment: 'Sử dụng thiết bị',
  equipmentHint:
    'Trang bị Máy quét dị thường vào ô Cầm tay, rồi sử dụng. Quan sát pin và tín hiệu đo được.',
  identify: 'Nhận diện linh thể',
  identifyHint:
    'Bật dò, quét đủ thời gian, đọc ba dấu hiệu rồi chọn loài phù hợp. Mẫu ở buồng này là Ma Chuông; trong nhiệm vụ hãy đối chiếu hồ sơ.',
  capture: 'Thu phục linh thể',
  captureHint:
    'Neo ổn định, chỉnh tần số và pha theo số đích. Giữ khóa, nhập chuỗi hình, nhấn nhịp cách nhau theo chỉ dẫn, xác nhận đồng bộ và đóng hộp.',
  anomaly: 'Quản lý dị biến',
  anomalyHint:
    'Theo đường nối đến Phòng lưu trữ, thu hồi mẫu để thấy dị biến tăng. Sau đó kích hoạt neo tại phòng này để giảm áp lực.',
  extract: 'Extraction — rút lui',
  extractHint:
    'Chuẩn bị, sẵn sàng, triển khai rồi xác nhận đã tải. Đi Sân ga → Phòng lưu trữ, khảo sát, lấy mẫu, mang về Điểm neo qua Sân ga, ký gửi và khởi hành. Mẫu thu phục ở bài trước không tự chuyển sang bài này.',
  upgrade: 'Nâng cấp căn cứ',
  upgradeHint:
    'Xem chi phí và số dư, rồi mở Phòng nghỉ trong căn cứ huấn luyện. Tài nguyên căn cứ thật được giữ nguyên.',
  upgradeAction: 'Mở Phòng nghỉ',
  credits: 'Tín dụng',
  cost: 'Chi phí',
  lesson: 'Bài',
  restartLesson: 'Làm lại bài này',
  movementDone: 'Đã di chuyển',
  lookDone: 'Đã xoay camera',
  carryDone: 'Đã mang mẫu đủ xa',
  noMotion: 'Giảm chuyển động được áp dụng cho giao diện và camera.',
};
export type ExperienceKey = keyof typeof vi;
const en: Record<ExperienceKey, string> = {
  play: 'Play solo mission',
  tutorial: 'Interactive training',
  labs: 'Test facilities',
  next: 'Next lesson',
  skip: 'Skip training',
  replay: 'Replay from the start',
  complete: 'Action completed',
  waiting: 'Follow the instructions to continue',
  finished: 'Training complete',
  practice: 'Isolated practice; no resources spent or rewards granted to your real profile.',
  settings: 'Play preferences',
  fov: 'Field of view',
  relaxed: 'Prefer relaxed difficulty',
  relaxedHint:
    'New solo sessions use Relaxed Exploration: no deadline, no hazards and no rewards. The host chooses the co-op mode.',
  relaxedActive: 'Relaxed Exploration · No deadline · No hazards · No rewards or unlocks',
  remap: 'Remap keys',
  remapHint:
    'Focus a field and press a key. Tab moves focus; Escape cancels. Duplicate keys are rejected.',
  controlsScope:
    'Saved keys apply to the sandbox, 3D training, base and co-op chamber movement. Standard gamepad: left stick moves, right stick looks, A jumps, X interacts. Touch: left stick moves, drag the 3D view to look. Co-op chambers have separate controls.',
  cancel: 'Keep playing',
  leave: 'Leave the current session?',
  leaveHint:
    'Leaving or switching ends a solo session; co-op teammates continue. Mission progress that has not been extracted will be lost.',
  confirm: 'Leave session',
  groundEmpty: 'No items on the ground. Select an item in your backpack to equip or use it.',
  emptyCargo: 'No cargo here yet. Explore another area or bring artifacts back to extraction.',
  nextAction: 'Next action',
  prepare: 'Choose a role, mission and difficulty, then mark yourself ready.',
  exploring: 'Track objectives, carry cargo to the Extraction anchor and deposit it before launch.',
  extraction: 'Extraction in progress. Watch the countdown and teammate positions.',
  returnBase: 'Return to base',
  pendingSave: 'Not settled yet. Retry to record rewards; rewards cannot be granted twice.',
  disconnected:
    'Connection lost. Controls are locked while reconnecting. Keep this tab open to retain the reconnect opportunity.',
  connectionError: 'Unable to open the session. Check the server and retry, or choose solo.',
  retry: 'Retry',
  equipmentScope:
    'Independent equipment bench; this loadout does not yet transfer to node missions.',
  progressLost:
    'Training progress could not be saved. You can still practise and replay this session.',
  movement: 'Movement and camera',
  movementHint:
    'Focus the 3D view, move at least 1 m and turn the camera. Use your mapped keys or touch stick; drag the view to look.',
  carry: 'Pick up and carry artifacts',
  carryHint:
    'Approach the Silent Bell sample ahead, look at it and interact. Carry it at least 1 m; you can drop or place it again.',
  equipment: 'Use equipment',
  equipmentHint:
    'Equip the Anomaly scanner in its Hand slot, then use it. Observe its battery and detected signal.',
  identify: 'Identify a spirit',
  identifyHint:
    'Activate detection, scan for the required time, read three signs and select the matching species. This practice specimen is Bell Wraith; compare dossiers in missions.',
  capture: 'Capture a spirit',
  captureHint:
    'Stabilize, then match target frequency and phase. Hold locks, enter the symbol sequence, tap spaced beats, confirm synchronization and seal the box.',
  anomaly: 'Manage anomalies',
  anomalyHint:
    'Follow the links to the Archive and collect its sample to see anomaly rise. Then activate the anchor in that room to reduce pressure.',
  extract: 'Extraction',
  extractHint:
    'Prepare, ready, deploy and acknowledge loading. Travel Platform → Archive, survey, collect a sample, return via Platform to Extraction anchor, deposit and launch. The previous capture lesson does not transfer its specimen here.',
  upgrade: 'Upgrade the base',
  upgradeHint:
    'Review the cost and balance, then open the Rest room in the practice base. Your real base resources remain untouched.',
  upgradeAction: 'Open Rest room',
  credits: 'Credits',
  cost: 'Cost',
  lesson: 'Lesson',
  restartLesson: 'Restart this lesson',
  movementDone: 'Movement completed',
  lookDone: 'Camera turned',
  carryDone: 'Sample carried far enough',
  noMotion: 'Reduced motion applies to the interface and camera.',
};
export const experienceTranslate = (locale: Locale, key: ExperienceKey): string =>
  (locale === 'vi' ? vi : en)[key];
