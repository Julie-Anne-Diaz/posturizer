let baseline = null;

export async function recordBaseline(durationMs = 2500) {
  const startedAt = performance.now();

  while (performance.now() - startedAt < durationMs) {
    await new Promise(requestAnimationFrame);
  }

  baseline = {
    recordedAt: Date.now()
  };

  return baseline;
}

export function hasBaseline() {
  return baseline !== null;
}

export function resetBaseline() {
  baseline = null;
}

export function checkPosture() {
  return {
    status: "good",
    score: 100,
    faltering: false
  };
}
