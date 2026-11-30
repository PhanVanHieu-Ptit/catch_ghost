import type { Locale } from '@da-hanh/shared';

const vi = {
  title: 'Dạ Hành – Hồ sơ dị giới',
  subtitle: 'Trạm Điều Tra Số 13',
  foundation: 'Nền tảng kỹ thuật',
  description: 'Workspace đã khởi tạo. Gameplay và cảnh 3D chưa được triển khai.',
  server: 'Máy chủ',
  idle: 'Chưa kiểm tra',
  checking: 'Đang kiểm tra…',
  online: 'Máy chủ đang hoạt động',
  offline: 'Không thể kết nối hoặc protocol không tương thích',
  check: 'Kiểm tra kết nối',
  error: 'Không thể khởi tạo ứng dụng. Kiểm tra cấu hình hoặc tải lại trang.',
  language: 'Ngôn ngữ',
};
export type MessageKey = keyof typeof vi;
const en: Record<MessageKey, string> = {
  title: 'DA HANH – NIGHTSHIFT ANOMALY',
  subtitle: 'Investigation Station 13',
  foundation: 'Technical foundation',
  description: 'Workspace initialized. Gameplay and the 3D scene are not implemented yet.',
  server: 'Server',
  idle: 'Not checked',
  checking: 'Checking…',
  online: 'Server is available',
  offline: 'Connection failed or incompatible protocol',
  check: 'Check connection',
  error: 'Unable to initialize the app. Check configuration or reload this page.',
  language: 'Language',
};
export function translate(locale: Locale, key: MessageKey): string {
  return (locale === 'vi' ? vi : en)[key];
}
