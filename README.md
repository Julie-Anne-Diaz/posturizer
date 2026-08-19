# Posture Coach

A browser-based webcam posture reminder. The user records a comfortable upright
baseline, then MediaPipe Pose Landmarker tracks the head, shoulders, and torso.
If posture drifts far enough from the baseline for long enough, the app warns
with a beep and supported-device vibration.

## What is implemented

- Home screen and full session flow
- Browser webcam access
- MediaPipe Pose Landmarker
- Live skeleton overlay
- Three-second calibration countdown
- Multi-sample baseline recording
- Calibration noise compensation
- Head-height tracking
- Head lateral-offset tracking
- Head-forward/depth tracking when world landmarks are available
- Torso lean tracking
- Torso compression tracking
- Shoulder tilt tracking
- Adjustable sensitivity
- Adjustable warning delay
- Sustained-slouch warning logic
- Warning beep
- Optional supported-device vibration
- Lost-tracking protection
- Session timer
- Good-posture percentage
- Warning count
- Slouch-event count
- Session summary
- Persisted settings
- Persisted last-session summary
- Fullscreen camera
- Developer metrics panel
- Automated posture-engine tests

## Project structure

```text
posture-coach-complete/
├── index.html
├── README.md
├── LICENSE
├── package.json
├── .gitignore
├── css/
│   └── styles.css
├── js/
│   ├── app.js
│   ├── audio.js
│   ├── camera.js
│   ├── pose.js
│   ├── posture-engine.js
│   └── storage.js
├── tests/
│   └── posture-engine.test.mjs
└── docs/
    └── HARDWARE.md
```

## Run it

Do not open `index.html` directly. Camera access works reliably from a secure
context such as `localhost` or HTTPS.

From the project directory:

```bash
python -m http.server 8000
```

On Windows, if `python` is not recognized:

```bash
py -m http.server 8000
```

Then open:

```text
http://localhost:8000
```

The first run requires an internet connection because the MediaPipe JavaScript
bundle, WASM files, and pose model are loaded from official/standard hosted
locations.

## Recommended camera position

For the current front-facing algorithm:

1. Put the camera near eye level.
2. Sit far enough back that your head, both shoulders, and both hips are visible.
3. Face mostly toward the camera during calibration.
4. Use a stable chair position.
5. Recalibrate if you move the camera or substantially change your seat position.

A side-angle mode would be a useful future feature for more direct analysis of
forward-head posture.

## How scoring works

The app does not use a universal definition of "perfect posture." It records
your chosen baseline and compares live body geometry with that baseline.

The current score combines:

- head height relative to the shoulders and torso
- sideways head offset
- torso lean
- shoulder tilt
- shoulder-to-hip geometry
- head depth relative to the shoulders when 3D world landmarks are available

Raw pixel position is deliberately avoided where possible. This makes the
system less sensitive to small chair movement or camera-distance changes.

Calibration records many samples and uses medians. It also measures calibration
jitter and expands a metric's tolerance if that signal was noisy during
calibration.

The warning sound is separate from the instantaneous score. The user must remain
in the bad-posture range for the configured warning delay before a beep occurs.

## Tests

The posture scoring code is isolated from MediaPipe so it can be tested without
a webcam.

If Node.js is installed:

```bash
npm test
```

No npm install is required for the current tests.

## Privacy

The application code does not upload, transmit, or save camera frames. Pose
inference runs in the browser. MediaPipe assets are loaded from remote hosts,
but the application does not send captured video frames to those hosts.

## Limitations

This is a posture-reminder prototype, not a medical device or diagnostic tool.
A single front-facing webcam cannot directly measure every aspect of spinal
posture. Loose clothing, poor lighting, occlusion, unusual camera angles, and
turning sideways can reduce landmark quality.

## Good next upgrades

- Side-view calibration mode
- Web Worker for pose inference
- Camera selector
- PWA/offline support
- Optional local model files
- Daily/weekly history
- Safe Bluetooth/USB haptic feedback
- Electron/Tauri desktop wrapper
