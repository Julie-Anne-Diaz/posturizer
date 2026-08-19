export const LANDMARK = Object.freeze({
  NOSE: 0,

  LEFT_EYE: 2,
  RIGHT_EYE: 5,

  LEFT_EYE_OUTER: 3,
  RIGHT_EYE_OUTER: 6,

  LEFT_EAR: 7,
  RIGHT_EAR: 8,

  LEFT_SHOULDER: 11,
  RIGHT_SHOULDER: 12
});

const METRIC_KEYS = [
  "headHeight",
  "headLateral",
  "headForward",
  "headDistance"
];

const BASE_TOLERANCES = Object.freeze({
  headHeight: 0.07,
  headLateral: 0.16,
  headForward: 0.08,
  headDistance: 0.08
});

const WEIGHTS = Object.freeze({
  headHeight: 0.45,
  headLateral: 0.08,
  headForward: 0.32,
  headDistance: 0.15
});

const LABELS = Object.freeze({
  headHeight: "Head dropped",
  headLateral: "Head shifted",
  headForward: "Head moved forward",
  headDistance: "Head moved toward shoulders"
});

function clamp(value, min, max) {
  return Math.max(
    min,
    Math.min(
      max,
      value
    )
  );
}

function coordinatesValid(point) {
  return (
    point &&
    Number.isFinite(point.x) &&
    Number.isFinite(point.y)
  );
}

function worldCoordinatesValid(point) {
  return (
    point &&
    Number.isFinite(point.x) &&
    Number.isFinite(point.y) &&
    Number.isFinite(point.z)
  );
}

function midpoint(a, b) {
  return {
    x:
      (a.x + b.x) /
      2,

    y:
      (a.y + b.y) /
      2,

    z:
      (
        (a.z || 0) +
        (b.z || 0)
      ) /
      2
  };
}

function distance2D(a, b) {
  return Math.hypot(
    a.x - b.x,
    a.y - b.y
  );
}

function distance3D(a, b) {
  return Math.hypot(
    a.x - b.x,
    a.y - b.y,
    (a.z || 0) -
      (b.z || 0)
  );
}

function mean(values) {
  return (
    values.reduce(
      (sum, value) =>
        sum + value,
      0
    ) /
    values.length
  );
}

function weightedAverage(
  entries
) {
  const usable =
    entries.filter(
      entry =>
        entry &&
        coordinatesValid(
          entry.point
        ) &&
        Number.isFinite(
          entry.weight
        ) &&
        entry.weight > 0
    );

  if (!usable.length) {
    return null;
  }

  const totalWeight =
    usable.reduce(
      (sum, entry) =>
        sum +
        entry.weight,
      0
    );

  return usable.reduce(
    (result, entry) => {
      const ratio =
        entry.weight /
        totalWeight;

      result.x +=
        entry.point.x *
        ratio;

      result.y +=
        entry.point.y *
        ratio;

      result.z +=
        (entry.point.z || 0) *
        ratio;

      return result;
    },
    {
      x: 0,
      y: 0,
      z: 0
    }
  );
}

function visibilityWeight(
  a,
  b,
  minimumWeight = 0.2
) {
  const values = [
    a?.visibility,
    b?.visibility
  ].filter(
    Number.isFinite
  );

  if (!values.length) {
    return 1;
  }

  return Math.max(
    minimumWeight,
    mean(values)
  );
}

function pairCenter(
  landmarks,
  leftIndex,
  rightIndex
) {
  const left =
    landmarks[leftIndex];

  const right =
    landmarks[rightIndex];

  if (
    !coordinatesValid(left) ||
    !coordinatesValid(right)
  ) {
    return null;
  }

  return {
    point:
      midpoint(
        left,
        right
      ),

    weight:
      visibilityWeight(
        left,
        right
      )
  };
}

function getStableHeadCenter(
  landmarks
) {
  /*
    All of these are symmetric left/right pairs.

    When you turn your head:
      - one side moves toward the camera
      - the other moves away

    Taking their midpoint estimates the center
    of the head instead of following the nose.

    This makes looking left/right much less
    likely to affect posture scoring.
  */

  const earCenter =
    pairCenter(
      landmarks,
      LANDMARK.LEFT_EAR,
      LANDMARK.RIGHT_EAR
    );

  const outerEyeCenter =
    pairCenter(
      landmarks,
      LANDMARK.LEFT_EYE_OUTER,
      LANDMARK.RIGHT_EYE_OUTER
    );

  const eyeCenter =
    pairCenter(
      landmarks,
      LANDMARK.LEFT_EYE,
      LANDMARK.RIGHT_EYE
    );

  const center =
    weightedAverage([
      earCenter
        ? {
            point:
              earCenter.point,

            weight:
              earCenter.weight *
              1.3
          }
        : null,

      outerEyeCenter
        ? {
            point:
              outerEyeCenter.point,

            weight:
              outerEyeCenter.weight
          }
        : null,

      eyeCenter
        ? {
            point:
              eyeCenter.point,

            weight:
              eyeCenter.weight *
              0.8
          }
        : null
    ]);

  if (center) {
    return center;
  }

  const nose =
    landmarks[
      LANDMARK.NOSE
    ];

  if (
    coordinatesValid(nose)
  ) {
    return {
      x: nose.x,
      y: nose.y,
      z: nose.z || 0
    };
  }

  return null;
}

function getWorldPairCenter(
  landmarks,
  leftIndex,
  rightIndex
) {
  const left =
    landmarks[leftIndex];

  const right =
    landmarks[rightIndex];

  if (
    !worldCoordinatesValid(
      left
    ) ||
    !worldCoordinatesValid(
      right
    )
  ) {
    return null;
  }

  return midpoint(
    left,
    right
  );
}

function getStableWorldHeadCenter(
  world
) {
  const earCenter =
    getWorldPairCenter(
      world,
      LANDMARK.LEFT_EAR,
      LANDMARK.RIGHT_EAR
    );

  const eyeCenter =
    getWorldPairCenter(
      world,
      LANDMARK.LEFT_EYE,
      LANDMARK.RIGHT_EYE
    );

  const outerEyeCenter =
    getWorldPairCenter(
      world,
      LANDMARK.LEFT_EYE_OUTER,
      LANDMARK.RIGHT_EYE_OUTER
    );

  const usable =
    [
      {
        point:
          earCenter,
        weight:
          1.3
      },

      {
        point:
          outerEyeCenter,
        weight:
          1
      },

      {
        point:
          eyeCenter,
        weight:
          0.8
      }
    ].filter(
      entry =>
        worldCoordinatesValid(
          entry.point
        )
    );

  if (!usable.length) {
    const nose =
      world[
        LANDMARK.NOSE
      ];

    return worldCoordinatesValid(
      nose
    )
      ? nose
      : null;
  }

  const totalWeight =
    usable.reduce(
      (sum, entry) =>
        sum +
        entry.weight,
      0
    );

  return usable.reduce(
    (result, entry) => {
      const ratio =
        entry.weight /
        totalWeight;

      result.x +=
        entry.point.x *
        ratio;

      result.y +=
        entry.point.y *
        ratio;

      result.z +=
        entry.point.z *
        ratio;

      return result;
    },
    {
      x: 0,
      y: 0,
      z: 0
    }
  );
}

function estimateYawAmount(
  world
) {
  /*
    0 = roughly facing camera
    1 = strongly turned sideways

    This is NOT a posture penalty.

    We only use it to loosen horizontal
    and depth tolerances while the user
    is looking left or right.
  */

  if (!world?.length) {
    return 0;
  }

  const leftEar =
    world[
      LANDMARK.LEFT_EAR
    ];

  const rightEar =
    world[
      LANDMARK.RIGHT_EAR
    ];

  if (
    !worldCoordinatesValid(
      leftEar
    ) ||
    !worldCoordinatesValid(
      rightEar
    )
  ) {
    return 0;
  }

  const earDistance =
    distance3D(
      leftEar,
      rightEar
    );

  if (
    earDistance <
    0.01
  ) {
    return 0;
  }

  const depthDifference =
    Math.abs(
      leftEar.z -
      rightEar.z
    );

  return clamp(
    depthDifference /
      earDistance,
    0,
    1
  );
}

function median(values) {
  const sorted =
    [...values].sort(
      (a, b) =>
        a - b
    );

  const middle =
    Math.floor(
      sorted.length /
      2
    );

  if (
    sorted.length %
    2
  ) {
    return sorted[
      middle
    ];
  }

  return (
    sorted[
      middle - 1
    ] +
    sorted[
      middle
    ]
  ) / 2;
}

function medianAbsoluteDeviation(
  values,
  center
) {
  return median(
    values.map(
      value =>
        Math.abs(
          value -
          center
        )
    )
  );
}

export function extractPostureMetrics(
  pose
) {
  if (
    !pose
      ?.landmarks
      ?.length
  ) {
    return null;
  }

  const landmarks =
    pose.landmarks;

  const leftShoulder =
    landmarks[
      LANDMARK
        .LEFT_SHOULDER
    ];

  const rightShoulder =
    landmarks[
      LANDMARK
        .RIGHT_SHOULDER
    ];

  if (
    !coordinatesValid(
      leftShoulder
    ) ||
    !coordinatesValid(
      rightShoulder
    )
  ) {
    return null;
  }

  const head =
    getStableHeadCenter(
      landmarks
    );

  if (!head) {
    return null;
  }

  const shoulderMid =
    midpoint(
      leftShoulder,
      rightShoulder
    );

  const shoulderWidth =
    distance2D(
      leftShoulder,
      rightShoulder
    );

  if (
    shoulderWidth <
    0.025
  ) {
    return null;
  }

  /*
    Most important signal.

    Smaller value = head dropped
    closer toward the shoulders.
  */

  const headHeight =
    (
      shoulderMid.y -
      head.y
    ) /
    shoulderWidth;

  /*
    Horizontal center of the head.

    This is deliberately low-weight
    because people should be free to
    look around.
  */

  const headLateral =
    (
      head.x -
      shoulderMid.x
    ) /
    shoulderWidth;

  /*
    General distance between the
    center of the head and the
    shoulder midpoint.
  */

  const headDistance =
    distance2D(
      head,
      shoulderMid
    ) /
    shoulderWidth;

  let headForward =
    null;

  let yawAmount =
    0;

  if (
    pose
      .worldLandmarks
      ?.length
  ) {
    const world =
      pose.worldLandmarks;

    yawAmount =
      estimateYawAmount(
        world
      );

    const worldLeftShoulder =
      world[
        LANDMARK
          .LEFT_SHOULDER
      ];

    const worldRightShoulder =
      world[
        LANDMARK
          .RIGHT_SHOULDER
      ];

    if (
      worldCoordinatesValid(
        worldLeftShoulder
      ) &&
      worldCoordinatesValid(
        worldRightShoulder
      )
    ) {
      const worldShoulderMid =
        midpoint(
          worldLeftShoulder,
          worldRightShoulder
        );

      const worldShoulderWidth =
        distance3D(
          worldLeftShoulder,
          worldRightShoulder
        );

      const worldHead =
        getStableWorldHeadCenter(
          world
        );

      if (
        worldHead &&
        worldShoulderWidth >
          0.08
      ) {
        headForward =
          (
            worldShoulderMid.z -
            worldHead.z
          ) /
          worldShoulderWidth;
      }
    }
  }

  const qualityValues =
    [
      leftShoulder.visibility,
      rightShoulder.visibility,

      landmarks[
        LANDMARK.LEFT_EAR
      ]?.visibility,

      landmarks[
        LANDMARK.RIGHT_EAR
      ]?.visibility,

      landmarks[
        LANDMARK.LEFT_EYE
      ]?.visibility,

      landmarks[
        LANDMARK.RIGHT_EYE
      ]?.visibility
    ].filter(
      Number.isFinite
    );

  const quality =
    qualityValues.length
      ? mean(
          qualityValues
        )
      : 1;

  return {
    headHeight,
    headLateral,
    headForward,
    headDistance,
    yawAmount,
    quality
  };
}

export function createBaseline(
  samples
) {
  const usable =
    samples.filter(
      Boolean
    );

  if (
    usable.length <
    8
  ) {
    throw new Error(
      "Not enough stable posture samples were captured."
    );
  }

  const baseline = {
    sampleCount:
      usable.length,

    values: {},

    spread: {}
  };

  for (
    const key
    of METRIC_KEYS
  ) {
    const values =
      usable
        .map(
          sample =>
            sample[key]
        )
        .filter(
          Number.isFinite
        );

    if (
      !values.length
    ) {
      baseline
        .values[key] =
        null;

      baseline
        .spread[key] =
        0;

      continue;
    }

    const center =
      median(
        values
      );

    baseline
      .values[key] =
      center;

    baseline
      .spread[key] =
      medianAbsoluteDeviation(
        values,
        center
      );
  }

  baseline.averageQuality =
    mean(
      usable.map(
        sample =>
          Number.isFinite(
            sample.quality
          )
            ? sample.quality
            : 1
      )
    );

  return baseline;
}

function sensitivityScale(
  sensitivity
) {
  const normalized =
    clamp(
      Number(
        sensitivity
      ) || 80,
      0,
      100
    ) /
    100;

  return (
    1.35 -
    normalized *
    0.7
  );
}

function metricDeviation(
  key,
  current,
  baseline
) {
  if (
    !Number.isFinite(
      current
    ) ||
    !Number.isFinite(
      baseline
    )
  ) {
    return null;
  }

  switch (key) {
    /*
      Only downward movement
      hurts head-height score.

      Raising your head slightly
      is not considered bad.
    */

    case "headHeight":
      return Math.max(
        0,
        baseline -
        current
      );

    /*
      Only getting closer to the
      shoulders is penalized.
    */

    case "headDistance":
      return Math.max(
        0,
        baseline -
        current
      );

    /*
      Forward movement is penalized.
    */

    case "headForward":
      return Math.max(
        0,
        current -
        baseline
      );

    /*
      Horizontal movement is
      symmetric but has a large
      tolerance and small weight.
    */

    case "headLateral":
      return Math.abs(
        current -
        baseline
      );

    default:
      return Math.abs(
        current -
        baseline
      );
  }
}

export function evaluatePosture(
  metrics,
  baseline,
  sensitivity = 80
) {
  if (
    !metrics ||
    !baseline?.values
  ) {
    return {
      status:
        "unknown",

      score:
        null,

      reason:
        "Tracking unavailable",

      components: {},

      deviations: {}
    };
  }

  const scale =
    sensitivityScale(
      sensitivity
    );

  const yaw =
    clamp(
      metrics
        .yawAmount ||
        0,
      0,
      1
    );

  const components = {};
  const deviations = {};

  let weightedSeverity =
    0;

  let weightSum =
    0;

  let maxSeverity =
    0;

  let topKey =
    null;

  for (
    const key
    of METRIC_KEYS
  ) {
    const baselineValue =
      baseline
        .values[key];

    const currentValue =
      metrics[key];

    if (
      !Number.isFinite(
        baselineValue
      ) ||
      !Number.isFinite(
        currentValue
      )
    ) {
      continue;
    }

    const deviation =
      metricDeviation(
        key,
        currentValue,
        baselineValue
      );

    const noiseFloor =
      (
        baseline
          .spread
          ?.[key] ||
        0
      ) *
      3.5;

    let yawAllowance =
      1;

    /*
      Looking sideways can make
      MediaPipe's x and z estimates
      wobble slightly.

      We automatically become more
      forgiving for those particular
      measurements as yaw increases.

      Head HEIGHT does not get this
      extra allowance, so slouching
      downward is still caught.
    */

    if (
      key ===
      "headLateral"
    ) {
      yawAllowance =
        1 +
        yaw *
        2.2;
    }

    if (
      key ===
      "headForward"
    ) {
      yawAllowance =
        1 +
        yaw *
        0.8;
    }

    if (
      key ===
      "headDistance"
    ) {
      yawAllowance =
        1 +
        yaw *
        0.6;
    }

    const tolerance =
      Math.max(
        BASE_TOLERANCES[
          key
        ] *
          scale *
          yawAllowance,

        noiseFloor
      );

    const severity =
      tolerance > 0
        ? Math.max(
            0,
            deviation /
            tolerance
          )
        : 0;

    deviations[key] = {
      value:
        deviation,

      tolerance,

      severity
    };

    components[key] =
      clamp(
        Math.round(
          100 -
          severity *
          58
        ),
        0,
        100
      );

    weightedSeverity +=
      severity *
      WEIGHTS[key];

    weightSum +=
      WEIGHTS[key];

    if (
      severity >
      maxSeverity
    ) {
      maxSeverity =
        severity;

      topKey =
        key;
    }
  }

  const normalizedSeverity =
    weightSum > 0
      ? weightedSeverity /
        weightSum
      : 0;

  const score =
    clamp(
      Math.round(
        100 -
        normalizedSeverity *
        46 -
        Math.max(
          0,
          maxSeverity -
          1
        ) *
        9
      ),
      0,
      100
    );

  let status =
    "good";

  if (
    score < 74 ||
    normalizedSeverity >=
      0.78 ||
    maxSeverity >=
      1.3
  ) {
    status =
      "bad";
  } else if (
    score < 90 ||
    normalizedSeverity >=
      0.34 ||
    maxSeverity >=
      0.7
  ) {
    status =
      "warning";
  }

  return {
    status,

    score,

    reason:
      topKey &&
      maxSeverity >=
        0.7
        ? LABELS[
            topKey
          ]
        : "Aligned with baseline",

    topMetric:
      topKey,

    severity:
      normalizedSeverity,

    maxSeverity,

    components,

    deviations,

    yawAmount:
      yaw,

    quality:
      metrics.quality
  };
}

export class PostureSmoother {
  constructor(
    alpha = 0.28
  ) {
    this.alpha =
      alpha;

    this.values =
      null;
  }

  reset() {
    this.values =
      null;
  }

  update(metrics) {
    if (!metrics) {
      return null;
    }

    if (
      !this.values
    ) {
      this.values = {
        ...metrics
      };

      return {
        ...this.values
      };
    }

    for (
      const [
        key,
        value
      ]
      of Object.entries(
        metrics
      )
    ) {
      if (
        !Number.isFinite(
          value
        )
      ) {
        continue;
      }

      if (
        !Number.isFinite(
          this.values[
            key
          ]
        )
      ) {
        this.values[
          key
        ] =
          value;

        continue;
      }

      this.values[
        key
      ] =
        this.alpha *
          value +
        (
          1 -
          this.alpha
        ) *
          this.values[
            key
          ];
    }

    return {
      ...this.values
    };
  }
}