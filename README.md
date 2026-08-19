# Posture Coach

A webcam-based posture reminder app.

## Current starter version

This first version establishes the application flow:

1. Home screen
2. Click **Set Posture**
3. Browser asks for camera permission
4. Camera opens facing the user
5. Three-second countdown
6. App records a temporary baseline state
7. Screen changes to **Recorded — hold posture**
8. Monitoring loop begins
9. Warning beep system is ready

The posture detector is intentionally a placeholder in `js/posture.js`.
The next milestone is to connect MediaPipe Pose Landmarker so the baseline
contains real body landmarks and `checkPosture()` can detect a slouch.

## Project structure

```text
posture-coach-starter/
├── index.html
├── README.md
├── css/
│   └── styles.css
└── js/
    ├── app.js
    ├── audio.js
    ├── camera.js
    └── posture.js
```

## Run locally

Camera access should be tested through a local web server rather than by
double-clicking `index.html`.

With Python installed:

```bash
python -m http.server 8000
```

Then open:

```text
http://localhost:8000
```

## Next milestone

Add MediaPipe Pose Landmarker and replace the placeholder baseline with:

- left/right shoulder landmarks
- left/right ear landmarks
- left/right hip landmarks
- nose/head position
- torso angle
- shoulder angle
- head offset

Then compare current measurements against the recorded baseline and only
trigger a warning after posture remains outside the allowed range for a
short period.

## Hardware later

A future safe hardware extension could send posture warnings to a small
vibration motor, buzzer, or haptic wearable over Bluetooth or USB.
