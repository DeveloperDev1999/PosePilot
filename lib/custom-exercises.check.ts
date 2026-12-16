// Self-check for teach-by-demonstration analysis. Run: node lib/custom-exercises.check.ts
import assert from "node:assert/strict";
import * as nodeModule from "node:module";
import { pathToFileURL } from "node:url";

// resolve the app's "@/..." imports to the project root (Next does this via tsconfig paths)
const root = pathToFileURL(process.cwd() + "/").href;
// registerHooks is newer than the installed @types/node
type Next = (spec: string, ctx: unknown) => unknown;
const { registerHooks } = nodeModule as unknown as { registerHooks: (h: { resolve: (spec: string, ctx: unknown, next: Next) => unknown }) => void };
registerHooks({
  resolve: (spec, ctx, next) => {
    if (spec.startsWith("@/")) return next(new URL(spec.slice(2) + ".ts", root).href, ctx);
    // the app imports siblings without an extension ("./exercise-engine")
    if (spec.startsWith(".") && !/\.\w+$/.test(spec)) return next(spec + ".ts", ctx);
    return next(spec, ctx);
  },
});
const { analyseDemo } = await import("./custom-exercises.ts");

type P = { x: number; y: number; visibility: number };
/** Front-on standing body (world coords, metres, y down) with both arms abducted `deg` from the sides. */
function body(deg: number, armVisible = true): P[] {
  const lm: P[] = Array.from({ length: 33 }, () => ({ x: 0, y: 0, visibility: 1 }));
  const r = (deg * Math.PI) / 180;
  const set = (i: number, x: number, y: number, v = 1) => (lm[i] = { x, y, visibility: v });
  set(0, 0, -0.65);
  for (const [s, e, w, h, k, a, dir] of [[11, 13, 15, 23, 25, 27, 1], [12, 14, 16, 24, 26, 28, -1]] as const) {
    set(s, 0.18 * dir, -0.45);
    set(e, 0.18 * dir + Math.sin(r) * 0.28 * dir, -0.45 + Math.cos(r) * 0.28, armVisible ? 1 : 0);
    set(w, 0.18 * dir + Math.sin(r) * 0.55 * dir, -0.45 + Math.cos(r) * 0.55, armVisible ? 1 : 0);
    set(h, 0.1 * dir, 0);
    set(k, 0.1 * dir, 0.45);
    set(a, 0.1 * dir, 0.9);
  }
  return lm;
}
/** 3 reps the way a physio demonstrates: a short pause at rest, then rest → peak → rest. `lead` = frames before. */
const reps = (peak: number, lead: number[] = []) => [
  ...lead,
  ...Array.from({ length: 3 }, () => [
    ...Array(10).fill(0),
    ...Array.from({ length: 30 }, (_, i) => (peak * (1 - Math.cos((2 * Math.PI * i) / 30))) / 2),
  ]).flat(),
  ...Array(10).fill(0),
];
const frames = (angles: number[], visible: (deg: number) => boolean = () => true) => angles.map((d, i) => ({ t: i * 33, lm: body(d, visible(d)) }));
const meta = { name: "Test", area: "Shoulder", target: 10 };

// 1. clean arm raise: learned as both shoulders, rest low
const ok = analyseDemo(frames(reps(120)), meta);
assert.ok(!("error" in ok), "clean demo should be learned");
if (!("error" in ok)) {
  assert.match(ok.primary.joint, /shoulder/);
  assert.ok(ok.primary.pair, "both arms move together");
  assert.ok(ok.primary.rest < ok.primary.active && ok.primary.lo < 15, "rest is the arms-down end");
}

// 2. still walking into place when recording starts (first 25 frames around 70°): rest must still be arms-down
//    (also the case where the person stops mid-rep when time runs out is covered by the dwell rule)
const messy = analyseDemo(frames(reps(120, Array(25).fill(70))), meta);
assert.ok(!("error" in messy) && messy.primary.lo < 15 && !messy.primary.invert, "a messy start must not flip rest and peak");

// 2b. an exercise that rests at the top (e.g. arms start raised, lower and return): learned inverted
const fromTop = analyseDemo(frames(reps(120).map((d) => 120 - d)), meta);
assert.ok(!("error" in fromTop) && fromTop.primary.invert, "rest at the raised end should be learned as rest");

// 3. laptop camera: hands leave the top of the picture above 45° — still learnable (in view ≥ 40%)
const partly = analyseDemo(frames(reps(120), (d) => d < 45), meta);
assert.ok(!("error" in partly), "partly out-of-frame movement should still be learned");

// 4. arm mostly out of frame: the message says so instead of "no movement"
const gone = analyseDemo(frames(reps(120), (d) => d < 18), meta);
assert.ok("error" in gone && /out of the picture/.test(gone.error), `expected out-of-frame message, got: ${"error" in gone ? gone.error : "learned"}`);

// 5. tiny movement: the message names the joint and the range
const tiny = analyseDemo(frames(reps(10)), meta);
assert.ok("error" in tiny && /shoulder, only \d+°/.test(tiny.error), `expected range message, got: ${"error" in tiny ? tiny.error : "learned"}`);

console.log("custom-exercises: all checks passed");
