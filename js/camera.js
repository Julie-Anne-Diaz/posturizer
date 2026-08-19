let stream = null;

export async function startCamera(videoElement) {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("Camera access is unavailable. Open the app from localhost or HTTPS.");
  }

  stopCamera();

  stream = await navigator.mediaDevices.getUserMedia({
    video: {
      facingMode: "user",
      width: { ideal: 1280 },
      height: { ideal: 720 },
      frameRate: { ideal: 30, max: 30 }
    },
    audio: false
  });

  videoElement.srcObject = stream;

  await new Promise((resolve, reject) => {
    const timeout = setTimeout(
      () => reject(new Error("The camera did not become ready.")),
      12000
    );

    const ready = () => {
      clearTimeout(timeout);
      resolve();
    };

    if (videoElement.readyState >= 2 && videoElement.videoWidth > 0) {
      ready();
      return;
    }

    videoElement.addEventListener("loadeddata", ready, { once: true });
  });

  await videoElement.play();
  return stream;
}

export function stopCamera() {
  if (!stream) return;

  for (const track of stream.getTracks()) {
    track.stop();
  }

  stream = null;
}

export function cameraIsActive() {
  return Boolean(stream?.getVideoTracks().some((track) => track.readyState === "live"));
}
