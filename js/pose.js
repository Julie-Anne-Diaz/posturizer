import {
  FilesetResolver,
  PoseLandmarker,
  DrawingUtils
} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/vision_bundle.mjs";

const WASM_ROOT =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm";

const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";

let poseLandmarker = null;
let drawingUtils = null;
let animationFrame = null;
let lastVideoTime = -1;
let lastInferenceAt = 0;
let latestPose = null;
let showSkeleton = true;
let activeCanvas = null;

const TARGET_INFERENCE_INTERVAL_MS = 60;

export async function initializePoseTracker(canvasElement) {
  activeCanvas = canvasElement;
  drawingUtils = new DrawingUtils(canvasElement.getContext("2d"));

  if (poseLandmarker) {
    return poseLandmarker;
  }

  const vision = await FilesetResolver.forVisionTasks(WASM_ROOT);

  try {
    poseLandmarker = await PoseLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: MODEL_URL,
        delegate: "GPU"
      },
      runningMode: "VIDEO",
      numPoses: 1,
      minPoseDetectionConfidence: 0.55,
      minPosePresenceConfidence: 0.55,
      minTrackingConfidence: 0.55,
      outputSegmentationMasks: false
    });
  } catch (gpuError) {
    console.warn("GPU pose initialization failed. Falling back to CPU.", gpuError);

    poseLandmarker = await PoseLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: MODEL_URL,
        delegate: "CPU"
      },
      runningMode: "VIDEO",
      numPoses: 1,
      minPoseDetectionConfidence: 0.55,
      minPosePresenceConfidence: 0.55,
      minTrackingConfidence: 0.55,
      outputSegmentationMasks: false
    });
  }

  return poseLandmarker;
}

function resizeCanvasToVideo(video, canvas) {
  if (
    canvas.width !== video.videoWidth ||
    canvas.height !== video.videoHeight
  ) {
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
  }
}

function clearCanvas(canvas) {
  const context = canvas.getContext("2d");
  context.clearRect(0, 0, canvas.width, canvas.height);
}

function drawPose(canvas, landmarks) {
  clearCanvas(canvas);

  if (!showSkeleton || !landmarks?.length || !drawingUtils) {
    return;
  }

  drawingUtils.drawConnectors(
    landmarks,
    PoseLandmarker.POSE_CONNECTIONS,
    {
      color: "#58df91",
      lineWidth: 3
    }
  );

  drawingUtils.drawLandmarks(landmarks, {
    color: "#0e1116",
    fillColor: "#f7f8fa",
    lineWidth: 1.5,
    radius: 3.5
  });
}

export function setSkeletonVisible(visible) {
  showSkeleton = Boolean(visible);

  if (!showSkeleton && activeCanvas) {
    clearCanvas(activeCanvas);
  }
}

export function getLatestPose() {
  return latestPose;
}

export function startPoseTracking(video, canvas, onPose) {
  stopPoseTracking(canvas);

  activeCanvas = canvas;
  lastVideoTime = -1;
  lastInferenceAt = 0;

  const loop = (now) => {
    if (
      poseLandmarker &&
      video.readyState >= 2 &&
      video.videoWidth > 0 &&
      video.videoHeight > 0
    ) {
      resizeCanvasToVideo(video, canvas);

      const newVideoFrame = video.currentTime !== lastVideoTime;
      const inferenceDue = now - lastInferenceAt >= TARGET_INFERENCE_INTERVAL_MS;

      if (newVideoFrame && inferenceDue) {
        lastVideoTime = video.currentTime;
        lastInferenceAt = now;

        try {
          const result = poseLandmarker.detectForVideo(video, now);
          const landmarks = result.landmarks?.[0] || null;
          const worldLandmarks = result.worldLandmarks?.[0] || null;

          latestPose = landmarks
            ? {
                landmarks,
                worldLandmarks,
                timestamp: now
              }
            : null;

          drawPose(canvas, landmarks);

          if (onPose) {
            onPose(latestPose);
          }
        } catch (error) {
          console.error("Pose inference failed:", error);
        }
      }
    }

    animationFrame = requestAnimationFrame(loop);
  };

  animationFrame = requestAnimationFrame(loop);
}

export function stopPoseTracking(canvas = activeCanvas) {
  if (animationFrame !== null) {
    cancelAnimationFrame(animationFrame);
    animationFrame = null;
  }

  if (canvas) {
    clearCanvas(canvas);
  }

  latestPose = null;
  lastVideoTime = -1;
  lastInferenceAt = 0;
}
