# Sprint 2 — Bàn giao MVP web solo

Ngày **24/12/2026**. Trạng thái: **Engineering MVP solo hoàn thành; đã đóng gói và kiểm tra**.
Phạm vi [kế hoạch](../../sprints/SPRINT_02.md): Chromium desktop, một kho,
một ma, ba loại cổ vật, hai kit; 240 giây/quota 70 giữ nguyên.

## Thay đổi và cách chơi

- Thêm build `lite` vào `dist/lite/`, dùng cùng bootstrap/core/session/game.
  Entry solo không mount App/bàn trực/lab, health check hoặc controller tiến trình.
  Các hash cũ mở cùng solo; kết quả/replay/chuẩn bị không đi ra hệ thống khác.
- Thiết lập ở chuẩn bị và pause dùng chung controls/preferences VI/EN hiện có.
  Giữ audio opt-in/mute, captions, sensitivity và reduced motion; không thêm
  asset, dependency, luật hoặc balance mới. Manifest ghi đường dẫn UI đã tách.
- Đổi phím dùng chung `KeyBindings` với full settings; Lite chỉ hiện các thao
  tác thực sự dùng. Bootstrap đợi app sẵn sàng rồi mới hiện cả audio dock.
- Full/dev vẫn chạy bằng lệnh cũ, output riêng `apps/client/dist/`.

```sh
pnpm build:lite
pnpm preview:lite --port 4283 --strictPort
```

Mở <http://127.0.0.1:4283>; không cần Colyseus/PostgreSQL/Redis. Có thể phục vụ
`dist/lite/` bằng static HTTP khác hoặc upload nội dung thư mục lên root domain.
Không mở bằng `file://`; chưa cấu hình phát hành ở subpath, PWA hoặc offline.

Gói bàn giao: `dist/da-hanh-mvp-web.zip` (**3.484.555 byte**, khoảng 3,5 MB),
gồm 23 file và `PLAY.txt` hướng dẫn chạy không cần repository. Đây là kích
thước ZIP, không phải số byte tải tới playable. Đã kiểm integrity và byte
parity với thư mục build; checksum/metadata ở `validation.json`.

## Kết quả kiểm tra

- Baseline build pass; E2E Lite trên full/dev **19/19 pass** trước patch.
- Ba ca smoke MVP mới **3/3 pass**: entry không request backend, settings
  lưu qua reload/pause và ba lượt liên tiếp reset movement/HP/bag/result/mute.
- `pnpm check` trên mã cuối pass: **630 Vitest pass, 11 PostgreSQL skip**, cùng
  Node tests, format/lint/boundaries, assets/content, typecheck và full build.
- Navigation/audio regression **2/2 pass** sau khi chuyển Suspense ra ngoài
  toàn bộ app/audio dock, giữ mount và event ownership nhất quán.
- [Smoke ZIP](package-smoke.json) pass trên Chromium **159.0.8154.6 headless**:
  giải nén ra ngoài repository, phục vụ bằng Python static HTTP, movement bằng
  bàn phím, kết quả Abandoned và cleanup canvas đúng; không request backend/lỗi.
- Production Lite **21/21 E2E pass**, chỉ khởi động static server, không backend.
  Bao gồm Success 80/70 qua pickup/extraction thật, rút sớm có đồ, remap, pause,
  blur/tab, touch giả lập, load/WebGL recovery và ba lượt liên tiếp reset state.
- Full/dev **25/25 E2E pass**: Lite/seed tests, station navigation, shared audio
  và visual-quality/sprite fallback. Bộ kiểm core/session phủ Dead/Timeout,
  AI/counterplay và deadline/death trước extraction commit. Không ép outcome
  trong các ca browser thu hồi/rút lui.

Log cuối: [check](logs/check.txt), [build Lite](logs/build-lite.txt),
[E2E Lite](logs/lite-e2e.txt), [E2E full/dev](logs/full-e2e.txt).
[Validation/checksum](validation.json) ghi commit nền, working tree và source hashes.

Sandbox ban đầu chặn bind localhost (`listen EPERM`); chạy lại với quyền local
network. Cổng 4183 có tiến trình cũ nên đổi sang 4283, không dừng tiến trình đó.
Các lỗi môi trường này không tính là test source pass.

Lượt E2E đầu bị lỗi hạ tầng `browserContext.close: ENOENT` do full suite xóa
thư mục cha chứa trace của Lite khi chạy đồng thời. Đã tách output full/Lite
và chạy lại tuần tự. Test đổi phím được chuyển từ station sang settings chuẩn
bị để kiểm cùng hành vi thật trên cả hai build, không bỏ assertion.
Ca pause/replay kiểm việc quay lại chuẩn bị trên cả hai profile; nhánh Lite
assert không có nút station, nhánh full giữ kiểm tra điều hướng/cleanup station.
Lượt trước khi adapter này được sửa giữ ở `logs/lite-e2e-before-profile-assertions.txt`;
các lượt bị ngắt/fail không được tính pass.

Ảnh production: [chuẩn bị](images/preparation.png),
[chạy từ ZIP độc lập](images/standalone-game.png),
[thu hồi đủ quota](images/quota-recovered.png).

## Giới hạn

Chưa có playtest người mới, QA điện thoại thật, public hosting/CDN hoặc co-op
cùng map. Không suy automation thành chứng nhận độ vui/balance. Chunk Rapier/3D
còn cảnh báo kích thước; tối ưu sâu, heap investigation và benchmark dài hoãn
theo phạm vi MVP, trừ lỗi thực tế cản trở chơi. Không kết luận không có memory leak.
