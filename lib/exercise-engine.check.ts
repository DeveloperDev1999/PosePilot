// Run: node lib/exercise-engine.check.ts   (Node 22.18+ strips types natively)
import assert from "node:assert/strict";
import { angle, createCheckStabilizer, createOneEuro, dtwDistance, matchScore, resample, createRepCounter, createSessionTracker, missingParts, trunkLean, type CheckResult } from "./exercise-engine.ts";

const near = (a: number, b: number, eps = 0.5) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);

// right angle and straight line
near(angle({ x: 0, y: 1 }, { x: 0, y: 0 }, { x: 1, y: 0 }), 90);
near(angle({ x: -1, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 0 }), 180);

// 3D: a right angle that is foreshortened in the image is still 90° with depth
near(angle({ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0.2, y: 0, z: 0.98 }), 90);

// One Euro: holds still values steady and follows a big step quickly
const oe = createOneEuro(1.2, 0.4);
let v = 0;
for (let i = 0; i < 30; i++) v = oe(i % 2 ? 0.01 : -0.01, i * 33);
assert.ok(Math.abs(v) < 0.01, `jitter not damped: ${v}`);
for (let i = 30; i < 45; i++) v = oe(1, i * 33);
assert.ok(v > 0.9, `step not followed: ${v}`);

// trunk lean: shoulders straight above hips = 0
const body = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5 }));
body[11] = { x: 0.45, y: 0.2 }; body[12] = { x: 0.55, y: 0.2 };
body[23] = { x: 0.45, y: 0.6 }; body[24] = { x: 0.55, y: 0.6 };
near(trunkLean(body), 0);

// rep counter: jitter around the active threshold must not double count
const c = createRepCounter(30, 80);
for (const v of [10, 50, 85, 79, 81, 82, 40, 20, 90, 95, 25]) c.update(v);
assert.equal(c.reps, 2);
// never reaching rest first = no rep
const c2 = createRepCounter(30, 80);
for (const v of [90, 95, 85]) c2.update(v);
assert.equal(c2.reps, 0);
// a lift that stops short is reported as partial, tiny wobbles are not
const c3 = createRepCounter(30, 80);
const ev = [10, 60, 20, 35, 20, 85, 20].map((v) => c3.update(v));
assert.deepEqual(ev, [null, null, "partial", null, null, "rep", null]);

// stabilizer: one bad frame does not flip a passing check, six do
const stab = createCheckStabilizer(6);
const okR: CheckResult = { id: "e", label: "E", value: 1, ok: true, fix: "", segments: [] };
stab([okR]);
assert.equal(stab([{ ...okR, ok: false }])[0].ok, true);
let last = true;
for (let i = 0; i < 6; i++) last = stab([{ ...okR, ok: false }])[0].ok;
assert.equal(last, false);

// missing parts are named
const noHips = Array.from({ length: 33 }, () => ({ x: 0, y: 0, visibility: 0.9 }));
noHips[23].visibility = 0.1;
assert.deepEqual(missingParts(noHips, [11, 12, 23, 24]), ["hips"]);

// tracker: score averages all frames, hold accrues only on consecutive good frames
const ok: CheckResult = { id: "a", label: "A", value: 1, ok: true, fix: "", segments: [] };
const bad: CheckResult = { ...ok, ok: false };
const t = createSessionTracker(30, 80);
t.add([ok], 10, 0);
t.add([ok], 85, 100);
t.add([bad], 85, 200);
t.add([ok], 20, 300);
t.add([ok], 90, 400);
const s = t.summary();
assert.equal(s.formScore, 80);
assert.equal(s.reps, 2);
assert.equal(s.peak, 90);
assert.equal(s.checks[0].accuracy, 80);

// DTW: same movement at half speed matches almost perfectly; a different movement does not
const rep = Array.from({ length: 40 }, (_, i) => [20 + 140 * Math.sin((Math.PI * i) / 39), 170]);
const slow = Array.from({ length: 80 }, (_, i) => [20 + 140 * Math.sin((Math.PI * i) / 79), 170]);
const half = Array.from({ length: 40 }, (_, i) => [20 + 60 * Math.sin((Math.PI * i) / 39), 170]);
assert.ok(matchScore(dtwDistance(resample(rep), resample(slow))) >= 95, "slow rep should match");
assert.ok(matchScore(dtwDistance(resample(rep), resample(half))) < 60, "half-range rep should not match");
// a reference that went through JSON has null where a joint was out of view; it must be skipped, not read as 0°
const stored = JSON.parse(JSON.stringify(resample(rep).map(([a]) => [a, NaN]))) as number[][];
assert.ok(matchScore(dtwDistance(resample(slow), stored)) >= 95, "null gaps from storage should be ignored");

console.log("exercise-engine: all checks passed");
