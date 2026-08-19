import {
  startCamera,
  stopCamera
} from "./camera.js";

import {
  primeAudio,
  playWarningBeep,
  vibrateWarning
} from "./audio.js";

import {
  initializePoseTracker,
  startPoseTracking,
  stopPoseTracking,
  setSkeletonVisible
} from "./pose.js";

import {
  extractPostureMetrics,
  createBaseline,
  evaluatePosture,
  PostureSmoother
} from "./posture-engine.js";

import {
  loadSettings,
  saveSettings,
  loadLastSession,
  saveLastSession
} from "./storage.js";

const $ =
  selector =>
    document.querySelector(
      selector
    );

const elements = {
  homeScreen:
    $("#home-screen"),

  sessionScreen:
    $("#session-screen"),

  summaryScreen:
    $("#summary-screen"),

  setPostureButton:
    $("#set-posture-button"),

  camera:
    $("#camera"),

  poseCanvas:
    $("#pose-canvas"),

  calibrationOverlay:
    $("#calibration-overlay"),

  calibrationKicker:
    $("#calibration-kicker"),

  countdown:
    $("#countdown"),

  calibrationTitle:
    $("#calibration-title"),

  calibrationMessage:
    $("#calibration-message"),

  calibrationProgressWrap:
    $("#calibration-progress-wrap"),

  calibrationProgress:
    $("#calibration-progress"),

  calibrationProgressLabel:
    $("#calibration-progress-label"),

  cameraTrackingPill:
    $("#camera-tracking-pill"),

  cameraTrackingText:
    $("#camera-tracking-text"),

  trackingHeaderPill:
    $("#tracking-header-pill"),

  trackingHeaderText:
    $("#tracking-header-text"),

  sessionTime:
    $("#session-time"),

  postureScore:
    $("#posture-score"),

  scoreRing:
    $("#score-ring"),

  statusTitle:
    $("#status-title"),

  statusMessage:
    $("#status-message"),

  postureFlash:
    $("#posture-flash"),

  metricHeadBar:
    $("#metric-head-bar"),

  metricHeadLabel:
    $("#metric-head-label"),

  metricForwardBar:
    $("#metric-forward-bar"),

  metricForwardLabel:
    $("#metric-forward-label"),

  detailsToggle:
    $("#details-toggle"),

  developerDetails:
    $("#developer-details"),

  debugHeadHeight:
    $("#debug-head-height"),

  debugHeadForward:
    $("#debug-head-forward"),

  debugHeadTurn:
    $("#debug-head-turn"),

  debugQuality:
    $("#debug-quality"),

  sensitivitySlider:
    $("#sensitivity-slider"),

  sensitivityValue:
    $("#sensitivity-value"),

  delaySlider:
    $("#delay-slider"),

  delayValue:
    $("#delay-value"),

  soundToggle:
    $("#sound-toggle"),

  skeletonToggle:
    $("#skeleton-toggle"),

  goodPercent:
    $("#good-percent"),

  warningCount:
    $("#warning-count"),

  recalibrateButton:
    $("#recalibrate-button"),

  endSessionButton:
    $("#end-session-button"),

  fullscreenButton:
    $("#fullscreen-button"),

  cameraStage:
    $("#camera-stage"),

  newSessionButton:
    $("#new-session-button"),

  summaryHomeButton:
    $("#summary-home-button"),

  summaryGoodPercent:
    $("#summary-good-percent"),

  summaryDuration:
    $("#summary-duration"),

  summaryWarnings:
    $("#summary-warnings"),

  summarySlouchEvents:
    $("#summary-slouch-events"),

  lastSessionCard:
    $("#last-session-card"),

  lastSessionDate:
    $("#last-session-date"),

  lastGoodPercent:
    $("#last-good-percent"),

  lastWarningCount:
    $("#last-warning-count"),

  lastDuration:
    $("#last-duration")
};

const SENSITIVITY_MIGRATION_KEY =
  "postureCoach.headPositionV2.v1";

let settings =
  loadSettings();

try {
  if (
    localStorage.getItem(
      SENSITIVITY_MIGRATION_KEY
    ) !== "done"
  ) {
    settings = {
      ...settings,
      sensitivity: 80
    };

    saveSettings(
      settings
    );

    localStorage.setItem(
      SENSITIVITY_MIGRATION_KEY,
      "done"
    );
  }
} catch {
}

let baseline =
  null;

let smoother =
  new PostureSmoother();

let sessionStartedAt =
  null;

let sessionTimer =
  null;

let calibrationInProgress =
  false;

let latestUsableMetrics =
  null;

let badStartedAt =
  null;

let lastWarningAt =
  0;

let lastStatsTickAt =
  0;

let previousStatus =
  "unknown";

let stats =
  createEmptyStats();

function createEmptyStats() {
  return {
    trackedMs: 0,
    goodMs: 0,
    warningMs: 0,
    badMs: 0,
    warnings: 0,
    slouchEvents: 0
  };
}

function showScreen(screen) {
  for (
    const candidate
    of [
      elements.homeScreen,
      elements.sessionScreen,
      elements.summaryScreen
    ]
  ) {
    candidate.classList.remove(
      "active"
    );
  }

  screen.classList.add(
    "active"
  );
}

function formatDuration(milliseconds) {
  const seconds =
    Math.max(
      0,
      Math.floor(
        milliseconds /
        1000
      )
    );

  const minutes =
    Math.floor(
      seconds /
      60
    );

  const remaining =
    seconds %
    60;

  return (
    `${String(minutes).padStart(2, "0")}:` +
    `${String(remaining).padStart(2, "0")}`
  );
}

function goodPosturePercent() {
  if (
    stats.trackedMs <=
    0
  ) {
    return null;
  }

  return Math.round(
    (
      stats.goodMs /
      stats.trackedMs
    ) *
    100
  );
}

function formatSessionDate(timestamp) {
  try {
    return new Intl.DateTimeFormat(
      undefined,
      {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit"
      }
    ).format(
      new Date(timestamp)
    );
  } catch {
    return new Date(
      timestamp
    ).toLocaleString();
  }
}

function updateLastSessionCard() {
  const last =
    loadLastSession();

  if (!last) {
    elements.lastSessionCard
      .classList.add(
        "hidden"
      );

    return;
  }

  elements.lastSessionCard
    .classList.remove(
      "hidden"
    );

  elements.lastSessionDate
    .textContent =
      formatSessionDate(
        last.endedAt
      );

  elements.lastGoodPercent
    .textContent =
      Number.isFinite(
        last.goodPercent
      )
        ? `${last.goodPercent}%`
        : "—";

  elements.lastWarningCount
    .textContent =
      String(
        last.warnings ??
        0
      );

  elements.lastDuration
    .textContent =
      formatDuration(
        last.durationMs ??
        0
      );
}

function updateSensitivityLabel() {
  const value =
    Number(
      elements
        .sensitivitySlider
        .value
    );

  let label =
    "Normal";

  if (
    value <= 25
  ) {
    label =
      "Relaxed";
  } else if (
    value <= 42
  ) {
    label =
      "Slightly relaxed";
  } else if (
    value >= 88
  ) {
    label =
      "Very strict";
  } else if (
    value >= 70
  ) {
    label =
      "Strict";
  } else if (
    value >= 55
  ) {
    label =
      "Slightly strict";
  }

  elements.sensitivityValue
    .textContent =
      label;
}

function updateDelayLabel() {
  const value =
    Number(
      elements
        .delaySlider
        .value
    );

  elements.delayValue
    .textContent =
      `${value.toFixed(1)} sec`;
}

function applySettingsToUI() {
  elements.sensitivitySlider.value =
    String(
      settings.sensitivity
    );

  elements.delaySlider.value =
    String(
      settings.warningDelaySeconds
    );

  elements.soundToggle.checked =
    Boolean(
      settings.soundEnabled
    );

  elements.skeletonToggle.checked =
    Boolean(
      settings.showSkeleton
    );

  updateSensitivityLabel();
  updateDelayLabel();

  setSkeletonVisible(
    settings.showSkeleton
  );
}

function updateSettingState() {
  settings = {
    sensitivity:
      Number(
        elements
          .sensitivitySlider
          .value
      ),

    warningDelaySeconds:
      Number(
        elements
          .delaySlider
          .value
      ),

    soundEnabled:
      elements
        .soundToggle
        .checked,

    showSkeleton:
      elements
        .skeletonToggle
        .checked
  };

  setSkeletonVisible(
    settings.showSkeleton
  );

  saveSettings(
    settings
  );

  updateSensitivityLabel();
  updateDelayLabel();
}

function setTrackingState(
  state,
  text
) {
  elements.cameraTrackingPill
    .className =
      `camera-pill ${state}`;

  elements.cameraTrackingText
    .textContent =
      text;

  elements.trackingHeaderPill
    .className =
      `header-pill ${state}`;

  elements.trackingHeaderText
    .textContent =
      text;
}

function setCoachStatus(
  status,
  title,
  message
) {
  elements.statusTitle
    .textContent =
      title;

  elements.statusMessage
    .textContent =
      message;

  elements.postureFlash
    .className =
      `posture-flash ${
        status === "warning" ||
        status === "bad"
          ? status
          : ""
      }`;

  if (
    status === "good"
  ) {
    setTrackingState(
      "good",
      "Posture aligned"
    );
  } else if (
    status === "warning"
  ) {
    setTrackingState(
      "warning",
      "Posture drifting"
    );
  } else if (
    status === "bad"
  ) {
    setTrackingState(
      "bad",
      "Fix posture"
    );
  }
}

function updateScore(
  evaluation
) {
  if (
    !evaluation ||
    !Number.isFinite(
      evaluation.score
    )
  ) {
    elements.postureScore
      .textContent =
        "—";

    elements.scoreRing
      .style
      .setProperty(
        "--score-angle",
        "0deg"
      );

    elements.scoreRing
      .style
      .setProperty(
        "--score-color",
        "#56606d"
      );

    return;
  }

  const score =
    Math.round(
      evaluation.score
    );

  let color =
    "#58df91";

  if (
    evaluation.status ===
    "warning"
  ) {
    color =
      "#f3c75d";
  }

  if (
    evaluation.status ===
    "bad"
  ) {
    color =
      "#ff6d74";
  }

  elements.postureScore
    .textContent =
      String(score);

  elements.scoreRing
    .style
    .setProperty(
      "--score-angle",
      `${score * 3.6}deg`
    );

  elements.scoreRing
    .style
    .setProperty(
      "--score-color",
      color
    );
}

function groupComponentScore(
  evaluation,
  keys
) {
  const values =
    keys
      .map(
        key =>
          evaluation
            ?.components
            ?.[key]
      )
      .filter(
        Number.isFinite
      );

  if (!values.length) {
    return null;
  }

  return Math.round(
    values.reduce(
      (sum, value) =>
        sum + value,
      0
    ) /
    values.length
  );
}

function styleMetric(
  bar,
  label,
  score
) {
  if (
    !Number.isFinite(
      score
    )
  ) {
    bar.style.width =
      "0%";

    label.textContent =
      "—";

    return;
  }

  const bounded =
    Math.max(
      0,
      Math.min(
        100,
        score
      )
    );

  bar.style.width =
    `${bounded}%`;

  if (
    bounded >= 78
  ) {
    bar.style.background =
      "var(--good)";

    label.textContent =
      "Good";
  } else if (
    bounded >= 55
  ) {
    bar.style.background =
      "var(--warning)";

    label.textContent =
      "Drifting";
  } else {
    bar.style.background =
      "var(--bad)";

    label.textContent =
      "Off baseline";
  }
}

function updateMetrics(
  evaluation
) {
  const headLevel =
    groupComponentScore(
      evaluation,
      [
        "headHeight",
        "headDistance"
      ]
    );

  const headPosition =
    groupComponentScore(
      evaluation,
      [
        "headForward",
        "headLateral"
      ]
    );

  styleMetric(
    elements.metricHeadBar,
    elements.metricHeadLabel,
    headLevel
  );

  styleMetric(
    elements.metricForwardBar,
    elements.metricForwardLabel,
    headPosition
  );

  const formatDelta =
    (
      key,
      digits = 2
    ) => {
      const value =
        evaluation
          ?.deviations
          ?.[key]
          ?.value;

      return Number.isFinite(
        value
      )
        ? value.toFixed(
            digits
          )
        : "—";
    };

  elements.debugHeadHeight
    .textContent =
      formatDelta(
        "headHeight",
        3
      );

  elements.debugHeadForward
    .textContent =
      formatDelta(
        "headForward",
        3
      );

  if (
    elements.debugHeadTurn
  ) {
    const yaw =
      evaluation
        ?.yawAmount;

    elements.debugHeadTurn
      .textContent =
        Number.isFinite(
          yaw
        )
          ? `${Math.round(
              yaw *
              100
            )}%`
          : "—";
  }

  elements.debugQuality
    .textContent =
      Number.isFinite(
        evaluation
          ?.quality
      )
        ? `${Math.round(
            evaluation.quality *
            100
          )}%`
        : "—";
}

function updateStatsUI() {
  const good =
    goodPosturePercent();

  elements.goodPercent
    .textContent =
      Number.isFinite(good)
        ? `${good}%`
        : "—";

  elements.warningCount
    .textContent =
      String(
        stats.warnings
      );
}

function tickSessionClock() {
  if (!sessionStartedAt) {
    elements.sessionTime
      .textContent =
        "00:00";

    return;
  }

  elements.sessionTime
    .textContent =
      formatDuration(
        performance.now() -
        sessionStartedAt
      );
}

function resetSessionState() {
  baseline =
    null;

  smoother.reset();

  latestUsableMetrics =
    null;

  badStartedAt =
    null;

  lastWarningAt =
    0;

  lastStatsTickAt =
    0;

  previousStatus =
    "unknown";

  stats =
    createEmptyStats();

  updateScore(
    null
  );

  updateMetrics(
    null
  );

  updateStatsUI();

  elements.recalibrateButton
    .disabled =
      true;
}

function showCalibrationOverlay({
  kicker = "GET READY",
  countdown = "•",
  title,
  message,
  progress = null
}) {
  elements.calibrationOverlay
    .classList.add(
      "visible"
    );

  elements.calibrationKicker
    .textContent =
      kicker;

  elements.countdown
    .textContent =
      countdown;

  elements.calibrationTitle
    .textContent =
      title;

  elements.calibrationMessage
    .textContent =
      message;

  if (
    Number.isFinite(
      progress
    )
  ) {
    elements.calibrationProgressWrap
      .classList.remove(
        "hidden"
      );

    const percent =
      Math.max(
        0,
        Math.min(
          100,
          Math.round(
            progress *
            100
          )
        )
      );

    elements.calibrationProgress
      .style
      .width =
        `${percent}%`;

    elements.calibrationProgressLabel
      .textContent =
        `Recording ${percent}%`;
  } else {
    elements.calibrationProgressWrap
      .classList.add(
        "hidden"
      );
  }
}

function hideCalibrationOverlay() {
  elements.calibrationOverlay
    .classList.remove(
      "visible"
    );
}

async function waitForUsablePose(
  timeoutMs = 12000
) {
  const started =
    performance.now();

  while (
    performance.now() -
    started <
    timeoutMs
  ) {
    if (
      latestUsableMetrics
        ?.quality >=
        0.45
    ) {
      return true;
    }

    await new Promise(
      resolve =>
        setTimeout(
          resolve,
          80
        )
    );
  }

  return false;
}

async function calibrationCountdown() {
  showCalibrationOverlay({
    kicker:
      "CALIBRATION",

    countdown:
      "3",

    title:
      "Sit tall and relax",

    message:
      "Face generally forward while recording your baseline. After calibration you can freely look left or right."
  });

  for (
    const number
    of [3, 2, 1]
  ) {
    elements.countdown
      .textContent =
        String(number);

    await new Promise(
      resolve =>
        setTimeout(
          resolve,
          850
        )
    );
  }
}

async function recordCalibration(
  durationMs = 3000
) {
  const samples = [];

  const started =
    performance.now();

  let lastSampleAt =
    -Infinity;

  while (
    performance.now() -
    started <
    durationMs
  ) {
    const elapsed =
      performance.now() -
      started;

    showCalibrationOverlay({
      kicker:
        "RECORDING",

      countdown:
        "●",

      title:
        "Hold posture",

      message:
        "Keep your head at the comfortable height and position you want to maintain.",

      progress:
        elapsed /
        durationMs
    });

    if (
      latestUsableMetrics &&
      latestUsableMetrics
        .quality >=
        0.45 &&
      performance.now() -
        lastSampleAt >=
        70
    ) {
      samples.push({
        ...latestUsableMetrics
      });

      lastSampleAt =
        performance.now();
    }

    await new Promise(
      resolve =>
        requestAnimationFrame(
          resolve
        )
    );
  }

  return createBaseline(
    samples
  );
}

async function calibrate() {
  if (
    calibrationInProgress
  ) {
    return;
  }

  calibrationInProgress =
    true;

  elements.recalibrateButton
    .disabled =
      true;

  smoother.reset();

  badStartedAt =
    null;

  try {
    showCalibrationOverlay({
      kicker:
        "POSITION",

      countdown:
        "•",

      title:
        "Make sure I can see you",

      message:
        "Keep your head and both shoulders visible."
    });

    const poseFound =
      await waitForUsablePose();

    if (!poseFound) {
      showCalibrationOverlay({
        kicker:
          "NOT DETECTED",

        countdown:
          "!",

        title:
          "Move into frame",

        message:
          "Your head and both shoulders need to be visible."
      });

      elements.recalibrateButton
        .disabled =
          false;

      return;
    }

    await calibrationCountdown();

    baseline =
      await recordCalibration();

    showCalibrationOverlay({
      kicker:
        "RECORDED",

      countdown:
        "✓",

      title:
        "Baseline saved",

      message:
        "You can now look left or right normally. Only your overall head position will be judged."
    });

    await new Promise(
      resolve =>
        setTimeout(
          resolve,
          1100
        )
    );

    hideCalibrationOverlay();

    smoother.reset();

    previousStatus =
      "unknown";

    badStartedAt =
      null;

    elements.recalibrateButton
      .disabled =
        false;

    setCoachStatus(
      "good",
      "Posture recorded",
      "Look around normally. The app is tracking the position of your head, not the direction you are facing."
    );
  } catch (error) {
    console.error(
      error
    );

    showCalibrationOverlay({
      kicker:
        "TRY AGAIN",

      countdown:
        "!",

      title:
        "Calibration was unstable",

      message:
        "Hold your head still and face mostly forward while recording the baseline."
    });

    elements.recalibrateButton
      .disabled =
        false;
  } finally {
    calibrationInProgress =
      false;
  }
}

function recordStats(
  status,
  timestamp
) {
  if (!lastStatsTickAt) {
    lastStatsTickAt =
      timestamp;

    previousStatus =
      status;

    return;
  }

  const delta =
    Math.min(
      500,
      Math.max(
        0,
        timestamp -
        lastStatsTickAt
      )
    );

  lastStatsTickAt =
    timestamp;

  if (
    status ===
    "unknown"
  ) {
    return;
  }

  stats.trackedMs +=
    delta;

  if (
    status ===
    "good"
  ) {
    stats.goodMs +=
      delta;
  } else if (
    status ===
    "warning"
  ) {
    stats.warningMs +=
      delta;
  } else if (
    status ===
    "bad"
  ) {
    stats.badMs +=
      delta;
  }

  if (
    status ===
      "bad" &&
    previousStatus !==
      "bad"
  ) {
    stats.slouchEvents +=
      1;
  }

  previousStatus =
    status;

  updateStatsUI();
}

async function maybeWarn(
  evaluation,
  now
) {
  if (
    evaluation.status !==
    "bad"
  ) {
    badStartedAt =
      null;

    return;
  }

  if (
    badStartedAt ===
    null
  ) {
    badStartedAt =
      now;

    return;
  }

  const delayMs =
    settings.warningDelaySeconds *
    1000;

  if (
    now -
      badStartedAt >=
      delayMs &&
    now -
      lastWarningAt >=
      Math.max(
        4500,
        delayMs
      )
  ) {
    lastWarningAt =
      now;

    stats.warnings +=
      1;

    updateStatsUI();

    if (
      settings.soundEnabled
    ) {
      await playWarningBeep();
    }

    vibrateWarning();
  }
}

function handlePose(pose) {
  const now =
    performance.now();

  const metrics =
    extractPostureMetrics(
      pose
    );

  latestUsableMetrics =
    metrics;

  if (!metrics) {
    setTrackingState(
      "warning",
      "Move into frame"
    );

    if (
      baseline &&
      !calibrationInProgress
    ) {
      updateScore(
        null
      );

      updateMetrics(
        null
      );

      setCoachStatus(
        "warning",
        "Tracking lost",
        "Keep your head and both shoulders visible."
      );

      recordStats(
        "unknown",
        now
      );
    }

    return;
  }

  if (
    !baseline ||
    calibrationInProgress
  ) {
    setTrackingState(
      "good",
      "Head detected"
    );

    return;
  }

  const smoothed =
    smoother.update(
      metrics
    );

  const evaluation =
    evaluatePosture(
      smoothed,
      baseline,
      settings.sensitivity
    );

  updateScore(
    evaluation
  );

  updateMetrics(
    evaluation
  );

  recordStats(
    evaluation.status,
    now
  );

  if (
    evaluation.status ===
    "good"
  ) {
    setCoachStatus(
      "good",
      "Looking good",
      evaluation.yawAmount >
        0.45
        ? "Head turned — posture still aligned."
        : "Your head is staying near its recorded level and position."
    );
  } else if (
    evaluation.status ===
    "warning"
  ) {
    setCoachStatus(
      "warning",
      "Posture drifting",
      `${evaluation.reason}.`
    );
  } else {
    setCoachStatus(
      "bad",
      "Fix posture",
      `${evaluation.reason}. Raise or reposition your head toward the recorded posture.`
    );
  }

  maybeWarn(
    evaluation,
    now
  );
}

async function startSession() {
  showScreen(
    elements.sessionScreen
  );

  resetSessionState();

  showCalibrationOverlay({
    kicker:
      "STARTING",

    countdown:
      "•",

    title:
      "Opening camera",

    message:
      "Allow camera access if your browser asks."
  });

  try {
    await primeAudio();

    await Promise.all([
      startCamera(
        elements.camera
      ),

      initializePoseTracker(
        elements.poseCanvas
      )
    ]);

    startPoseTracking(
      elements.camera,
      elements.poseCanvas,
      handlePose
    );

    sessionStartedAt =
      performance.now();

    sessionTimer =
      setInterval(
        tickSessionClock,
        500
      );

    tickSessionClock();

    await calibrate();
  } catch (error) {
    console.error(
      error
    );

    showCalibrationOverlay({
      kicker:
        "STARTUP ERROR",

      countdown:
        "!",

      title:
        "Could not start",

      message:
        error?.message ||
        "Camera or pose tracking could not start."
    });
  }
}

function stopSessionRuntime() {
  stopPoseTracking(
    elements.poseCanvas
  );

  stopCamera();

  if (sessionTimer) {
    clearInterval(
      sessionTimer
    );

    sessionTimer =
      null;
  }
}

function finishSession() {
  const durationMs =
    sessionStartedAt
      ? performance.now() -
        sessionStartedAt
      : 0;

  const goodPercent =
    goodPosturePercent();

  const summary = {
    endedAt:
      Date.now(),

    durationMs,

    goodPercent,

    warnings:
      stats.warnings,

    slouchEvents:
      stats.slouchEvents,

    trackedMs:
      stats.trackedMs
  };

  saveLastSession(
    summary
  );

  stopSessionRuntime();

  elements.summaryGoodPercent
    .textContent =
      Number.isFinite(
        goodPercent
      )
        ? `${goodPercent}%`
        : "—";

  elements.summaryDuration
    .textContent =
      formatDuration(
        durationMs
      );

  elements.summaryWarnings
    .textContent =
      String(
        stats.warnings
      );

  elements.summarySlouchEvents
    .textContent =
      String(
        stats.slouchEvents
      );

  showScreen(
    elements.summaryScreen
  );

  sessionStartedAt =
    null;
}

async function toggleFullscreen() {
  try {
    if (
      document.fullscreenElement
    ) {
      await document.exitFullscreen();
    } else {
      await elements.cameraStage
        .requestFullscreen();
    }
  } catch {
  }
}

elements.setPostureButton
  .addEventListener(
    "click",
    startSession
  );

elements.newSessionButton
  .addEventListener(
    "click",
    startSession
  );

elements.recalibrateButton
  .addEventListener(
    "click",
    async () => {
      baseline =
        null;

      updateScore(
        null
      );

      updateMetrics(
        null
      );

      await calibrate();
    }
  );

elements.endSessionButton
  .addEventListener(
    "click",
    finishSession
  );

elements.summaryHomeButton
  .addEventListener(
    "click",
    () => {
      updateLastSessionCard();

      showScreen(
        elements.homeScreen
      );
    }
  );

elements.fullscreenButton
  .addEventListener(
    "click",
    toggleFullscreen
  );

elements.detailsToggle
  .addEventListener(
    "click",
    () => {
      const hidden =
        elements.developerDetails
          .classList
          .toggle(
            "hidden"
          );

      elements.detailsToggle
        .textContent =
          hidden
            ? "+"
            : "−";
    }
  );

for (
  const control
  of [
    elements.sensitivitySlider,
    elements.delaySlider,
    elements.soundToggle,
    elements.skeletonToggle
  ]
) {
  control.addEventListener(
    "input",
    updateSettingState
  );

  control.addEventListener(
    "change",
    updateSettingState
  );
}

window.addEventListener(
  "beforeunload",
  stopSessionRuntime
);

applySettingsToUI();
updateLastSessionCard();