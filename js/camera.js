let stream = null;

export async function startCamera(videoElement) {
  stream = await navigator.mediaDevices.getUserMedia({
    video: {
      facingMode: "user",
      width: { ideal: 1280 },
      height: { ideal: 720 }
    },
    audio: false
  });

  videoElement.srcObject = stream;

  await new Promise((resolve) => {
    if (videoElement.readyState >= 2) {
      resolve();
      return;
    }

    videoElement.addEventListener("loadeddata", resolve, { once: true });
  });
}

export function stopCamera() {
  if (!stream) return;

  stream.getTracks().forEach((track) => track.stop());
  stream = null;
}
