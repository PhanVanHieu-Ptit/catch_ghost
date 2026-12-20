# Kiểm chứng cải tổ kiến trúc — 19/12/2026

Phạm vi theo [kiến trúc hiện tại](../../ARCHITECTURE.md),
[audit](../../audit/current-state.md) và [reuse matrix](../../audit/reuse-matrix.md).
Working tree sạch trước nhiệm vụ. Giữ framework/engine/dependencies, gameplay
baseline và seed `lite-1`; không đổi save key hoặc network protocol.
Môi trường chạy: Node **22.22.3**, pnpm **10.33.0**, Playwright **1.65.1**.

## Kết quả cuối

| Lệnh/gate                                                               | Kết quả                                                                                                                        |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm check`                                                            | Exit 0: format, lint/boundaries/cycles, visual assets, toàn bộ content/config drift gates, typecheck, test và production build |
| Vitest trong `pnpm check`                                               | **81 file pass, 1 file skip; 592 test pass, 11 skip**, không fail                                                              |
| Node tests trong `pnpm test`                                            | **7 pass**: dependency graph 3, content assets 2, visual assets 2                                                              |
| `pnpm exec playwright test --workers=2 --max-failures=1` sau build trên | **92 pass, 3 skip**, không fail, không retry; toàn bộ 95 ca Chromium được xét; thời gian 3,9 phút                              |
| `git diff --check`                                                      | Pass                                                                                                                           |

Test HTTP/WebSocket và Playwright chạy với quyền mở localhost sau khi sandbox
mặc định trả `listen EPERM`. Không thay mock vào test socket để né giới hạn.
Không chạy DB fixture: 11 Vitest skip là PostgreSQL integration; hai E2E skip
cần `ECONOMY_E2E_DATABASE_URL`. E2E skip còn lại do native Pointer Lock bị
Chromium headless từ chối bằng `WrongDocumentError`, theo gate có sẵn.

## Hành vi được kiểm chứng bổ sung

- Clock không cập nhật/resume sau dispose; resource scope cleanup ngược dependency
  order, chịu lỗi cleanup, partial init và acquire muộn; event theo phiên có thứ
  tự, unsubscribe và destroy idempotent.
- Lite không mất notice cùng tick, chỉ phát một terminal receipt; snapshot cũ
  còn `notice/eventId`. Audio presenter ngừng consume khi dispose.
- Hủy preload muộn, init thất bại, replay và stale attach/frame/UI command không
  tạo phiên sống lại hoặc publish sau destroy; audio owner trước vẫn hợp lệ.
- Config cũ thiếu `runtime/world` nhận đúng defaults; tuning sai bị từ chối;
  catch-up/door lift/switch offsets có hiệu lực trên Rapier. Seeded fixture data
  không bị builder sửa; collider, marker và loot dùng transforms chung.
- Audit F-01: menu opt-in → Lite mute → key/click/pause/resume/replay vẫn mute;
  explicit mute khi scene đang suspend cũng hủy resume đã chờ.
- Audit F-02: economy theo hash rỗng, back/forward, reload và exit. Các test
  deep-link map, mission, lab, shell/settings/inventory cũ tiếp tục pass.
- Lite north-map Success, rút sớm, replay, abandon, WebGL recovery, cancel khi
  scene chunk đang tải và touch controls đều pass; regression sandbox, base,
  tutorial, story và co-op chamber được chạy trong cùng suite.

## Các lỗi phát hiện trong kiểm chứng và đã xử lý

Lượt E2E đầu có **90 pass, 2 fail, 3 skip**. Entry map mới dùng `#map` khiến
viewer đọc seed rỗng; đổi entry mặc định thành `#map-viewer`, giữ nguyên link
có seed `#map=...`. Test căn cứ di chuyển bằng thời lượng giữ phím cố định lệch
khỏi ray hướng vào workshop; thay bằng chờ tọa độ thật qua `base-position`, vẫn
đi bằng keyboard/motor/collider thật và giữ đủ assertion research/craft/save.
Hai ca cùng toàn bộ suite đã pass ở lượt cuối nêu trên.

Di chuyển AudioManager yêu cầu đồng bộ manifest public; đã chạy generator
`pnpm assets:visual:build`. Manifest chỉ bổ sung đường dẫn implementation mới,
không thay asset/model/decoder hoặc giấy phép. Schema/mirror Lite đã sync và
được toàn bộ drift gates kiểm tra lại.

## Giới hạn

Production build còn cảnh báo chunk lớn trên 500 kB, gồm Rapier và shared
renderer như audit; không thay limit để che warning. Không có bằng chứng mới
về whole-run performance, thiết bị thật hoặc balance playtest. Readonly contracts
là ranh giới TypeScript, không deep-freeze world theo frame. Các module ngoài
Lite giữ API/lifecycle riêng, không được coi là đã tích hợp vào Lite hoặc đã
nghiệm thu full-map multiplayer/durable nightshift settlement.
