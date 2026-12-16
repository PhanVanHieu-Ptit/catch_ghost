# Security & fairness remediation report — 16/12/2026

Audit triển khai trên working tree hiện tại; Git sạch trước khi bắt đầu. Chỉ dùng
loopback, in-process simulation và PostgreSQL 18.3 fixture mới trong `/tmp` với
schema test riêng. Không kiểm thử môi trường production hoặc dịch vụ bên ngoài.
Truy vấn npm advisory database và tài liệu OWASP chỉ phục vụ đối chiếu dependency/controls.

**Kết quả:** siết các boundary đang có, bổ sung safety/privacy/deletion và regression
tests. Chưa đủ điều kiện tuyên bố public production/P1 an toàn hoặc đã có persistent
co-op đầy đủ. Xem [threat model](SECURITY_THREAT_MODEL.md),
[checklist](SECURITY_CHECKLIST.md) và [privacy policy](SECURITY_PRIVACY.md).

## Hiện trạng được xác minh

- `nightshift`: guest HMAC, Colyseus authoritative 1–4, chamber movement + node-board,
  server capture/extraction/rewards trong bộ nhớ. Chưa gắn economy account/Redis.
- Inventory/Capture/Diagnostics là benches; standalone `mission` có PostgreSQL adapter
  tùy chọn. Trước audit các gameplay benches được đăng ký cả ngoài development và
  chưa có đầy đủ room privacy/moderation. Nay chỉ đăng ký khi bật development rooms.
- Economy online có guest bearer capability, hash trong PostgreSQL; solo IndexedDB
  có migration/backup/recovery, không dùng làm nguồn save online. Chưa email/password.
- Server và UI đều có schema/revision/idempotency trước audit; không diễn giải các
  kiểm soát đã có thành chức năng mới. Hardening giữ nguyên balance/công thức reward.

## Phát hiện và remediation

Mức độ đánh giá theo ảnh hưởng trong kiến trúc hiện có; không là điểm CVSS độc lập.

| Hạng mục                    | Phát hiện / mức độ trước sửa                                                                                    | Thay đổi / kết quả                                                                                                                                                               |
| --------------------------- | --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Authentication              | Guest signed token đã có; benches không auth đầy đủ — High nếu expose                                           | Giữ token HMAC/timing-safe; labs/standalone mission development-only; economy capability kiểm bằng hash                                                                          |
| Authorization               | Actor binding/host checks đã có; thiếu moderation boundary                                                      | Host-only lobby kick, ban identity trong phòng; không kick giữa trận; custody guard trước domain apply                                                                           |
| Session management          | Live socket/reconnect có thể sống sau HMAC TTL — High                                                           | Revalidate join, reconnect, từng message và publish; expiry detach/release/close; test live expiry                                                                               |
| Room permissions            | Private/code đã có; creator first-seat race và block chưa được thực thi — Medium                                | First join phải là creator, mutual block kiểm ở auth và sau reservation; directory cap 1.000; public nickname opt-in                                                             |
| WebSocket validation        | Strict schemas/sequences đã có; thêm social messages cần boundary                                               | Strict safety protocol, actor không do payload chọn; 4.096-byte transport; protocol v4 buộc client cũ cập nhật                                                                   |
| Rate limiting               | Room message caps đã có; thiếu HTTP/upgrade/account-mint quotas — High                                          | Raw HTTP trước body pre-reader, peer token buckets, upgrade quotas, bounded keys/cleanup; không tin forwarded IP                                                                 |
| Input/movement              | Transport validation đã có, adapter nội bộ còn tin typed input                                                  | Validate lại movement/door/match adapter; one input/tick, diagonal/collision/age/epoch/queue checks giữ nguyên                                                                   |
| Inventory integrity         | Core inventory transaction/custody đã có                                                                        | Explicit owner/partner checks cho drop/deposit/offer; race/forged state tests; không cho upload inventory online                                                                 |
| Capture requests            | Server reservation/range/LOS/resource/attempt đã có                                                             | Giữ authoritative capture, kit gating; forged seal/claim test; lab state do client chọn không được dùng để cấp progression                                                       |
| Extraction/rules            | Server zone/channel/consent đã có                                                                               | Không nhận client manifest/outcome; không kick active roster; regression chống sabotage/custody/replay và launch ngoài zone                                                      |
| Reward integrity            | Job conflict dùng `ON CONFLICT DO NOTHING` che manifest/recipient mismatch; settlement chưa kiểm binding — High | Immutable JSONB equality check; roster distinct 1–4; registered active mission hoặc paid receipt; mismatch reject trước journal; retry một lần                                   |
| Save integrity              | Strict migration/unknown-version/corruption recovery đã có                                                      | Giữ schema + latest committed journal; test future version và tab races; không đưa checksum client thành online authority                                                        |
| Database transactions       | Row locks/unique receipts/roster rollback đã có                                                                 | Advisory lock serialize settle/delete; pending job chặn account mới và deletion; SQL delete/retention atomic; integration tests thực                                             |
| Environment secrets/logging | Raw bootstrap error message có nguy cơ chứa DSN — Medium; VITE prefix chưa allowlist                            | Bootstrap chỉ log loại lỗi; thêm redact DB/message/payload/PII fields; chỉ hai public VITE keys; canary build reject không echo value                                            |
| Dependencies                | 16 advisory: 1 critical, 3 high, 9 moderate, 3 low                                                              | Vite 7.3.1→7.3.7, Vitest 4.0.18→4.1.12, esbuild 0.28.1 và minimatch 11.0.10 overrides; audit sau sửa: 0                                                                          |
| Communication/privacy       | Client-only mute; chưa block/report/retention/delete                                                            | Server-side filtering và preset-only/default off; mutual block; report enum/dedup/quota/TTL; host view/kick; confirmed deletion UI                                               |
| Age-appropriate settings    | Chưa có age verification hoặc parental accounts                                                                 | Chế độ bảo thủ áp dụng mọi guest: off mặc định, chỉ preset opt-in, không voice/free text/DM; không thu DOB/email                                                                 |
| Asset/dependency licenses   | Manifest/provenance và Basis Apache-2.0 đã có; pnpm license command lỗi store index                             | Installed-tree inventory + LICENSE fallback; 378 installed packages có license evidence, 55 optional khác platform chưa verify; asset/decoder checks pass; UI mới ghi provenance |

## Boundary và tuning

- HTTP tổng burst 120/refill 2 mỗi giây; POST burst 60/refill 1; upgrade burst 30/
  refill 0,5. Key là socket peer, không phải `X-Forwarded-For`; mỗi map tối đa 10.000.
  Key idle 60 giây được cleanup mỗi 60 giây. Không là distributed/NAT-aware limiter.
- Header 8 KiB, request/header timeout 10 giây, HTTP body/WS payload 4 KiB. Chunked
  body cũng bị giới hạn; byte counter chạy trước Colyseus pre-reader.
- Production env yêu cầu `DATABASE_URL` và exact HTTPS `ALLOWED_ORIGINS`. Đây là
  config guard, không tự cài TLS. Native/no-Origin clients vẫn cần capability.
- Safety baseline ở [runtime JSON](../packages/content/src/multiplayer.default.json),
  mirror/schema trong [design config](design/config/multiplayer.default.json):
  communication off, nickname private, report TTL 7 ngày, 3 report/phút/guest,
  10.000 report/session profiles, 100 mute/block mỗi loại, safety burst 10/refill 2.
- Economy retention: inactive 180 ngày, quarantine 7 ngày; startup/hourly purge batch
  100; active lease/pending job chặn xóa. Chi tiết và giới hạn trong privacy policy.

## Dependency và asset evidence

[Advisory trước sửa](security/evidence/dependencies-before.json),
[sau sửa](security/evidence/dependencies-after.json),
[license inventory](security/evidence/dependency-licenses.json),
[secret/env scan](security/evidence/secrets-and-env.json).
Inventory ghi SHA-256 lockfile, không lưu token, DSN thật hoặc absolute user paths.

`pnpm licenses list --json` không dùng được do thiếu package-index trong pnpm store;
đã bổ sung `pnpm security:licenses` đọc resolved tree/package metadata/LICENSE.
`webgl-constants@1.1.1` thiếu field `license` nhưng có MIT LICENSE đầy đủ; ghi nguồn
LICENSE thay vì đoán quyền. Không thấy copyleft trong metadata đã inspect. Đây là
kiểm tra provenance/metadata và hiện diện file, chưa là legal/distribution clearance
cho mọi platform; review notices khi ship bundle vẫn là release gate.

Advisory gốc về Vitest chỉ áp dụng các điều kiện UI/API server được nêu trong
[thông báo của maintainer](https://github.com/vitest-dev/vitest/security/advisories/GHSA-5xrq-8626-4rwp);
không khẳng định đã khai thác game qua lỗi này. Bản vá dependency được kiểm lại bằng
test/build và npm audit, không chạy exploit vào máy người dùng.

## Kiểm chứng

Lệnh và kết quả được lưu ở [validation evidence](security/evidence/validation.json).
Các suite chính:

- Auth/tamper/expiry/reconnect/private/capacity/host: `SessionManager.test.ts`,
  `MultiplayerRoom.test.ts`, `security/SessionExpiry.test.ts`.
- HTTP/upgrade Origin, chunked size, flood/forwarded spoof: `security/HttpBoundary.test.ts`.
- Rate/mute/block/report visibility/dedup/TTL: `security/SafetyService.test.ts`,
  room socket tests và `security-safety.spec.ts`.
- Fake movement/NaN/epoch/sequence budget, ownership, seal/extraction/reward claims:
  `CooperativeInteractions.test.ts`, network harness, existing inventory/capture/mission suites.
- Postgres purchase race/rollback/roster atomicity/job recovery/collision/retention/delete:
  `PostgresEconomy.test.ts`, dùng schema tự tạo trên fixture local.
- Browser private/public lobby, reconnect, server mute, mobile viewport emulation,
  online wallet, confirmed account deletion và save regression: 12 Chromium tests.

Sandbox ban đầu chặn listen/shared-memory; các lần chạy có quyền chỉ dùng loopback
và fixture mới. DB suite chạy thật sau đó; không coi những lần skip/EPERM là pass.
Các test browser cũ đã cập nhật theo default communication/nickname privacy mới và
chờ ACK server thay vì giả định checkbox remote đổi đồng bộ. Không kiểm tra thiết
bị mobile thật. Build còn warning chunk >500 KiB có sẵn; không là lỗi security.

## Rủi ro còn mở / thứ tự xử lý

| Ưu tiên                   | Việc còn thiếu                                                                                                                 | Chủ sở hữu đề xuất / gate                                            |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------- |
| P0 trước public           | TLS/WSS, CSP/static headers, exact proxy routing, no credential query/access logs, connection caps và distributed quota        | Platform/security; chứng minh bằng config/deploy được cấp quyền      |
| P0 trước public           | Durable moderation/report review, xử lý host bị report, appeals; guest mới né ban/block; token rotation/revocation             | Backend + safety; không thu PII/fingerprint để thay danh tính hợp lệ |
| P0 trước persistent co-op | Gắn `nightshift` với account và journal durable, unified identity/privacy/delete; authoritative full-map integration           | Gameplay/backend; hiện không có claim durable co-op                  |
| P0 trước production DB    | Least-privilege/TLS/secrets manager, backup/restore/deletion propagation và xử lý pending jobs/lease failure                   | Platform/backend; fixture test không chứng minh vận hành production  |
| P1                        | Quotas phù hợp NAT, nhiều process/Redis, soak/DoS có scope, anti-grief latency/AFK playtest                                    | Network/QA; không extrapolate test loopback                          |
| P1 trước distribution     | Third-party notices cho bundled dependencies và license scan trên mọi target platform; secret history/production bundle review | Release owner; metadata audit không tự cấp giấy phép                 |

Không thêm dịch vụ, database giả, analytics, free-text collection hoặc kết nối
moderation bên ngoài. Các remediation còn mở được giữ trong checklist thay vì
đánh dấu milestone game hoàn tất.
