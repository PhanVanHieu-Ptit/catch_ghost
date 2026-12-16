# Security & fairness threat model — 16/12/2026

Phạm vi: source tree hiện tại, client React/Vite, Colyseus `nightshift`, workbench
development và PostgreSQL economy tùy chọn. Chỉ kiểm thử trên loopback và
PostgreSQL fixture riêng. Không quét hệ thống Internet, server công cộng hoặc
database đã có của người dùng. Không chứng nhận production/P1 hoàn tất.

## Tài sản và ranh giới tin cậy

Tài sản cần bảo vệ: guest capability, ghế phòng/reconnect, authority simulation,
custody/capsule, manifest và reward receipt, wallet/save/backup, quyền riêng tư,
quyền sử dụng dependency/asset và tài nguyên máy chủ.

```mermaid
flowchart LR
  U[Browser không tin cậy] --> H[HTTP boundary: origin / size / peer rate]
  U --> W[WebSocket boundary: origin / 4096 bytes / message rate]
  H --> S[Guest session HMAC / opaque economy capability]
  W --> R[Room: identity binding / schema / sequence / permissions]
  S --> R
  R --> G[Server fixed-step simulation / custody / capture / extraction]
  G --> J[Authority manifest / immutable settlement job]
  J --> D[PostgreSQL transaction / row locks / unique receipt]
  R --> P[Safety preferences / reports / TTL]
  D --> V[Private account response]
  P --> F[Per-recipient communication filtering]
```

- Browser, localStorage, IndexedDB, packet timestamps, vị trí và UI state có thể bị
  sửa. Không có API import save solo, client reward amount, capsule result hoặc
  target account ID vào economy online.
- Connection/session xác định actor. Host có quyền điều hành phòng, không có quyền
  quyết định simulation, reward hoặc kick giữa trận.
- Guest session `nightshift` và guest account economy là hai danh tính độc lập.
  `nightshift` chưa có durable account settlement. `mission` node-board có adapter
  PostgreSQL nhưng chỉ được đăng ký khi bật development rooms.
- DB, runtime content và build environment là trusted computing base. Người có
  quyền sửa DB, key, source hoặc tuning có thể phá integrity; không giả định client
  secrecy hoặc checksum local là anti-cheat.
- TLS/proxy/Redis/backup/service vận hành chưa được triển khai bởi audit này.

## Attacker và abuse cases

| ID  | Tấn công / ảnh hưởng                                   | Kiểm soát hiện tại                                                                                                               | Rủi ro còn lại                                                                                    |
| --- | ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| T01 | Giả identity/host, sửa guest token                     | HMAC SHA-256, timing-safe compare, TTL, identity từ auth; check khi join, reconnect, mỗi command và publish                      | Token bị lấy qua XSS vẫn là bearer; guest mới có thể né block/ban                                 |
| T02 | Đoán roomId, chiếm ghế creator, private invite bypass  | Private/code check, creator giữ first join, capacity và roster lock; session bind một ghế                                        | Invite code là capability có thể bị thành viên chia sẻ; chưa rotate code                          |
| T03 | Replay, unknown fields, NaN, payload flood             | Strict Zod, monotonic sequence/revision/epoch, tick age/queue bounds, 4096-byte cap, peer/message limits                         | Rate limit process-local; chưa distributed quota/connection cap toàn hệ thống                     |
| T04 | Teleport, tăng tốc bằng batch/delta client             | Chỉ nhận intent; một input mỗi fixed tick, normalize diagonal, chamber sweep, actor state, travel channel                        | Chưa full-map Rapier authority hoặc lag compensation WAN                                          |
| T05 | Cướp đồ, duplicate item, seal giả                      | Owner/partner/custody, proximity/LOS, consent, capsule reservation; atomic inventory draft và single seal                        | Full inventory lab chưa nối account/loadout mission                                               |
| T06 | Extraction giả / phá consent / đá người để cướp thưởng | Server zone/channel/revision, escrow freeze, bounded cancel/door lease; kick chỉ Waiting/Preparing                               | Chưa playtest công bằng với người thật ở mạng bất lợi                                             |
| T07 | Claim reward hoặc rollback save online                 | Không client reward/save endpoint; roster đăng ký, manifest collision reject, journal trước settlement, row locks/unique receipt | DB admin compromise, lỗi tuning tin cậy hoặc backup rollback vẫn cần vận hành bảo vệ              |
| T08 | Racing buy/settle/delete hoặc crash giữa roster        | SQL BEGIN/COMMIT/ROLLBACK; stable account lock order; advisory lock serialize settlement/deletion; pending job retry             | Advisory lock có thể giới hạn throughput; pending jobs cần operator khi lỗi không thể tự hồi phục |
| T09 | Quấy rối, spam, offensive nickname, report flood       | Default communication off; preset-only; server mute/block; enum report, dedup/limits/TTL; host review và lobby kick              | Chưa đội moderation, appeals, xử lý host bị report hoặc ban durable                               |
| T10 | Lộ nickname, secret, thông tin báo cáo                 | Listing ẩn nickname mặc định; báo cáo không free text/reporter name; private delivery; log redaction; public env allowlist       | Browser storage capability đọc được bởi JS cùng origin; chưa CSP deployment                       |
| T11 | Supply-chain và asset không rõ quyền                   | Locked versions, audit CI, installed license inventory, provenance manifest và decoder byte checks                               | Advisory mới có thể xuất hiện; legal review/distribution notices cần kiểm tra khi phát hành       |
| T12 | Lạm dụng endpoint lab không có room permissions        | Capture/Inventory/Diagnostics/standalone Mission chỉ đăng ký development/test                                                    | Development server phải ở loopback hoặc môi trường được cấp quyền                                 |

## Fairness invariants

1. Host không thể đặt HP/pose, cấp item, chọn giá/reward, upload save online hoặc
   loại người trong Playing/Extracting/Results để thay kết quả nhiệm vụ.
2. Packet replay, malformed command, future sequence hoặc request không sở hữu
   item không làm tăng movement budget, cargo hoặc wallet.
3. Capsule reserve/seal, escrow, extraction và reward lấy từ simulation server;
   mọi recipient thành công hoặc cả transaction rollback.
4. Mute/block chỉ lọc social signals; không ẩn cảnh báo gameplay, mất objective,
   đổi custody hay làm người bị block mất reward. Block không đuổi người giữa trận.
5. Không voice, free text, DM, DOB/email, quảng cáo hành vi hoặc age inference.
   Giao tiếp định sẵn là lựa chọn rõ ràng; UI và server cùng thực thi.

## Giới hạn và cách kiểm chứng

Kiểm thử xác nhận invariant trong buồng/node-map hiện có, không chứng minh
không có mọi lỗ hổng. Local fault/replay/race tests không thay pentest production,
thử tải nhiều process hoặc playtest fairness. Xem [checklist](SECURITY_CHECKLIST.md),
[remediation report](SECURITY_REMEDIATION_REPORT.md) và
[privacy/retention](SECURITY_PRIVACY.md).

Tham chiếu cho kiểm soát Origin, schema, size, replay và tránh ghi token/payload
vào log: [OWASP WebSocket Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/WebSocket_Security_Cheat_Sheet.html).
Origin là lớp bảo vệ browser, không thay authentication: native clients có thể
không gửi hoặc tự đặt header Origin.
