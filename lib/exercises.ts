import { L, angle, betterSide, trunkLean, type Check, type Landmark, type Segment } from "./exercise-engine";

/** Joint positions for the plate illustrations, in a 100×100 box. */
export type FigurePose = Record<
  "head" | "ls" | "rs" | "le" | "re" | "lw" | "rw" | "lh" | "rh" | "lk" | "rk" | "la" | "ra",
  [number, number]
>;

export type Exercise = {
  key: string;
  plate: string;
  name: string;
  area: string;
  /** Who this is usually prescribed for. Plain language, no claims. */
  usedFor: string;
  camera: string;
  mode: "reps" | "hold";
  target: number; // reps, or seconds for holds
  timeLimit?: number; // seconds — timed tests stop themselves
  metric?: {
    label: string;
    unit: "°";
    rest: number;
    active: number;
    /** Spoken when a rep starts but stops short of `active`. */
    partialCue: string;
    measure: (lm: Landmark[]) => number;
  };
  /** Start position, spoken before the countdown. */
  startCue: string;
  required: number[];
  checks: Check[];
  cues: string[];
  figure: {
    view: "front" | "side";
    from: FigurePose;
    to: FigurePose;
    arc: [keyof FigurePose, keyof FigurePose, keyof FigurePose];
    prop?: "chair";
  };
  /** Taught exercises only: the demo rep as joint-angle frames, and how to read the same joints live. */
  reference?: number[][];
  trace?: (lm: Landmark[]) => number[];
};

// Arm angle from straight down (0° = arm by your side, 90° = shoulder height).
// Measured against vertical, not the hip, so it works when only the upper body is on camera.
const abduction = (lm: Landmark[], side: "l" | "r") => {
  const s = side === "l" ? lm[L.lShoulder] : lm[L.rShoulder];
  const e = side === "l" ? lm[L.lElbow] : lm[L.rElbow];
  return angle(e, s, { x: s.x, y: s.y + 1 });
};

const knee = (lm: Landmark[], side: "l" | "r") =>
  side === "l"
    ? angle(lm[L.lHip], lm[L.lKnee], lm[L.lAnkle])
    : angle(lm[L.rHip], lm[L.rKnee], lm[L.rAnkle]);

const legSegments = (side: "l" | "r"): Segment[] =>
  side === "l"
    ? [[L.lHip, L.lKnee], [L.lKnee, L.lAnkle]]
    : [[L.rHip, L.rKnee], [L.rKnee, L.rAnkle]];

const ARMS: Segment[] = [
  [L.lShoulder, L.lElbow], [L.lElbow, L.lWrist],
  [L.rShoulder, L.rElbow], [L.rElbow, L.rWrist],
];
const TRUNK: Segment[] = [
  [L.lShoulder, L.rShoulder], [L.lShoulder, L.lHip], [L.rShoulder, L.rHip], [L.lHip, L.rHip],
];
const ARMS_ONLY = [L.lShoulder, L.rShoulder, L.lElbow, L.rElbow, L.lWrist, L.rWrist];
const HIPS = [L.lShoulder, L.rShoulder, L.lHip, L.rHip];
const UPPER = [...ARMS_ONLY, L.lHip, L.rHip];
const FULL = [...UPPER, L.lKnee, L.rKnee, L.lAnkle, L.rAnkle];

// Shared figure poses
const standFront: FigurePose = {
  head: [50, 13], ls: [41, 26], rs: [59, 26], le: [39, 40], re: [61, 40], lw: [38, 53], rw: [62, 53],
  lh: [44, 53], rh: [56, 53], lk: [44, 70], rk: [56, 70], la: [44, 87], ra: [56, 87],
};

const defs = {
  "shoulder-abduction": {
    key: "shoulder-abduction",
    plate: "01",
    name: "Shoulder Abduction",
    area: "Shoulder",
    usedFor: "Frozen shoulder, rotator cuff recovery, post-surgery mobility.",
    camera: "Face the camera, standing or sitting. Shoulders, elbows and hands in view — a laptop camera at a desk is fine.",
    mode: "reps",
    target: 10,
    metric: {
      label: "Arm lift",
      unit: "°",
      rest: 30, // relaxed arms read 10–25° from vertical
      active: 80,
      partialCue: "A little higher, up to shoulder height",
      measure: (lm) => (abduction(lm, "l") + abduction(lm, "r")) / 2,
    },
    startCue: "Relax your arms down by your sides",
    required: ARMS_ONLY,
    checks: [
      {
        id: "elbows",
        label: "Straight elbows",
        fix: "Keep your elbows straight",
        measure: (lm) =>
          Math.min(angle(lm[L.lShoulder], lm[L.lElbow], lm[L.lWrist]), angle(lm[L.rShoulder], lm[L.rElbow], lm[L.rWrist])),
        min: 145,
        segments: ARMS,
      },
      {
        id: "trunk",
        label: "Upright trunk",
        fix: "Sit or stand tall, don't lean to the side",
        measure: trunkLean,
        max: 10,
        segments: TRUNK,
        needs: HIPS,
      },
      {
        id: "symmetry",
        label: "Even arms",
        fix: "Lift both arms together",
        measure: (lm) => Math.abs(abduction(lm, "l") - abduction(lm, "r")),
        max: 15,
        segments: [[L.lShoulder, L.lElbow], [L.rShoulder, L.rElbow]],
      },
    ],
    cues: [
      "Thumbs pointing up, palms facing forward.",
      "Lift out to the side, up to shoulder height, then lower slowly.",
      "Stop if you feel sharp pain. A stretch is fine.",
    ],
    figure: {
      view: "front",
      from: standFront,
      to: { ...standFront, le: [27, 26], re: [73, 26], lw: [14, 26], rw: [86, 26] },
      arc: ["lh", "ls", "le"],
    },
  },

  "sit-to-stand": {
    key: "sit-to-stand",
    plate: "02",
    name: "30-Second Chair Stand",
    area: "Legs · Balance",
    usedFor: "Strength and fall-risk screening in older adults (CDC STEADI test).",
    camera: "Side-on to the camera, sitting on a firm chair with no arms. Hips, knees and ankles in view.",
    mode: "reps",
    target: 12,
    timeLimit: 30,
    metric: {
      label: "Knee",
      unit: "°",
      rest: 110,
      active: 160,
      partialCue: "Stand all the way up",
      measure: (lm) => knee(lm, betterSide(lm)),
    },
    startCue: "Sit tall, arms crossed on your chest",
    required: [L.lShoulder, L.rShoulder, L.lHip, L.rHip],
    checks: [
      {
        id: "arms",
        label: "Arms crossed",
        fix: "Keep your arms crossed on your chest",
        measure: (lm) => {
          // wrists should sit between shoulder and hip height
          const top = Math.min(lm[L.lShoulder].y, lm[L.rShoulder].y) - 0.05;
          const bottom = Math.max(lm[L.lHip].y, lm[L.rHip].y);
          const inBand = (y: number) => y >= top && y <= bottom;
          return Number(inBand(lm[L.lWrist].y) && inBand(lm[L.rWrist].y));
        },
        min: 1,
        segments: ARMS,
      },
      {
        id: "trunk",
        label: "Chest up",
        fix: "Lift your chest as you stand",
        measure: trunkLean,
        max: 45,
        segments: TRUNK,
      },
    ],
    cues: [
      "Arms crossed, hands on opposite shoulders.",
      "Stand all the way up, then sit all the way down.",
      "As many as you safely can in 30 seconds. Have someone nearby if you are unsteady.",
    ],
    figure: {
      view: "side",
      from: {
        head: [46, 32], ls: [44, 45], rs: [44, 45], le: [53, 53], re: [53, 53], lw: [46, 48], rw: [46, 48],
        lh: [37, 70], rh: [37, 70], lk: [54, 71], rk: [54, 71], la: [54, 88], ra: [54, 88],
      },
      to: {
        head: [53, 15], ls: [52, 28], rs: [52, 28], le: [61, 36], re: [61, 36], lw: [54, 31], rw: [54, 31],
        lh: [53, 54], rh: [53, 54], lk: [54, 71], rk: [54, 71], la: [54, 88], ra: [54, 88],
      },
      arc: ["lh", "lk", "la"],
      prop: "chair",
    },
  },

  "mini-squat": {
    key: "mini-squat",
    plate: "03",
    name: "Mini Squat",
    area: "Knee · Hip",
    usedFor: "Knee osteoarthritis, ACL and knee replacement rehab, general leg strength.",
    camera: "Side-on to the camera, 2–3 m away. Head to feet in view.",
    mode: "reps",
    target: 12,
    metric: {
      label: "Knee bend",
      unit: "°",
      rest: 20,
      active: 55,
      partialCue: "Bend your knees a little more",
      // flexion: 0 = straight leg, higher = deeper
      measure: (lm) => 180 - knee(lm, betterSide(lm)),
    },
    startCue: "Stand tall, feet hip-width apart",
    required: [L.lShoulder, L.rShoulder, L.lHip, L.rHip],
    checks: [
      {
        id: "depth",
        label: "Half-depth only",
        fix: "Not so low, half way is enough",
        measure: (lm) => knee(lm, betterSide(lm)),
        min: 80,
        segments: (lm) => legSegments(betterSide(lm)),
      },
      {
        id: "trunk",
        label: "Chest lifted",
        fix: "Keep your chest up",
        measure: trunkLean,
        max: 45,
        segments: TRUNK,
      },
    ],
    cues: [
      "Feet hip-width apart, weight in your heels.",
      "Sit back as if reaching for a chair, knees over toes.",
      "Go only as low as is comfortable, then drive back up.",
    ],
    figure: {
      view: "side",
      from: {
        head: [49, 14], ls: [48, 27], rs: [48, 27], le: [62, 27], re: [62, 27], lw: [75, 27], rw: [75, 27],
        lh: [48, 54], rh: [48, 54], lk: [49, 71], rk: [49, 71], la: [48, 88], ra: [48, 88],
      },
      to: {
        head: [66, 25], ls: [62, 37], rs: [62, 37], le: [76, 37], re: [76, 37], lw: [89, 37], rw: [89, 37],
        lh: [49, 60], rh: [49, 60], lk: [58, 74], rk: [58, 74], la: [48, 88], ra: [48, 88],
      },
      arc: ["lh", "lk", "la"],
    },
  },

  "warrior-ii": {
    key: "warrior-ii",
    plate: "04",
    name: "Warrior II Hold",
    area: "Hip · Balance",
    usedFor: "Hip strength, balance and posture endurance.",
    camera: "Face the camera, 3 m away. Full body in view, feet wide.",
    mode: "hold",
    target: 30,
    startCue: "Step wide and settle into the pose",
    required: FULL,
    checks: [
      {
        id: "front-knee",
        label: "Front knee bent",
        fix: "Bend your front knee more",
        measure: (lm) => Math.min(knee(lm, "l"), knee(lm, "r")),
        min: 85,
        max: 125,
        segments: (lm) => legSegments(knee(lm, "l") < knee(lm, "r") ? "l" : "r"),
      },
      {
        id: "back-leg",
        label: "Back leg straight",
        fix: "Straighten your back leg",
        measure: (lm) => Math.max(knee(lm, "l"), knee(lm, "r")),
        min: 155,
        segments: (lm) => legSegments(knee(lm, "l") < knee(lm, "r") ? "r" : "l"),
      },
      {
        id: "arms",
        label: "Arms level",
        fix: "Bring your arms to shoulder height",
        measure: (lm) => Math.max(Math.abs(abduction(lm, "l") - 90), Math.abs(abduction(lm, "r") - 90)),
        max: 20,
        segments: ARMS,
      },
      {
        id: "trunk",
        label: "Trunk centred",
        fix: "Keep your body upright over your hips",
        measure: trunkLean,
        max: 12,
        segments: TRUNK,
      },
    ],
    cues: [
      "Step wide. Front foot points forward, back foot turned out.",
      "Bend the front knee over the ankle, back leg long.",
      "Arms reach out at shoulder height. Breathe.",
    ],
    figure: {
      view: "front",
      from: standFront,
      to: {
        head: [50, 23], ls: [41, 36], rs: [59, 36], le: [27, 36], re: [73, 36], lw: [14, 36], rw: [86, 36],
        lh: [44, 63], rh: [56, 63], lk: [34, 76], rk: [76, 70], la: [24, 88], ra: [74, 88],
      },
      arc: ["rh", "rk", "ra"],
    },
  },
} satisfies Record<string, Exercise>;

export type ExerciseKey = keyof typeof defs;
export const exercises: Record<ExerciseKey, Exercise> = defs;
export const exerciseList: Exercise[] = Object.values(exercises);
export const isExerciseKey = (k: string): k is ExerciseKey => k in exercises;
