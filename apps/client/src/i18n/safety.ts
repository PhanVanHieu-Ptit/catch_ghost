import type { Locale } from '@da-hanh/shared';
const vi = {
  clearBlocks: 'Xóa danh sách chặn của phiên guest',
  title: 'An toàn & quyền riêng tư',
  communication: 'Nhận và gửi tín hiệu định sẵn',
  discoverable: 'Hiện biệt danh của tôi trên danh sách phòng công khai',
  privacy:
    'Giao tiếp mặc định tắt. Chỉ có ping, biểu cảm và câu định sẵn; không voice, tin nhắn tự do hoặc tin nhắn riêng. Không cần ngày sinh hay email. Biệt danh vẫn hiển thị với đồng đội trong phòng.',
  retention:
    'Mute/block theo phiên guest, hết hạn cùng phiên. Báo cáo chỉ lưu trong bộ nhớ máy chủ tối đa 7 ngày, mất khi khởi động lại và chỉ trưởng phòng hiện tại xem được. Chưa có đội xử lý báo cáo.',
  blockHint:
    'Block ẩn giao tiếp hai chiều và ngăn vào cùng phòng trong phiên này. Thành viên đang ở cùng phòng vẫn tiếp tục nhiệm vụ; bạn có thể rời phòng.',
  mute: 'Tắt tín hiệu',
  block: 'Chặn',
  report: 'Báo cáo',
  kick: 'Loại khỏi phòng',
  kickHint:
    'Trưởng phòng chỉ loại thành viên khi đang chờ hoặc chuẩn bị; phiên guest đó không vào lại phòng này.',
  harassment: 'Quấy rối',
  cheating: 'Gian lận',
  griefing: 'Cản trở đồng đội',
  inappropriateName: 'Biệt danh không phù hợp',
  reason: 'Lý do báo cáo',
  reports: 'Báo cáo trong phòng',
  saved: 'Máy chủ đã áp dụng yêu cầu.',
  error: 'Máy chủ từ chối yêu cầu. Kiểm tra quyền, giai đoạn phòng hoặc thử lại sau.',
  deleteAccount: 'Xóa tài khoản guest online',
  deleteHint:
    'Xóa vĩnh viễn khóa đăng nhập, ví, bản lưu, dự phòng và nhật ký trên máy chủ. Hãy rời nhiệm vụ và đợi kết toán. Bản lưu solo trên thiết bị vẫn được giữ. Nhập DELETE để xác nhận.',
  confirmation: 'Nhập DELETE',
  deleted: 'Đã xóa tài khoản guest và khóa lưu trên trình duyệt.',
  accountRetention:
    'Máy chủ xóa guest account sau 180 ngày không hoạt động; bản lỗi được cách ly tối đa 7 ngày. Nhiệm vụ chưa kết toán cần xử lý trước khi xóa.',
};
const en: Record<keyof typeof vi, string> = {
  clearBlocks: 'Clear this guest session’s block list',
  title: 'Safety & privacy',
  communication: 'Receive and send preset signals',
  discoverable: 'Show my nickname in the public room list',
  privacy:
    'Communication starts off. Only pings, emotes and preset phrases are available; no voice, free text or direct messages. No date of birth or email is needed. Teammates can still see your nickname in the room.',
  retention:
    'Mute/block lasts for your guest session. Reports stay in server memory for up to 7 days, are lost on restart, and are visible only to the current room host. There is no report handling team yet.',
  blockHint:
    'Block hides communication in both directions and prevents sharing future rooms during this session. Existing teammates can continue the mission; you can leave the room.',
  mute: 'Mute signals',
  block: 'Block',
  report: 'Report',
  kick: 'Remove from room',
  kickHint:
    'Hosts can remove members only while waiting or preparing; that guest session cannot rejoin this room.',
  harassment: 'Harassment',
  cheating: 'Cheating',
  griefing: 'Griefing',
  inappropriateName: 'Inappropriate nickname',
  reason: 'Report reason',
  reports: 'Room reports',
  saved: 'The server applied your request.',
  error: 'The server declined the request. Check permissions, room phase or try again later.',
  deleteAccount: 'Delete online guest account',
  deleteHint:
    'Permanently deletes the login capability, wallet, save, backup and server journals. Leave missions and wait for settlement first. Local solo saves remain on this device. Type DELETE to confirm.',
  confirmation: 'Type DELETE',
  deleted: 'Guest account and browser credential deleted.',
  accountRetention:
    'The server removes guest accounts after 180 inactive days; corrupt-save quarantine lasts up to 7 days. Pending settlement must be resolved before deletion.',
};
export type SafetyCopyKey = keyof typeof vi;
export const safetyTranslate = (locale: Locale, key: SafetyCopyKey) =>
  (locale === 'vi' ? vi : en)[key];
