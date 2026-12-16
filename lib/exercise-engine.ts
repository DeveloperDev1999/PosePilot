// Pure measurement logic. No React, no DOM — runnable under plain `node`.

/** World landmarks are metres from the hip centre (y points down); z is optional so 2D still works. */
export type Landmark = { x: number; y: number; z?: number; visibility?: number };
export type Segment = [number, number];

export type Check = {
  id: string;
  label: string;
  /** What to say when this check fails. Short, spoken aloud. */
  fix: string;
  measure: (lm: Landmark[]) => number;
  min?: number;
  max?: number;
  segments: Segment[] | ((lm: Landmark[]) => Segment[]);
  /** Landmarks this check needs. If any is out of view the check is skipped, not failed. */
  needs?: readonly number[];
};

export type CheckResult = {
  id: string;
  label: string;
  value: number;
  ok: boolean;
  fix: string;
  segments: Segment[];
};

// MediaPipe Pose landmark indices
export const L = {
  nose: 0,
  lShoulder: 11, rShoulder: 12,
  lElbow: 13, rElbow: 14,
  lWrist: 15, rWrist: 16,
  lHip: 23, rHip: 24,
  lKnee: 25, rKnee: 26,
  lAnkle: 27, rAnkle: 28,
} as const;

/**
 * Angle ABC in degrees, 0–180. Uses depth when both rays have it, so the angle stays true
 * when the limb points toward or away from the camera instead of across it.
 */
export function angle(a: Landmark, b: Landmark, c: Landmark) {
  const u = [a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0)];
  const v = [c.x - b.x, c.y - b.y, (c.z ?? 0) - (b.z ?? 0)];
  const nu = Math.hypot(u[0], u[1], u[2]);
  const nv = Math.hypot(v[0], v[1], v[2]);
  if (!nu || !nv) return 0;
  const cos = (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (nu * nv);
  return (Math.acos(Math.min(1, Math.max(-1, cos))) * 180) / Math.PI;
}

export const mid = (a: Landmark, b: Landmark): Landmark => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
  z: ((a.z ?? 0) + (b.z ?? 0)) / 2,
  visibility: Math.min(a.visibility ?? 1, b.visibility ?? 1),
});

/** Trunk tilt from vertical, degrees (0 = upright). Works front-on and side-on. */
export function trunkLean(lm: Landmark[]) {
  const s = mid(lm[L.lShoulder], lm[L.rShoulder]);
  const h = mid(lm[L.lHip], lm[L.rHip]);
  // angle between hip→shoulder and straight up
  return angle(s, h, { x: h.x, y: h.y - 1, z: h.z });
}

export function isVisible(lm: Landmark[], indices: readonly number[], min = 0.5) {
  return indices.every((i) => lm[i] && (lm[i].visibility ?? 1) >= min);
}

/** The side (left/right chain) the camera sees better. Side-on exercises only see one leg well. */
export function betterSide(lm: Landmark[]) {
  const v = (i: number) => lm[i]?.visibility ?? 0;
  const left = v(L.lHip) + v(L.lKnee) + v(L.lAnkle);
  const right = v(L.rHip) + v(L.rKnee) + v(L.rAnkle);
  return left >= right ? "l" : "r";
}

export function runChecks(checks: Check[], lm: Landmark[]): CheckResult[] {
  return checks.filter((c) => !c.needs || isVisible(lm, c.needs)).map((c) => {
    const value = c.measure(lm);
    const ok = (c.min === undefined || value >= c.min) && (c.max === undefined || value <= c.max);
    return {
      id: c.id,
      label: c.label,
      value,
      ok,
      fix: c.fix,
      segments: typeof c.segments === "function" ? c.segments(lm) : c.segments,
    };
  });
}

export type RepEvent = "rep" | "partial" | null;

/**
 * Rep counter with hysteresis. A rep counts the moment the metric reaches `active`
 * after having dropped to `rest` — so jitter around one threshold never double-counts.
 * A movement that clearly started but returned to rest without reaching `active` is a "partial".
 */
export function createRepCounter(rest: number, active: number) {
  let armed = false;
  let peak = -Infinity;
  let reps = 0;
  const started = rest + (active - rest) * 0.35;
  return {
    update(value: number): RepEvent {
      if (armed) peak = Math.max(peak, value);
      if (armed && value >= active) {
        armed = false;
        reps += 1;
        return "rep";
      }
      if (value <= rest) {
        const partial = armed && peak >= started;
        armed = true;
        peak = -Infinity;
        if (partial) return "partial";
      }
      return null;
    },
    get reps() {
      return reps;
    },
  };
}

/** Exponential smoothing; MediaPipe angles jitter a few degrees frame to frame. */
export function createSmoother(alpha = 0.35) {
  let v: number | null = null;
  return (x: number) => (v = v === null ? x : v + alpha * (x - v));
}

/**
 * Debounces check results: a check only flips after `frames` consecutive frames agree,
 * so one noisy frame never flashes a red cue.
 */
export function createCheckStabilizer(frames = 6) {
  const state = new Map<string, { ok: boolean; streak: number }>();
  return (results: CheckResult[]) =>
    results.map((r) => {
      const s = state.get(r.id) ?? { ok: r.ok, streak: 0 };
      if (r.ok === s.ok) s.streak = 0;
      else if (++s.streak >= frames) {
        s.ok = r.ok;
        s.streak = 0;
      }
      state.set(r.id, s);
      return { ...r, ok: s.ok };
    });
}

const PART_NAMES: [string, number[]][] = [
  ["shoulders", [L.lShoulder, L.rShoulder]],
  ["elbows", [L.lElbow, L.rElbow]],
  ["hands", [L.lWrist, L.rWrist]],
  ["hips", [L.lHip, L.rHip]],
  ["knees", [L.lKnee, L.rKnee]],
  ["ankles", [L.lAnkle, L.rAnkle]],
];

/** Plain-language names of required body parts the camera can't see. */
export function missingParts(lm: Landmark[] | null, indices: readonly number[], min = 0.5) {
  return PART_NAMES.filter(([, idx]) => idx.some((i) => indices.includes(i) && !(lm?.[i] && (lm[i].visibility ?? 1) >= min))).map(
    ([name]) => name
  );
}

export type SessionSummary = {
  formScore: number;
  reps: number;
  peak: number | null;
  holdSeconds: number;
  checks: { id: string; label: string; accuracy: number }[];
  framesInView: number;
};

/** Accumulates every evaluated frame so the saved score reflects the whole session, not the last frame. */
export function createSessionTracker(rest?: number, active?: number) {
  const counter = rest !== undefined && active !== undefined ? createRepCounter(rest, active) : null;
  const tally = new Map<string, { label: string; ok: number; n: number }>();
  let frames = 0;
  let scoreSum = 0;
  let peak: number | null = null;
  let holdMs = 0;
  let lastAt: number | null = null;

  return {
    /** Returns "rep" when this frame completed a rep, "partial" for a short rep. */
    add(results: CheckResult[], metric: number | null, now: number): RepEvent {
      frames += 1;
      const passed = results.filter((r) => r.ok).length;
      scoreSum += results.length ? passed / results.length : 1;
      for (const r of results) {
        const t = tally.get(r.id) ?? { label: r.label, ok: 0, n: 0 };
        t.n += 1;
        t.ok += Number(r.ok);
        tally.set(r.id, t);
      }
      // ponytail: hold time only accrues between consecutive in-view frames, gaps >0.5s are dropped
      if (passed === results.length && lastAt !== null && now - lastAt < 500) holdMs += now - lastAt;
      lastAt = passed === results.length ? now : null;

      if (metric === null) return null;
      peak = peak === null ? metric : Math.max(peak, metric);
      return counter ? counter.update(metric) : null;
    },
    /** Call when the body leaves frame so a hold is not bridged across the gap. */
    lost() {
      lastAt = null;
    },
    summary(): SessionSummary {
      return {
        formScore: frames ? Math.round((scoreSum / frames) * 100) : 0,
        reps: counter?.reps ?? 0,
        peak: peak === null ? null : Math.round(peak),
        holdSeconds: Math.floor(holdMs / 1000),
        checks: Array.from(tally, ([id, t]) => ({ id, label: t.label, accuracy: Math.round((t.ok / t.n) * 100) })),
        framesInView: frames,
      };
    },
  };
}

/**
 * One Euro filter (Casiez et al., CHI 2012): an adaptive low-pass filter. Slow movement gets heavy
 * smoothing (kills jitter at rest), fast movement gets a higher cutoff (little lag mid-rep).
 * One filter instance per coordinate; `createLandmarkFilter` wraps a whole skeleton.
 */
export function createOneEuro(minCutoff = 1.2, beta = 0.4, dCutoff = 1) {
  let x: number | null = null;
  let dx = 0;
  let last = 0;
  const alpha = (cutoff: number, dt: number) => 1 / (1 + 1 / (2 * Math.PI * cutoff * dt));
  return (value: number, tMs: number) => {
    if (x === null) {
      x = value;
      last = tMs;
      return value;
    }
    const dt = Math.max((tMs - last) / 1000, 1e-3);
    last = tMs;
    const rawDx = (value - x) / dt;
    dx += alpha(dCutoff, dt) * (rawDx - dx);
    const cutoff = minCutoff + beta * Math.abs(dx);
    x += alpha(cutoff, dt) * (value - x);
    return x;
  };
}

export function createLandmarkFilter(minCutoff?: number, beta?: number) {
  const filters: ReturnType<typeof createOneEuro>[][] = [];
  return (lm: Landmark[], tMs: number): Landmark[] =>
    lm.map((p, i) => {
      const f = (filters[i] ??= [createOneEuro(minCutoff, beta), createOneEuro(minCutoff, beta), createOneEuro(minCutoff, beta)]);
      return { x: f[0](p.x, tMs), y: f[1](p.y, tMs), z: p.z === undefined ? undefined : f[2](p.z, tMs), visibility: p.visibility };
    });
}

/** Linear resample of a trace (frames × features) to `n` frames, so reps of any speed compare. */
export function resample(trace: number[][], n = 32): number[][] {
  if (!trace.length) return [];
  return Array.from({ length: n }, (_, i) => {
    const pos = (i / (n - 1)) * (trace.length - 1);
    const lo = Math.floor(pos);
    const hi = Math.min(lo + 1, trace.length - 1);
    const f = pos - lo;
    return trace[lo].map((v, k) => v + (trace[hi][k] - v) * f);
  });
}

/**
 * Dynamic time warping between two joint-angle traces: the average angle difference (degrees)
 * along the best alignment. Tolerates a patient moving faster or slower than the demo.
 * Sakoe-Chiba band keeps it O(n·w); NaN features (joint out of view) are ignored.
 */
export function dtwDistance(a: number[][], b: number[][], band = 6): number {
  const n = a.length;
  const m = b.length;
  if (!n || !m) return Infinity;
  const frameDist = (x: number[], y: number[]) => {
    let sum = 0;
    let k = 0;
    for (let i = 0; i < x.length; i++) {
      // gaps are NaN in memory but null once stored as JSON (localStorage, share links)
      if (!Number.isFinite(x[i]) || !Number.isFinite(y[i])) continue;
      sum += Math.abs(x[i] - y[i]);
      k++;
    }
    return k ? sum / k : 0;
  };
  const w = Math.max(band, Math.abs(n - m));
  const D = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(Infinity));
  const L = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  D[0][0] = 0;
  for (let i = 1; i <= n; i++) {
    for (let j = Math.max(1, i - w); j <= Math.min(m, i + w); j++) {
      const c = frameDist(a[i - 1], b[j - 1]);
      const opts: [number, number][] = [
        [D[i - 1][j - 1], L[i - 1][j - 1]],
        [D[i - 1][j], L[i - 1][j]],
        [D[i][j - 1], L[i][j - 1]],
      ];
      const [best, len] = opts.reduce((x, y) => (y[0] < x[0] ? y : x));
      D[i][j] = best + c;
      L[i][j] = len + 1;
    }
  }
  return D[n][m] / L[n][m];
}

/** 0–100: how closely a rep follows the reference. 0° average gap = 100, 25°+ = 0. */
export const matchScore = (distance: number) => Math.round(Math.max(0, Math.min(100, 100 - distance * 4)));
