import { startCamera, stopCamera } from "./camera.js";
import { playWarningBeep } from "./audio.js";
import {
  recordBaseline,
  resetBaseline,
  checkPosture
} from "./posture.js";

const homeScreen = document.querySelector("#home-screen");
const cameraScreen = document.querySelector("#camera-screen");
const setPostureButton = document.querySelector("#set-posture-button");
const homeButton = document.querySelector("#home-button");
const resetButton = document.querySelector("#reset-button");
const testBeepButton = document.querySelector("#test-beep-button");
const camera = document.querySelector("#camera");
const countdown = document.querySelector("#countdown");
const statusTitle = document.querySelector("#status-title");
const statusMessage = document.querySelector("#status-message");
const statusIndicator = document.querySelector("#status-indicator");
const indicatorText = document.querySelector("#indicator-text");

let monitoringFrame = null;
let warningStartedAt = null;
let lastBeepAt = 0;

function showScreen(screen) {
  homeScreen.classList.remove("active");
  cameraScreen.classList.remove("active");
  screen.classList.add("active");
}

function setStatus(title, message, type = "neutral", label = "Waiting") {
  statusTitle.textContent = title;
  statusMessage.textContent = message;
  statusIndicator.className = `indicator ${type}`;
  indicatorText.textContent = label;
}

async function runCountdown() {
  setStatus(
    "Get into position",
    "Sit in the upright posture you want the app to remember.",
    "neutral",
    "Preparing"
  );

  for (const number of [3, 2, 1]) {
    countdown.textContent = number;
    await new Promise((resolve) => setTimeout(resolve, 800));
  }

  countdown.textContent = "";
}

async function capturePosture() {
  resetButton.disabled = true;
  testBeepButton.disabled = true;
  resetBaseline();

  await runCountdown();

  setStatus(
    "Recording posture…",
    "Stay still and hold your comfortable upright posture.",
    "warning",
    "Recording"
  );

  await recordBaseline(2500);

  setStatus(
    "Recorded — hold posture",
    "Your baseline is saved for this session. Posture monitoring is now active.",
    "good",
    "Good posture"
  );

  resetButton.disabled = false;
  testBeepButton.disabled = false;
  startMonitoring();
}

function startMonitoring() {
  stopMonitoring();

  const monitor = (now) => {
    const result = checkPosture();

    if (result.faltering) {
      if (warningStartedAt === null) {
        warningStartedAt = now;
      }

      setStatus(
        "Posture is faltering",
        "Return to the posture you recorded.",
        "bad",
        "Fix posture"
      );

      if (now - warningStartedAt >= 2000 && now - lastBeepAt >= 4000) {
        playWarningBeep();
        lastBeepAt = now;
      }
    } else {
      warningStartedAt = null;
      setStatus(
        "Recorded — hold posture",
        "Your baseline is saved for this session. Posture monitoring is now active.",
        "good",
        "Good posture"
      );
    }

    monitoringFrame = requestAnimationFrame(monitor);
  };

  monitoringFrame = requestAnimationFrame(monitor);
}

function stopMonitoring() {
  if (monitoringFrame !== null) {
    cancelAnimationFrame(monitoringFrame);
    monitoringFrame = null;
  }

  warningStartedAt = null;
}

setPostureButton.addEventListener("click", async () => {
  showScreen(cameraScreen);
  setStatus(
    "Opening camera…",
    "Allow camera access and keep your upper body visible.",
    "neutral",
    "Waiting"
  );

  try {
    await startCamera(camera);
    await capturePosture();
  } catch (error) {
    console.error(error);
    setStatus(
      "Camera unavailable",
      "Camera permission was denied or the camera could not be opened.",
      "bad",
      "Camera error"
    );
  }
});

resetButton.addEventListener("click", async () => {
  stopMonitoring();
  await capturePosture();
});

testBeepButton.addEventListener("click", async () => {
  await playWarningBeep();
});

homeButton.addEventListener("click", () => {
  stopMonitoring();
  stopCamera();
  resetBaseline();
  showScreen(homeScreen);
});
