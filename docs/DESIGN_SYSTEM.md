# Dạ Hành — Design System 0.1

Ngày triển khai: **01/12/2026**. Phạm vi: presentation React và luồng UI cục bộ.
Không phải nghiệm thu gameplay, co-op, nhân vật 3D hoặc quyết toán phần thưởng.

## Hướng thiết kế

**Bàn trực Trạm 13**: một trạm điều tra siêu nhiên dùng thiết bị được sửa chữa
và sử dụng lại, nhìn về Bến Sương qua cửa kính máy quan sát. Nền xanh mực và
xanh ngọc tối; hổ phách dẫn hành động; tím biểu thị năng lượng dị giới. Viền
mảnh, số hồ sơ, chữ đơn cách và đường đo gợi công nghệ cũ; bố cục thoáng và
ghi chú nghề nghiệp giữ tông bí ẩn nhẹ. Không strobe, glitch liên tục hoặc
jumpscare. Không sử dụng bố cục, logo, hình ảnh hoặc icon từ game tham chiếu.

Cảnh SVG, glyph nhân sự, biểu trưng trạm và icon được vẽ bằng mã trong dự án.
Xem [provenance](ORIGINALITY.md) và [manifest](../assets/licenses.json).

## Tokens và cách dùng

Nguồn duy nhất cho tokens CSS và component styles:
[`packages/ui/styles.css`](../packages/ui/styles.css). App nhập một lần:

```tsx
import '@da-hanh/ui/styles.css';
import { GameButton, GamePanel } from '@da-hanh/ui';

<GamePanel title={t('kit')}>
  <GameButton variant="primary" onClick={onContinue}>
    {t('continue')}
  </GameButton>
</GamePanel>;
```

| Nhóm            | Tokens / giá trị                                                                                                                           |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Nền             | `--color-background` #080f13, `--color-surface` #101d22, raised #17292d, hover #1e3437                                                     |
| Chữ             | `--color-text` #edf0df, `--color-muted` #a2b6b2                                                                                            |
| Ngữ nghĩa       | teal #85c9b6: thông tin/ổn định; amber #edb86b: hành động/chú ý; violet #bba5ec: dị giới; danger #ffaaa1: lỗi/rời bỏ                       |
| Viền            | `--color-border` #344b4d; focus 3px amber với offset 4px                                                                                   |
| Chữ trên accent | `--color-on-accent` #17201e, dùng cho primary button                                                                                       |
| Typography      | Body: Segoe UI / Helvetica Neue / Arial; display: Arial Narrow / Helvetica Neue / Arial; mono: SFMono-Regular / Consolas / Liberation Mono |
| Cỡ chữ          | xs .75rem, sm .875rem, base 1rem, lg 1.25rem, xl 1.5rem, 2xl 2rem; hero clamp 3.5–7rem                                                     |
| Spacing         | `--space-{1,2,3,4,5,6,8,10,12,16}` = .25, .5, .75, 1, 1.25, 1.5, 2, 2.5, 3, 4rem                                                           |
| Radius          | sm 3px, md 6px, lg 12px, full 999px                                                                                                        |
| Shadows         | panel: 0 12px 40px #0003; modal: 0 24px 96px #000a; glow: 0 0 30px #85c9b618                                                               |
| Motion          | fast 120ms, normal 220ms, slow 600ms; ease-out cubic-bezier(.2,.8,.2,1)                                                                    |
| Z-index         | base 0, HUD 10, nav 20, tooltip 30, notification 40, modal 50; native modal dùng browser top layer                                         |
| Breakpoints     | compact 480px, tablet 768px, desktop 1024px, wide 1440px                                                                                   |

Breakpoints xuất qua `breakpoints` từ `@da-hanh/ui`. Media queries dùng px literal
đồng bộ với `packages/ui/src/tokens.ts` vì CSS variables không dùng được làm
điều kiện media query. Ở mobile, navigation trở thành thanh icon có accessible
name; nội dung xếp dọc và cuộn được. HUD portrait vẫn cho truy cập toàn bộ nút.

System fonts không tải mạng; dùng font có dấu tiếng Việt trên hệ điều hành.
Các chữ đơn cách nhỏ chỉ dành cho số hiệu/trang trí; mục tiêu, trạng thái và
thao tác dùng chữ đọc được. Chưa tuyên bố chứng nhận accessibility.

## Component contract

Component công khai trong `@da-hanh/ui` chỉ nhận chuỗi đã dịch, props và callback;
không biết Zustand, nội dung nhiệm vụ, server hoặc simulation. Local hooks chỉ
quản lý tương tác presentation, focus và lifecycle.

| Component         | Hành vi                                                                                    |
| ----------------- | ------------------------------------------------------------------------------------------ |
| `GameButton`      | Native button, primary/secondary/ghost/danger, disabled, focus và pointer/touch            |
| `GamePanel`       | Region có tiêu đề tùy chọn, eyebrow và nội dung; alias `StatusPanel` giữ tương thích       |
| `GameModal`       | Native modal dialog, label, vòng Tab/Shift+Tab, Escape, backdrop, restore focus và cleanup |
| `GameTooltip`     | Hover/focus/tap, Escape/blur, accessible name và mô tả, không chứa action bắt buộc         |
| `GameProgressBar` | Clamp số hợp lệ, giá trị và nhãn ARIA; không có value thì indeterminate, không bịa %       |
| `GameTabs`        | Roving tabindex, Left/Right/Home/End, `aria-selected`, `aria-controls` liên kết panelId    |
| `ItemCard`        | Native button chọn chi tiết, icon, description, meta và `aria-pressed`                     |
| `CharacterCard`   | Chọn nghề, glyph/số riêng, dấu tick và `aria-pressed`                                      |
| `EquipmentSlot`   | Chọn ô, nhãn, số thứ tự, icon và trạng thái được đọc bởi screen reader                     |
| `StatusIndicator` | Nhãn và ký hiệu cùng màu; không chỉ dùng màu phân biệt trạng thái                          |
| `Notification`    | Live status polite, nút đóng; app sở hữu thời gian hiển thị và cleanup                     |
| `LoadingScreen`   | Bận, mô tả và progress không xác định; lời giải thích tải do app truyền                    |
| `ConfirmDialog`   | Mô tả hậu quả, cancel trước confirm; Escape quay về trạng thái an toàn                     |
| `EmptyState`      | Nêu lý do trống, action tùy chọn do caller cung cấp                                        |
| `ErrorState`      | Alert có mô tả và action phục hồi thật                                                     |

`Icon` là tập icon SVG gốc dùng chung. Không thêm thư viện hoặc dependency mới.

## Màn hình và dữ liệu

| Màn hình            | Luồng đã có                                                                       | Ranh giới                                                |
| ------------------- | --------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Main Menu           | Bắt đầu chuẩn bị, mở hồ sơ, settings và sổ tay                                    | Cảnh SVG minh họa, không phải renderer 3D                |
| Character Selection | Chọn một trong bốn hồ sơ nghề, chuyển sang lobby                                  | Không kích hoạt passive/active trong simulation          |
| Lobby               | Roster một người, nhiệm vụ, kit, ready gate                                       | Không tạo phòng co-op giả; đổi nghề/nhiệm vụ xóa ready   |
| Mission Selection   | Chọn hồ sơ thu hồi/hướng dẫn; P1 có lý do chưa khả dụng                           | Đề xuất GDD, chưa có runtime mission loader              |
| Settings            | VI/EN, reduced motion, high contrast, chữ 80–150%, captions, reset và health thật | Chưa có audio engine, remap gameplay hoặc render quality |
| Loading Screen      | Preview trạng thái tải; chuyển module HUD bằng dynamic import thật                | Không fake timer/progress hoặc giả tải bản đồ            |
| In-game HUD         | Snapshot minh họa, health/pin/dị biến, objectives, kit, captions                  | Không có gameplay, physics hay vị trí giả có authority   |
| Pause Menu          | Resume, inventory/settings rồi trở lại HUD, confirm rời                           | Chưa có simulation cần pause                             |
| Inventory           | Xem năm thiết bị mẫu, chọn chi tiết, tab cổ vật rỗng                              | Không cấp vật phẩm, tiêu pin, mua bán hoặc đổi owner     |
| Mission Results     | Chuyển Success/Withdrawn/Lost, nhãn dữ liệu mẫu                                   | Không có reward hoặc tuyên bố đã lưu kết quả             |

`ui/catalog.ts` chứa **presentation metadata** và snapshot minh họa, không phải
balance. Content IDs liên hệ catalog thiết kế; không sao chép tuning vào React.
Không thay đổi gameplay contract hoặc JSON balance trong nhiệm vụ Design System.

## Input, accessibility và lifecycle

- Tab/Shift+Tab dùng native focus; ↑/↓ duyệt menu; Enter/Space kích hoạt native
  controls. Tabs dùng ←/→, Home/End. Native select/range giữ phím tương ứng.
- Tay cầm **standard mapping**: D-pad/cần trái lên xuống đổi focus, trái phải
  đổi tab/range/select; A xác nhận, B/Start quay lại. Deadzone .55, edge-triggered
  để giữ nút không lặp confirm. Adapter đọc input mỗi 80ms, không đẩy state theo frame;
  chỉ hoạt động khi trang visible và có focus, hỗ trợ hot-plug và cleanup interval.
- Giữ native controls làm nền; lớp input có action types riêng để nối runtime sau.
  Tay cầm không theo standard mapping và gameplay remap chưa triển khai.
- Modal dùng browser top layer; focus không xuyên ra world; đóng phục hồi trigger.
  Mỗi lần đổi màn hình focus main để screen reader có điểm vào nhất quán.
- Touch không cần hover/right-click. Nút/ô thiết bị có vùng chạm tối thiểu 48px;
  thao tác chạm được kiểm tra bằng Chromium touch emulation.
- `prefers-reduced-motion` luôn được tôn trọng. Tùy chọn app có thể giảm thêm;
  không ghi đè lựa chọn giảm chuyển động của OS. Không có chớp sáng.
- High contrast đổi semantic colors, tăng độ rõ viền và nền đặc cho HUD;
  có fallback `forced-colors`. Tất cả trạng thái vẫn có nhãn/ký hiệu.
- Settings dùng storage key `dh.interface.preferences.v1`, validate dữ liệu hỏng,
  clamp scale và báo lỗi storage. Chỉ lưu preferences, không lưu game progression.
- Đổi ngôn ngữ không reset hồ sơ/kit. Tất cả copy UI có key VI/EN cùng kiểu.
- Abort health request cũ và khi unmount, dọn timeout; bỏ kết quả HUD load cũ khi
  đã rời màn tải. Lỗi module có action reload vì browser có thể cache import thất bại.

## Kiểm tra và giới hạn

Các hành vi được bảo vệ trong `apps/client/src/ui/{input,store}.test.ts` và
`tests/e2e/design-system.spec.ts`. E2E gồm focus modal, locale/persistence, text
scale, giảm motion, lỗi tải module, touch, gamepad được inject, readiness, snapshot
HUD, empty state và ba outcome. Foundation E2E vẫn kiểm tra server thật và retry.
Ảnh được tạo trong `test-results/` cho menu/HUD tại 1440, 768 và 390px; đây là
output QA bị Git ignore, không phải game asset cần phân phối.

Chạy:

```sh
pnpm check
pnpm test:e2e
```

Nếu cổng mặc định đang được dùng, có thể chọn cặp cổng riêng mà không dừng dịch vụ:

```sh
VITE_SERVER_URL=http://127.0.0.1:2667 \
PLAYWRIGHT_SERVER_PORT=2667 PLAYWRIGHT_CLIENT_PORT=4273 pnpm test:e2e
```

Đây là kiểm tra Chromium/emulation; chưa kiểm tra Safari/Firefox, screen reader
thực, thiết bị cảm ứng thật hoặc tay cầm vật lý. Các gate gameplay UX-01/02/03
trong acceptance matrix vẫn chưa hoàn thành chỉ bởi UI prototype này.
