# Game session lifecycle

Ngày **20/12/2026**. Áp dụng cho `runtime/LiteSession.ts` và
`runtime/SceneManager.ts` (sandbox, artifact sandbox và movement tutorial).
Tái sử dụng owner hiện có, `ResourceScope`, `GameLoop` và Zustand vanilla;
không thêm dependency, scene framework, runtime timer hoặc persistent store.

## State machine

```mermaid
stateDiagram-v2
    [*] --> BOOT
    BOOT --> LOADING
    LOADING --> READY
    READY --> PLAYING: canvas attached / start
    READY --> PAUSED: blur / hidden
    PLAYING --> EXTRACTING: authority starts extraction
    EXTRACTING --> PLAYING: authority cancels extraction
    PLAYING --> PAUSED
    EXTRACTING --> PAUSED
    PAUSED --> READY: resume before canvas ready
    PAUSED --> PLAYING: resume play
    PAUSED --> EXTRACTING: resume extraction
    PLAYING --> RESULT
    EXTRACTING --> RESULT
    READY --> RESULT: abandon before renderer ready
    PAUSED --> RESULT: abandon
    LOADING --> ERROR
    READY --> ERROR
    PLAYING --> ERROR
    EXTRACTING --> ERROR
    PAUSED --> ERROR
    RESULT --> ERROR: renderer failure
    RESULT --> DISPOSED
    ERROR --> DISPOSED
    DISPOSED --> [*]
```

`SessionLifecycle.transition()` trả `false` cho transition sai, trùng hoặc muộn;
không phát snapshot và không chạy side effect. `PAUSED` lưu đúng `resumeState`;
không cho resume sang phase khác. Canvas attach khi đang pause chỉ chuẩn bị run,
giữ pause và chuyển resume target từ READY sang PLAYING. Pause/resume không áp
dụng cho LOADING/RESULT/ERROR/DISPOSED. Mọi state đang sống có thể đi thẳng tới
DISPOSED khi abort/exit; sơ đồ chỉ vẽ cạnh terminal chính để dễ đọc.

`LiteRun.phase` vẫn là domain authority cho Preparing/Exploring/Extracting/Results;
lifecycle đọc kết quả thật từ authority, không tạo kết quả hoặc reward thứ hai.
Sandbox đọc `simulation.completed` và artifact extraction countdown. Clock chỉ
chạy trong PLAYING/EXTRACTING. Terminal snapshot phát ngay, không chờ nhịp HUD.

## Ownership, restart và lỗi

- Lease dùng chung được giữ **trước await preload**. Load thứ hai bị từ chối;
  phiên hiện tại và audio không bị thay thế. RESULT giữ lease tới dispose.
- AbortSignal giữ hiệu lực suốt phiên. Cancel khi preload chưa xong trả lease
  ngay; promise cũ hoàn tất chỉ bị từ chối, không tạo world hoặc xóa lease mới.
- ERROR/dispose dọn `ResourceScope` ngược thứ tự acquire; một cleanup throw
  vẫn chạy các cleanup còn lại và trả lease. Dispose lặp không có tác dụng.
- Replay/retry hủy effect của lượt cũ trước load mới: registry, Rapier world,
  input, player motor/stamina, ghost AI, loot/custody, doors, bag, mission/quota
  progress, clock và result mới. Giữ seed/kit theo lựa chọn, tạo run ID mới.
- Lite result unmount Canvas và dispose runtime; immutable result snapshot
  phục vụ màn hình kết quả. Sandbox giữ cảnh đóng băng để xem kết quả cho tới
  restart/exit, khi đó dispose world/GPU. Input/clock/audio đã suspend ở RESULT.
- Runtime đóng clock, input listeners, audio voices/context và event subscriptions;
  renderer sở hữu cleanup R3F frame subscriptions, GPU geometry/material/mixers
  và WebGL listeners khi unmount. Callback frame cũ không truy cập registry đã hủy.
  Không có session interval/timeout/RAF mới cần dọn.
- Persistent character/base/economy/story profiles và preferences vẫn nằm ở
  controller/store hiện có. Lifecycle không serialize, migrate hoặc reset chúng.

## Browser và single-player

`bindSessionRuntime` là owner của blur/visibilitychange/resize listeners và
subscription nối state tới clock/input/audio. Pause reset accumulator, disable
và reset input, suspend scene audio. Blur/tab ẩn pause ngay cả khi UI chưa render
overlay; focus/tab hiện lại yêu cầu người chơi bấm resume. Escape auto-repeat
không đảo pause nhiều lần. UI đọc cùng lifecycle store thay cho pause boolean riêng.

Resize/orientation reset gesture/held input; R3F Canvas/ResizeObserver tiếp tục
quản lý buffer, aspect và projection. Resize không tạo phiên hoặc reset gameplay.
Các listener được tháo khi abort/ERROR/dispose. Browser E2E kiểm Chromium resize
và visibility/focus events; chưa chứng nhận thiết bị thật hoặc mọi browser.

DISCONNECTED không áp dụng cho solo. Co-op đã có
`networking/LobbyConnection.ts` với disconnected/reconnecting/error và khóa input;
giữ transport lifecycle đó. Không dùng browser offline để kết thúc solo, không
đóng băng authoritative server khi một client mất focus hoặc kết nối.

## Kiểm chứng

- `SessionLifecycle.test.ts`: invalid transition, phase resume, lease và cleanup
  có lỗi; blur/tab/resize và tháo listener.
- `LiteSession.test.ts`: READY chưa tick; concurrent/canceled load; abort sau load;
  pause extraction, terminal, replay với inventory/player/ghost/timer/mission mới.
- `AssetManager.test.ts`: dispose xóa preload timeout ngay khi fetch/decoder còn pending.
- `SceneManager.test.ts`: preload rollback, stale callbacks, pause, immediate
  completion snapshot và fresh restart.
- `tests/e2e/lite-game.spec.ts`, `engine.spec.ts`, `architecture.spec.ts`:
  start, pause/resume, extraction/result, replay, renderer failure/retry,
  renderer chunk pending, resize/focus/tab, menu exit và preference/audio continuity.

Không thay gameplay rules, tuning hoặc JSON schema; các config đang có giữ nguyên.
Acceptance SES-01…05 ở [acceptance matrix](design/acceptance-matrix.md).
