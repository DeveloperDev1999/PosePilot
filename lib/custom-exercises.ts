"use client";

// Teach-by-demonstration: turn one recorded demo (a physio doing 2–3 good reps) into a full
// exercise definition — rep thresholds, form checks, a plate figure and a reference rep for
// DTW scoring. No training set needed; works for any movement the camera can see.

import {
  L,
  angle,
  createRepCounter,
  createSmoother,
  isVisible,
  resample,
  trunkLean,
  type Check,
  type Landmark,
  type Segment,
} from "@/lib/exercise-engine";
import { exercises, isExerciseKey, type Exercise, type FigurePose } from "@/lib/exercises";
import { useMemo, useSyncExternalStore } from "react";

const STORE = "posepilot.custom-exercises";

type Joint = {
  id: string;
  label: string;
  needs: number[];
  measure: (lm: Landmark[]) => number;
  segments: Segment[];
  arc: [keyof FigurePose, keyof FigurePose, keyof FigurePose];
  pair?: string;
};

// Shoulder angles are taken against vertical so they work with only the upper body in view.
const shoulder = (s: number, e: number) => (lm: Landmark[]) => angle(lm[e], lm[s], { x: lm[s].x, y: lm[s].y + 1 });

export const JOINTS: Joint[] = [
  { id: "l-shoulder", label: "Left shoulder", needs: [L.lShoulder, L.lElbow], measure: shoulder(L.lShoulder, L.lElbow), segments: [[L.lShoulder, L.lElbow]], arc: ["lh", "ls", "le"], pair: "r-shoulder" },
  { id: "r-shoulder", label: "Right shoulder", needs: [L.rShoulder, L.rElbow], measure: shoulder(L.rShoulder, L.rElbow), segments: [[L.rShoulder, L.rElbow]], arc: ["rh", "rs", "re"], pair: "l-shoulder" },
  { id: "l-elbow", label: "Left elbow", needs: [L.lShoulder, L.lElbow, L.lWrist], measure: (lm) => angle(lm[L.lShoulder], lm[L.lElbow], lm[L.lWrist]), segments: [[L.lShoulder, L.lElbow], [L.lElbow, L.lWrist]], arc: ["ls", "le", "lw"], pair: "r-elbow" },
  { id: "r-elbow", label: "Right elbow", needs: [L.rShoulder, L.rElbow, L.rWrist], measure: (lm) => angle(lm[L.rShoulder], lm[L.rElbow], lm[L.rWrist]), segments: [[L.rShoulder, L.rElbow], [L.rElbow, L.rWrist]], arc: ["rs", "re", "rw"], pair: "l-elbow" },
  { id: "l-hip", label: "Left hip", needs: [L.lShoulder, L.lHip, L.lKnee], measure: (lm) => angle(lm[L.lShoulder], lm[L.lHip], lm[L.lKnee]), segments: [[L.lShoulder, L.lHip], [L.lHip, L.lKnee]], arc: ["ls", "lh", "lk"], pair: "r-hip" },
  { id: "r-hip", label: "Right hip", needs: [L.rShoulder, L.rHip, L.rKnee], measure: (lm) => angle(lm[L.rShoulder], lm[L.rHip], lm[L.rKnee]), segments: [[L.rShoulder, L.rHip], [L.rHip, L.rKnee]], arc: ["rs", "rh", "rk"], pair: "l-hip" },
  { id: "l-knee", label: "Left knee", needs: [L.lHip, L.lKnee, L.lAnkle], measure: (lm) => angle(lm[L.lHip], lm[L.lKnee], lm[L.lAnkle]), segments: [[L.lHip, L.lKnee], [L.lKnee, L.lAnkle]], arc: ["lh", "lk", "la"], pair: "r-knee" },
  { id: "r-knee", label: "Right knee", needs: [L.rHip, L.rKnee, L.rAnkle], measure: (lm) => angle(lm[L.rHip], lm[L.rKnee], lm[L.rAnkle]), segments: [[L.rHip, L.rKnee], [L.rKnee, L.rAnkle]], arc: ["rh", "rk", "ra"], pair: "l-knee" },
  { id: "trunk", label: "Trunk", needs: [L.lShoulder, L.rShoulder, L.lHip, L.rHip], measure: trunkLean, segments: [[L.lShoulder, L.lHip], [L.rShoulder, L.rHip]], arc: ["ls", "lh", "lk"] },
];
const jointById = new Map(JOINTS.map((j) => [j.id, j]));

/** Plain data, safe for localStorage. */
export type CustomDef = {
  key: string;
  name: string;
  area: string;
  target: number;
  createdAt: string;
  primary: { joint: string; pair?: string; invert: boolean; rest: number; active: number; lo: number; hi: number };
  holds: { joint: string; min: number; max: number }[];
  reference: number[][];
  traceJoints: string[];
  figure: Exercise["figure"];
  demoReps: number;
};

export type DemoFrame = { t: number; lm: Landmark[] };

const pct = (xs: number[], p: number) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.round((p / 100) * (s.length - 1))))];
};

const FIG_MAP: Record<keyof FigurePose, number> = {
  head: 0, ls: L.lShoulder, rs: L.rShoulder, le: L.lElbow, re: L.rElbow, lw: L.lWrist, rw: L.rWrist,
  lh: L.lHip, rh: L.rHip, lk: L.lKnee, rk: L.rKnee, la: L.lAnkle, ra: L.rAnkle,
};

/** Fit two recorded poses into the 100×100 plate, feet on the ground line. */
function toFigure(a: Landmark[], b: Landmark[]): { from: FigurePose; to: FigurePose } {
  const pts = [a, b].flatMap((lm) => Object.values(FIG_MAP).map((i) => lm[i]));
  const minX = Math.min(...pts.map((p) => p.x));
  const maxX = Math.max(...pts.map((p) => p.x));
  const minY = Math.min(...pts.map((p) => p.y));
  const maxY = Math.max(...pts.map((p) => p.y));
  const s = 72 / Math.max(maxX - minX, maxY - minY, 1e-6);
  const cx = (minX + maxX) / 2;
  const map = (lm: Landmark[]) =>
    Object.fromEntries(
      Object.entries(FIG_MAP).map(([k, i]) => [k, [50 + (lm[i].x - cx) * s, 88 - (maxY - lm[i].y) * s] as [number, number]])
    ) as FigurePose;
  return { from: map(a), to: map(b) };
}

/** Analyse a demo recording. Returns a definition, or a plain-language reason it couldn't. */
const MIN_SEEN = 0.4;
const MIN_RANGE = 15;

type JointStat = { j: Joint; seen: number; range: number };

/** Say what the camera actually saw, so "record again" comes with a reason. */
export function explainNoMovement(all: JointStat[]): string {
  const byRange = (xs: JointStat[]) => [...xs].sort((a, b) => b.range - a.range)[0];
  // A joint that kept dropping out of the picture: we only saw part of its movement, so its range reads small.
  // (We're already failing here, so missing for more than 15% of the demo is the likelier explanation.)
  const lost = byRange(all.filter((s) => s.seen > 0.05 && s.seen < 0.85 && s.range >= 5));
  if (lost)
    return `Your ${lost.j.label.toLowerCase()} kept moving out of the picture (in view ${Math.round(lost.seen * 100)}% of the time). Step back or tilt the camera so the whole movement stays in frame, then record again.`;
  const moved = byRange(all.filter((s) => s.seen >= MIN_SEEN));
  if (!moved)
    return "I couldn't see your arms or legs clearly. Step back so your whole upper body is in the picture, with good light in front of you, then record again.";
  return `The biggest movement I saw was your ${moved.j.label.toLowerCase()}, only ${Math.round(moved.range)}°. Move through a bigger range (at least ${MIN_RANGE}°), two or three times, returning fully between reps.`;
}

export function analyseDemo(frames: DemoFrame[], meta: { name: string; area: string; target: number }): CustomDef | { error: string } {
  // ~2 fps is enough to find a rep; slow laptops on the CPU fallback can't do 4
  if (frames.length < 24) return { error: "The camera barely saw you during the recording. Step back so the moving joint is in the picture, then record again." };

  // angle series per joint (NaN where the camera couldn't see that joint)
  const series = new Map<string, number[]>();
  for (const j of JOINTS) series.set(j.id, frames.map((f) => (isVisible(f.lm, j.needs) ? j.measure(f.lm) : NaN)));

  const all = JOINTS.filter((j) => j.id !== "trunk").map((j) => {
    const vals = series.get(j.id)!.filter((v) => !Number.isNaN(v));
    const seen = vals.length / frames.length;
    return { j, seen, lo: vals.length ? pct(vals, 5) : 0, hi: vals.length ? pct(vals, 95) : 0, range: vals.length ? pct(vals, 95) - pct(vals, 5) : 0 };
  });
  // Close to a laptop camera, a raised hand often leaves the top of the picture for part of each rep,
  // so the moving joint only has to be in view for 40% of the demo. Rep counting skips the gaps.
  const stats = all.filter((s) => s.seen >= MIN_SEEN);

  const primaryStat = [...stats].sort((a, b) => b.range - a.range)[0];
  if (!primaryStat || primaryStat.range < MIN_RANGE) return { error: explainNoMovement(all) };

  const pj = primaryStat.j;
  const pairStat = pj.pair ? stats.find((s) => s.j.id === pj.pair && s.range >= primaryStat.range * 0.6) : undefined;

  // which end is "rest": people start AND finish a demo at rest. Using both ends survives one of them being
  // messy (still walking into place after pressing Record, or stopping mid-rep when time runs out).
  const raw = series.get(pj.id)!;
  const edge = Math.max(5, Math.floor(raw.length * 0.15));
  const med = (xs: number[]) => {
    const v = xs.filter((x) => !Number.isNaN(x));
    return v.length ? pct(v, 50) : NaN;
  };
  const ends = [med(raw.slice(0, edge)), med(raw.slice(-edge))].filter((v) => !Number.isNaN(v));
  const pull = (target: number) => ends.reduce((sum, v) => sum + Math.abs(v - target), 0);
  // Stronger signal first: people pause at rest between reps, so rest is the end where the joint sits still.
  const band = primaryStat.range * 0.2;
  const still = (target: number) =>
    raw.filter((v, i) => i > 0 && Math.abs(v - target) <= band && Math.abs(v - raw[i - 1]) <= primaryStat.range * 0.03).length;
  const [atLo, atHi] = [still(primaryStat.lo), still(primaryStat.hi)];
  const invert = atHi > atLo * 1.5 ? true : atLo > atHi * 1.5 ? false : pull(primaryStat.hi) < pull(primaryStat.lo);
  const toMetric = (a: number) => (invert ? 180 - a : a);
  const lo = toMetric(invert ? primaryStat.hi : primaryStat.lo);
  const hi = toMetric(invert ? primaryStat.lo : primaryStat.hi);
  const rest = Math.round(lo + (hi - lo) * 0.3);
  const active = Math.round(lo + (hi - lo) * 0.7);

  // metric per frame (average both sides if the movement is two-sided)
  const pairRaw = pairStat ? series.get(pairStat.j.id)! : null;
  const smooth = createSmoother(0.5);
  const metric = raw.map((v, i) => {
    const a = pairRaw && !Number.isNaN(pairRaw[i]) && !Number.isNaN(v) ? (v + pairRaw[i]) / 2 : v;
    return Number.isNaN(a) ? NaN : smooth(toMetric(a));
  });

  // count reps in the demo and cut out the first full one as the reference
  const counter = createRepCounter(rest, active);
  let repStart = -1;
  let repPeak = -1;
  let refRange: [number, number] | null = null;
  let armedAt = -1;
  metric.forEach((m, i) => {
    if (Number.isNaN(m)) return;
    if (m <= rest) {
      if (repPeak >= 0 && !refRange) refRange = [repStart, i];
      armedAt = i;
    }
    if (counter.update(m) === "rep" && repPeak < 0) {
      repStart = armedAt;
      repPeak = i;
    }
  });
  if (!counter.reps || !refRange) return { error: "I couldn't find a complete rep. Start at rest, move fully, and come all the way back — two or three times." };

  const [r0, r1] = refRange as [number, number];
  const traceJoints = stats.map((s) => s.j.id);
  const reference = resample(
    frames.slice(r0, r1 + 1).map((f) => traceJoints.map((id) => (isVisible(f.lm, jointById.get(id)!.needs) ? jointById.get(id)!.measure(f.lm) : NaN)))
  );

  // joints that barely moved in the demo should stay that way: they become form checks
  const holds = stats
    .filter((s) => s.j.id !== pj.id && s.j.id !== pairStat?.j.id && s.range < 20 && s.seen >= 0.7) // only joints seen reliably
    .sort((a, b) => a.range - b.range)
    .slice(0, 3)
    .map((s) => ({ joint: s.j.id, min: Math.max(0, Math.round(s.lo - 15)), max: Math.min(180, Math.round(s.hi + 15)) }));

  // figure: rest-most and peak frames
  let restI = 0;
  let peakI = 0;
  metric.forEach((m, i) => {
    if (Number.isNaN(m)) return;
    if (Number.isNaN(metric[restI]) || m < metric[restI]) restI = i;
    if (Number.isNaN(metric[peakI]) || m > metric[peakI]) peakI = i;
  });
  const fig = toFigure(frames[restI].lm, frames[peakI].lm);
  const sideOn = Math.abs(frames[restI].lm[L.lShoulder].x - frames[restI].lm[L.rShoulder].x) < 0.12;

  return {
    key: `custom-${Date.now().toString(36)}`,
    name: meta.name.trim() || "My exercise",
    area: meta.area,
    target: meta.target,
    createdAt: new Date().toISOString(),
    primary: { joint: pj.id, pair: pairStat?.j.id, invert, rest, active, lo: Math.round(lo), hi: Math.round(hi) },
    holds,
    reference,
    traceJoints,
    figure: { view: sideOn ? "side" : "front", ...fig, arc: pj.arc },
    demoReps: counter.reps,
  };
}

/** Rebuild a runnable Exercise (with measuring functions) from stored data. */
export function hydrate(d: CustomDef): Exercise {
  const pj = jointById.get(d.primary.joint)!;
  const pair = d.primary.pair ? jointById.get(d.primary.pair) : undefined;
  const toMetric = (a: number) => (d.primary.invert ? 180 - a : a);
  const required = [...new Set([...pj.needs, ...(pair?.needs ?? [])])];

  const checks: Check[] = d.holds.map((h) => {
    const j = jointById.get(h.joint)!;
    return {
      id: `hold-${j.id}`,
      label: `${j.label} steady`,
      fix: `Keep your ${j.label.toLowerCase()} still`,
      measure: j.measure,
      min: h.min,
      max: h.max,
      segments: j.segments,
      needs: j.needs,
    };
  });
  if (pair) {
    checks.push({
      id: "symmetry",
      label: "Both sides together",
      fix: "Move both sides together",
      measure: (lm) => Math.abs(pj.measure(lm) - pair.measure(lm)),
      max: 20,
      segments: [...pj.segments, ...pair.segments],
      needs: required,
    });
  }

  return {
    key: d.key,
    plate: "C",
    name: d.name,
    area: d.area,
    usedFor: `Taught by demonstration · ${pj.label.toLowerCase()} ${d.primary.lo}°–${d.primary.hi}°.`,
    camera: d.figure.view === "side" ? "Side-on to the camera, the same way the demo was recorded." : "Face the camera, the same way the demo was recorded.",
    mode: "reps",
    target: d.target,
    metric: {
      label: pj.label,
      unit: "°",
      rest: d.primary.rest,
      active: d.primary.active,
      partialCue: "A little further, like the demo",
      measure: (lm) => toMetric(pair ? (pj.measure(lm) + pair.measure(lm)) / 2 : pj.measure(lm)),
    },
    startCue: "Get into the starting position from the demo",
    required,
    checks,
    cues: ["Move at the same pace as the demo.", "Go through the full range, then come all the way back.", "Stop if you feel sharp pain."],
    figure: d.figure,
    reference: d.reference,
    trace: (lm) => d.traceJoints.map((id) => {
      const j = jointById.get(id)!;
      return isVisible(lm, j.needs) ? j.measure(lm) : NaN;
    }),
  };
}

// --- storage -------------------------------------------------------------

const listeners = new Set<() => void>();
const readRaw = () => {
  try {
    return localStorage.getItem(STORE) ?? "[]";
  } catch {
    return "[]";
  }
};
const parse = (raw: string): CustomDef[] => {
  try {
    return JSON.parse(raw);
  } catch {
    return [];
  }
};

export function saveCustom(def: CustomDef) {
  localStorage.setItem(STORE, JSON.stringify([...parse(readRaw()).filter((d) => d.key !== def.key), def]));
  listeners.forEach((l) => l());
}

export function deleteCustom(key: string) {
  localStorage.setItem(STORE, JSON.stringify(parse(readRaw()).filter((d) => d.key !== key)));
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  window.addEventListener("storage", l);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", l);
  };
};

/** Taught exercises for this browser. `null` during server render. */
export function useCustomExercises(): CustomDef[] | null {
  const raw = useSyncExternalStore(subscribe, readRaw, () => null);
  return useMemo(() => (raw === null ? null : parse(raw)), [raw]);
}

/** Built-in or taught exercise. `undefined` while loading (server render), `null` if not found. */
export function useExercise(key: string): Exercise | null | undefined {
  const defs = useCustomExercises();
  return useMemo(() => {
    if (isExerciseKey(key)) return exercises[key];
    if (defs === null) return undefined;
    const d = defs.find((x) => x.key === key);
    return d ? hydrate(d) : null;
  }, [defs, key]);
}
