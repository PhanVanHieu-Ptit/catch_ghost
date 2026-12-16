# Security checklist — 16/12/2026

Phạm vi và evidence: [remediation report](SECURITY_REMEDIATION_REPORT.md).
Chỉ đánh dấu kiểm soát có trong code/kiểm thử local. Các mục mở là release gates.

## Authentication, session và rooms

- [x] Server ký guest identity; từ chối tamper/foreign key/expiry/version mismatch.
- [x] Identity gắn connection; kiểm tra expiry trên live messages và reconnect.
- [x] Session không giữ hai ghế; creator được first join; capacity tối đa bốn.
- [x] Private roomId vẫn cần invite code; private/code không có trong public list.
- [x] Configure/start/kick theo host; kick/ban chỉ lobby/preparation, không giữa trận.
- [x] Labs và standalone `mission` không được đăng ký ngoài development/test.
- [ ] Persistent identity, token rotation/revocation, shared sessions/presence và
      ban/block durable trước public production; chưa Redis hoặc account login.

## Message/input và fairness

- [x] Strict schema, finite bounds, sequence/revision/epoch/tick age; không client actor selection.
- [x] Origin allowlist HTTP/upgrade; production config yêu cầu exact HTTPS origins.
- [x] HTTP trước pre-reader và WS có payload cap 4096 bytes; headers/timeouts bounded.
- [x] Per-peer HTTP/write/upgrade quotas, per-client room message rate, bounded input queues.
- [x] Movement intent một input/tick; normalize diagonal, collision, state/travel validation.
- [x] Ownership/custody/consent/proximity, capture attempt/equipment/capsule checks.
- [x] Extraction zone/channel/confirmation; server manifest; không nhận client rewards/save.
- [x] Shared cargo không bị withdraw phá extraction; bounded launch cancel và door lease.
- [ ] TLS/WSS, proxy IP trust, quotas per identity/distributed, concurrent socket caps,
      DoS/load/WAN tests và fairness playtest trước public exposure.

## Persistence, deletion và privacy

- [x] Wallet math/catalog ở server; strict save/migration, unknown version được giữ nguyên.
- [x] SQL parameters, row locks, unique receipts, whole-roster transaction/rollback.
- [x] Registered account roster; manifest collision và recipient substitution bị từ chối.
- [x] Pending journal/restart retry; settlement/deletion serialized, không xóa active/pending.
- [x] Explicit confirmed deletion và server revocation; solo/online storage tách biệt.
- [x] Retention worker cho inactive account/quarantine; reports có TTL/bounded storage.
- [x] Default communication off, preset-only; mute/block lọc server trước replication.
- [x] Report enum/dedup/quota/host access, không free text/DOB/email/fingerprint.
- [x] Public nickname opt-in; UI VI/EN giải thích phạm vi và thời hạn.
- [ ] Durable report review/appeals và xử lý report host; retention/export/delete cho
      hệ thống account/safety hợp nhất nếu sau này triển khai.
- [ ] Production backup encryption/restore/deletion propagation, least-privilege DB
      role, DB TLS, schema migration permissions và operator runbook thực tế.

## Secrets, dependency và assets

- [x] Chỉ hai public VITE variables được phép build; biến VITE ngoài allowlist làm build fail.
- [x] Không ghi raw bootstrap error message; logger redact credential/DB/payload/message fields.
- [x] Tracked config chỉ có development credentials; `.env` bị ignore; không phát hiện private key trong source audit.
- [x] Vite/Vitest được vá; esbuild/minimatch overrides; audit và license inventory có CI commands.
- [x] Asset provenance manifest, local decoder LICENSE/NOTICE và byte checks; bổ sung UI original.
- [ ] Kiểm tra secret store, Git history và production bundles/config thực tế trước deploy.
- [ ] Rerun advisory/license scan trên target platform; review distribution notices
      của toàn bộ dependency được bundle trước phát hành. Audit metadata không là legal clearance.

## Kiểm thử được cấp quyền

- [x] Chỉ loopback, seeded in-process tests và PostgreSQL fixture mới trong `/tmp`.
- [x] DB integration dùng schema riêng, không truncate database người dùng.
- [x] Evidence ghi đúng skip/failure môi trường; không diễn giải thiết kế thành capability đã có.
- [ ] Public production pentest chỉ thực hiện khi có scope/authorization riêng.
