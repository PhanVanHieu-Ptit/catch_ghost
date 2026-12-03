# MVP scope, priority matrix và development roadmap

**Trạng thái:** kế hoạch thiết kế v0.1, chưa triển khai. Không ước lượng ngày
phát hành khi chưa có benchmark, nhân lực, lịch asset và playtest.
Phụ thuộc: [GDD](../game-design-document.md), [acceptance](acceptance-matrix.md).

**Điều chỉnh 03/12/2026:** Ga tàu số 0 thay Bến Sương làm kit đầu tiên theo
yêu cầu mới. Generator/validator/viewer đã có ở mức [blockout](../MAP_SYSTEM.md);
contract/story cũ mang tên Bến Sương vẫn là đề xuất cần author lại khi làm
mission, chưa tồn tại runtime và không thuộc nghiệm thu map kỹ thuật.

## Định nghĩa sản phẩm theo gate

- **P0 / Solo vertical slice:** kiểm chứng vòng chơi và tính khả thi kỹ thuật.
  Đây là prototype, không được giới thiệu là MVP co-op hoặc game hoàn chỉnh.
- **P1 / Co-op MVP:** đủ core fantasy 1–4 người, server authoritative, progression,
  căn cứ/care tối thiểu, localization/accessibility và vận hành thực tế.
- **P2 / Expansion:** thêm chiều sâu/nội dung sau khi P0/P1 có bằng chứng hoạt động.

Mọi hàng P1 là blocker của co-op MVP, dù P0 cần được hoàn thành trước. P2
không làm điều kiện ngầm để primary của P0/P1 chơi được.

## Feature priority matrix

| Hệ thống | P0 — Solo slice | P1 — Co-op MVP | P2 — Expansion |
| --- | --- | --- | --- |
| Core loop | Preparation đến debrief, Success/Withdrawn/Lost, retry | Shared loop, personal result, persistent settlement | Contract modifiers nâng cao. |
| World/story | Vân Triều, Trạm 13, Ga tàu số 0, một hồ sơ mở/kết | Chương đầu nối Kênh Vắng, NPC thoại theo flags | Nhánh truyện và nhiều chương. |
| Nghề/skill | Điều tra viên, baseline action set | Bốn nghề, passive/active có cap | Cosmetic và skill sidegrades không bắt buộc. |
| Controls | Keyboard/mouse, touch, hold-toggle/remap | Cross-device party và UI consensus | Gamepad nếu có QA riêng. |
| Physics/cargo | Solo spring carry, integrity, recovery | Pair carry và custody races | Vật đa pha có spec riêng. |
| Spirits | Hai loài lựa chọn, một active mỗi mission | Bốn loài lựa chọn, vẫn một active | Nhiều ghost active chỉ sau tuning/spec mới. |
| Capture | Evidence/recipe/tune/neo/seal solo | Helpers, reservation authority/reconnect | Multi-stage recipes tùy chọn. |
| Anomaly | Meter, Light Drift, Echo Door | Folded Corridor safe swap | Director chains đa vùng. |
| Procedural map | Một kit modular, seed/validator/fallback | Hai location kits, topology sync | Biome/multi-floor phong phú. |
| Extraction | Escrow/countdown/manifest/deadline | Warning consent, rescue, partial roster | Nhiều exit để lựa chọn rủi ro. |
| Inventory | Free kit, slots/load, pin/supply, flare | Transfer, cells/upgrades, version conflicts | Presets/cosmetics. |
| Mission | Tutorial và recovery-and-capture contract | Contract Kênh Vắng và story chapter | Investigation/transport templates, quest branching/modifiers. |
| Progression/economy | Local versioned debrief, Harness, research căn bản | PostgreSQL, idempotent grants, không trust local | Sidegrades và content research sâu. |
| Base/care | Hub/debrief menu, chưa xây tự do | Socket modules, species links, comfort/care/session | Decor, layout tự do sau brief riêng. |
| Multiplayer | Không có, local adapter cùng domain contract | Invite-only 1–4, Colyseus/WebSocket, ping/text, reconnect | Voice tùy chọn/public matching với moderation spec riêng. |
| UX/localization | vi/en, critical captions, reduced motion/flash, touch | Online/base/care errors và transactions | Settings mở rộng qua user research. |
| Art/audio | Original blockout, readable signals, provenance | Polished kits/species, sound mix, resource QA | Cinematics/variants. |
| Infra/testing | Strict TS, lint, Vitest, Playwright, Vite build | Server/service integration, Docker/Nginx, backup/recovery | Scale-out sau load measurements. |

Investigation/transport là template extension P2, không là blocker MVP và không
hiển thị chọn mission chưa author. Những mục nội dung bắt buộc của gate ở bảng dưới.

## Content budget của gate

Đây là mục tiêu sản xuất, không phải thông số simulation.

| Nội dung | Gate solo | Gate co-op MVP |
| --- | --- | --- |
| Location kits | Ga tàu số 0, gồm fallback và modular variants | Ga tàu số 0 + kit kế tiếp cần chốt, mỗi kit có fallback/cargo routes. |
| Spirit archetypes | Bóng Khâu Giờ, Người Gấp Lối | Thêm Kẻ Hứng Mưa, Khách Trễ Đèn; cần profile/evidence/capture recipe đầy đủ. |
| Artifact archetypes | Chuông Lệch, Hộp Thư Ngược, Khung Mưa | Thêm Bản Đồ Thở, Gương Ngoài Khung, Cuộn Chỉ Ngược. |
| Professions | Điều tra viên | Bốn nghề. |
| Contracts | Guided Orientation + Bến Sương Recovery | Thêm Kênh Vắng Recovery, mở/kết chương đầu. |
| Base | Hub + một upgrade baseline | Research Desk, Habitat, Workbench; collection/care hoạt động. |

Các profile P1 mới phải đi qua content authoring/validation, không suy ra từ
working name rằng có asset, thoại hoặc hành vi runtime đã sẵn sàng.

## Milestone và dependencies

| Gate | Công việc | Điều kiện ra gate |
| --- | --- | --- |
| D0 — Design baseline | GDD, spec, config/schema, provenance, acceptance | Links/JSON/reference/cross-rule checks đạt; công bố giả thuyết chưa playtest. |
| M0 — Foundation | React/TS strict/Vite; R3F/Drei/Three/Rapier/Zustand; module seams; input/lifecycle/i18n | Cài từ checkout sạch; lint/typecheck/test/build thực; scene/physics/input hoạt động; dispose/re-enter không leak. |
| M1 — P0 vertical slice | Content P0, AI/capture/anomaly/map/extraction/rewards/local hub | Full loop và outcome matrix; touch/vi/en/reduced effects; cùng seed/cấu hình tái hiện layout; không debug shortcut. |
| M2 — P1 network core | Node/Colyseus, authority, room/roster/snapshots, pair/assist/reconnect | Nhiều context và network profiles; forged commands/races bị reject; không gọi progression bền vững khi chưa M3. |
| M3 — P1 persistent/content | PostgreSQL/Redis theo nhu cầu, journal/settlement, nghề/base/care, content MVP | Transactions/idempotency; first-discovery/story/care; hai kits/bốn spirits/sáu artifacts; save migration/recovery. |
| M4 — Release candidate | Docker/Nginx, service ops, all P0/P1 QA, credits, device matrix | Acceptance matrix và regression evidence đầy đủ; restore/rollback thực; performance measured; known issues rõ. |
| M5 — P2 expansion | Nội dung/motion/decor/voice/matchmaking được chọn riêng | Không phá invariant hoặc tăng hardware requirement mà không công bố. |

Không triển khai M2 để né P0 khó chơi. P0 local save không được xem là production
backend. M2 room memory không được xem là durable settlement. Redis chỉ thêm
khi có use case coordination/session, không làm nguồn duy nhất của wallet.

## Definition of Done cho mỗi implementation task sau này

1. Codebase/module/dependency review và implementation plan trước sửa.
2. Hoàn tất behavior/scope; không mocked CTA hoặc hidden TODO ở primary path.
3. Balance/content nằm ở data, giữ strict types và module boundaries.
4. Tests cho rules/race/failure tương ứng; QA visual/input khi liên quan.
5. Chạy lint/typecheck/test/build đã cấu hình, ghi command/result thực tế.
6. Cập nhật GDD/spec/config/version/acceptance trace và asset manifest nếu có.
7. Báo incomplete/checks không chạy/blocker; không gọi tài liệu là implementation.

## Test và performance budgets dự kiến

Release phải công bố thiết bị/browser được đo, không ghi chung “mobile supported”
chỉ từ viewport emulation. Dự kiến profile QA: desktop, tablet, phone; mouse,
touch thật và viewport portrait/landscape; server profiles theo multiplayer spec.
Mục tiêu render ban đầu: desktop 60 FPS, mobile low tier 30 FPS ở scene tải
được ghi nhận. Đây là ngân sách sản xuất, không là cam kết mọi thiết bị.

Benchmark phải ghi resolution, pixel ratio, quality tier, assets/entities,
hardware/browser và frame-time distribution; đo memory/GPU/audio objects qua
nhiều mission enter/exit. Không công bố performance đạt nếu chỉ build pass.

## Rủi ro và quyết định theo gate

| Rủi ro | Tín hiệu kiểm tra sớm | Hướng xử lý |
| --- | --- | --- |
| Web physics/carry jitter | Cargo xuyên cửa hoặc kéo camera khi frame thấp | Benchmark M0/M1, collider đơn giản, force cap và server correction. |
| Procedural seed không giải được | Loot budget/path/evidence validation fail | Bounded attempts, fixed fallback cùng profile, lưu seed/report. |
| Co-op desync/duplication | Ownership divergence, repeated settlement | Authority, versioned IDs, transaction/idempotency, multi-context race QA. |
| Scope vượt khả năng sản xuất | Chưa có assets/QA cho kit/species kế | Giữ P0 gate, ưu tiên P1 blockers; P2 không len vào primary. |
| UX mobile/audio access | Không tune/né cue được bằng touch/mute | Test M1 thật, không đợi polished art mới thay controls/caption. |
| Economy/care grind | Người mới không đủ tool, replay care tăng currency | Baseline free, capped first grants, offline decay zero. |
| Không rõ quyền asset | Thiếu license evidence/creator | Không nhập vào build; dùng original blockout có provenance. |

Không có blocker phải hỏi người dùng để hoàn thành **bộ GDD**. Các quyết định
production như nhân lực, hosting, hardware minimum và bản dịch thoại final cần
bằng chứng tại gate tương ứng; không thay thế luật gameplay còn thiếu.
