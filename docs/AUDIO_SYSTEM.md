# Audio System — runtime 14/12/2026

Web Audio API, không thêm dependency. Toàn bộ nhạc/âm thanh được tổng hợp bằng
công thức nội bộ; không tải recording, sample hoặc nhạc bên ngoài. Manifest
`dh-audio-system-001` và hồ sơ `DH-DES-AUDIO-001` ghi nguồn gốc thực tế.
Đây là âm thanh procedural dùng được trong runtime hiện có, chưa là mix thu âm
production hoặc nghiệm thu toàn bộ P0/P1.

## Ranh giới và tích hợp

- `rendering/AudioManager.ts`: mixer, synthesis/cache PCM, pool, spatial graph,
  listener, crossfade, duck và vòng đời context theo scene. Không cập nhật luật game.
- `audio/config.ts`: recipe data, defaults và budgets. `audio/GameplayAudio.ts`
  ánh xạ snapshot/event đã được authority xác thực thành presentation. Chỉ dùng
  entity có trong interest snapshot; bỏ event cũ quá 0,8 s và dedup ID bounded.
- `app/AudioRoot.tsx`: opt-in toàn ứng dụng, UI click, trạng thái autoplay, tín
  hiệu VI/EN, quản lý listener/timer; `ui/AudioMixer.tsx` dùng chung Settings.
- Sandbox/Artifact Lab: bước chân lấy `audioSurface` từ collider sàn bằng raycast;
  concrete, metal và wood đã được gán vào fixture thật. Water có recipe để dùng
  khi có mặt nước gameplay; không thêm mặt nước giả. Cửa, cổ vật và countdown
  dùng sự kiện/trạng thái thật. Không đổi collider, tốc độ hoặc simulation noise.
- Ghost Lab: listener theo người chơi, occlusion dùng query LOS của world; warning,
  chase/capture, bước chân và scan/anchor feedback theo snapshot thật.
- Capture Lab: stage/incorrect/rhythm/result feedback; revision thay đổi mà
  không đổi hành vi sẽ không phát tiếng liên tục. Mini-game có chỉ báo nhịp riêng.
- Mission Operations/Story dùng capture và extraction state thật; footstep theo
  chuyển node chỉ là phản hồi board. Chưa giả lập vật liệu/geometry của sáu map.
- Room `nightshift`: cửa, bước chân người chơi, warning linh thể theo world
  replication; capture/cargo/launch/countdown theo mission snapshot. Bỏ footstep
  khi pose epoch thay đổi. Một presenter dùng chung world và mission, tránh tạo
  hai context cạnh tranh. Spatial world hiện là buồng node, chưa full map Rapier.
- Base Hub: bước chân concrete theo motor thật, nhạc/ambience và pause lifecycle.
  Inventory phát equipment sound qua effect thật. Menu bật nhạc khi opt-in.

## Mixer và chất âm

`source → gain → lowpass → Panner → SFX bus → master → compressor → destination`.
Music/ambient bed qua mix gain riêng trước bus, để duck không sửa volume người dùng.
Buses master/music/SFX/ambient/voice; voice đã có bus nhưng chưa có thoại thu âm
hoặc voice chat nên không hiển thị slider giả. Settings lưu các volume 0–1 trong
`dh.interface.preferences.v1`, migrate an toàn và giữ giá trị mute=0 ngay unlock đầu.

Nhạc gồm bốn motif original calm/tension/danger/extraction, crossfade 1,2 s;
ambience là lớp hum/rustle tổng hợp, không chứa mã evidence. Cổ vật dùng recipe
âm sắc hiện có, có độ trượt/nhịp lệch tạo nét hài; không chèn tiếng cười vào
cảnh báo nguy hiểm. Envelope PCM có attack/tail, bed fade-in 1,5 s, API master
fade-out; volume thay đổi ramp 40 ms. Critical cue duck music còn 0,3 và ambient
còn 0,55 trong 1,2 s, release 0,3 s. Compressor giảm peak, chưa đo LUFS/true peak
hoặc chứng nhận loudness trên loa/tai nghe thật.

Cảnh báo hai nhịp trầm = alert; ba nhịp dồn = chase; bốn nhịp đi lên = windup;
niêm phong và extraction có chuỗi đi lên riêng. Interact bao gồm ability nên
windup là cảnh báo chuẩn bị hành động nguy hiểm, không xác nhận chắc chắn có hit.
Không dùng nhạc nền làm dữ kiện AI; AI vẫn chỉ nghe simulation stimulus.

## Khoảng cách, occlusion và accessibility

Panner equalpower, inverse distance, refDistance 1,5 m, rolloff 1,1, range 22 m;
nguồn vượt range bị cull cả âm và caption. Listener lấy vị trí và hướng avatar;
board không có vị trí 3D thì dùng feedback không định vị. Mono không mất ý nghĩa.
Sandbox raycast kiểm tra solid/door, không dùng đồ đang mang làm tường âm.
Ghost Lab dùng LOS geometry. Network dùng mặt phân cách cửa đóng ngang buồng,
phù hợp collision hiện tại; chưa raytrace vật liệu nhiều lớp hoặc reverb phòng.
Nguồn đang phát cập nhật lowpass 850 Hz khi bị che, 18 kHz khi thông; không
truyền tên phòng/ID bí mật qua caption.

Chỉ báo hướng tương đối và tên hành vi luôn hiển thị, kể cả muted/locked và tắt
subtitles. Tùy chọn captions thêm mô tả tiếng tương đương VI/EN. Tối đa bốn tín
hiệu TTL, không có flash/motion, không cần stereo/pitch để giải gameplay. Các
HUD rhythm/evidence/launch hiện có tiếp tục là nguồn thông tin chính. Signal
surface có aria-live; screen reader và thiết bị thật vẫn cần QA.

## Autoplay và tài nguyên

Context chỉ tạo từ nút **Bật âm thanh**. `resume()` thất bại có thông báo và retry;
không replay backlog khi unlock. Sau opt-in, click/keydown thật thử resume context
scene mới; nếu browser tiếp tục chặn vẫn dùng nút bật riêng. Tab ẩn suspend và
stop loop, không đổi authority/network timer. Solo pause chặn unlock trong lúc
scene paused; resume khôi phục nếu trước đó đã bật. UI kết thúc sandbox cho phép
cue extraction hoàn tất, trong khi simulation đã dừng.

Mỗi scene có tối đa 24 voice slots + 5 bed sources. Pool tái sử dụng
Gain/Filter/Panner và PCM; AudioBufferSourceNode luôn tạo mới vì API single-use.
Priority 3 cho threat/capture/extraction, thấp hơn cho footsteps/UI; cạn pool
thì bỏ low priority hoặc thay slot thấp nhất/cũ nhất. Bed không tranh slot warning.
PCM mono 24 kHz, tổng cache/live tối đa 4 MiB mỗi manager. Cache chỉ bỏ buffer
không còn dùng; thiếu bộ nhớ thì bỏ tiếng, giữ visual indicator. Diagnostics
trong bảng audio hiển thị voice/bed/PCM thật; graph/native/browser overhead không
nằm trong số PCM này. Menu có thể giữ một context suspended cạnh scene hiện tại.

Pause stop/disconnect nguồn và xóa signals; dispose idempotent stop nguồn, hủy
onended, disconnect mọi node, xóa cache/pool/occlusion callback, đóng context và
bỏ registry. React effect cleanup hủy listener/timer/subscription; StrictMode
replay tạo owner mới. Promise resume đến trễ sau pause/dispose không khởi động bed.

## Acceptance và kiểm chứng

| ID     | Scenario                                                        | Bằng chứng kỹ thuật                                                                      |
| ------ | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| AUD-01 | Locked/muted/master=0, VI/EN và tắt captions                    | AudioManager/GameplayAudio unit, `audio-system.spec.ts`; chỉ báo không phụ thuộc mixer   |
| AUD-02 | Spam voices/recipes; critical priority; cache/live bounded      | Unit stress 600 footsteps, 80 recipes; ≤24+5 sources, ≤4 MiB PCM                         |
| AUD-03 | Volume trước unlock, thay volume, crossfade/duck                | Unit graph/envelope assertions; browser lưu preference và unlock thật                    |
| AUD-04 | Position/distance/LOS/closed portal                             | Unit panner/filter + authority adapters; nghe định hướng thật cần playtest               |
| AUD-05 | Pause, autoplay reject, late resume, 15 enter/exit              | Unit stop/disconnect/cache/close; browser kiểm tra AudioContext closed khi rời Ghost Lab |
| AUD-06 | Door/artifact/equipment/capture/extraction không sửa simulation | Regression engine/artifact/ghost/capture/mission/network/inventory/base tests            |
| AUD-07 | Provenance và distribution                                      | `assets/licenses.json`, ORIGINALITY, không third-party audio                             |

Không suy diễn các test trên thành chứng nhận hỗ trợ mobile/Safari/Firefox,
CPU/audio latency, loudness, screen reader hoặc full-map occlusion. Cần nghe
playtest trên thiết bị/loa thật; không thay gate AS-01…03 hoặc M1/M2/M3.

Tham chiếu API: [AudioBufferSourceNode](https://developer.mozilla.org/en-US/docs/Web/API/AudioBufferSourceNode),
[AudioContext.resume](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/resume),
[PannerNode](https://developer.mozilla.org/en-US/docs/Web/API/PannerNode).
