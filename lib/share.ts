// Share links without a backend: the data is deflated into the URL's #fragment, which browsers never
// send to a server. Anyone holding the link can read it, so the UI says so wherever a link is made.
// ponytail: links are snapshots, not live; the clinician portal on the real backend replaces this.

import { JOINTS, type CustomDef } from "@/lib/custom-exercises";
import type { PracticeSessionRow } from "@/lib/practice-sessions";

export type SharedRow = Omit<PracticeSessionRow, "id" | "status">;
export type ProgressShare = { v: 1; t: "progress"; name: string; at: string; days: number; rows: SharedRow[] };
export type ExerciseShare = { v: 1; t: "exercise"; def: CustomDef };

async function pipe(bytes: Uint8Array<ArrayBuffer>, stream: CompressionStream | DecompressionStream) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
}
const toB64 = (b: Uint8Array) => btoa(Array.from(b, (c) => String.fromCharCode(c)).join("")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

export async function encodeShare(data: ProgressShare | ExerciseShare) {
  return toB64(await pipe(new TextEncoder().encode(JSON.stringify(data)), new CompressionStream("deflate-raw")));
}

/** Accepts a full link or just the fragment. Returns null for anything that isn't a valid PosePilot share. */
export async function decodeShare(input: string): Promise<ProgressShare | ExerciseShare | null> {
  const code = input.trim().split("#").pop()?.trim();
  if (!code || !/^[\w-]+$/.test(code)) return null;
  try {
    const json = JSON.parse(new TextDecoder().decode(await pipe(fromB64(code), new DecompressionStream("deflate-raw"))));
    if (json?.v !== 1) return null;
    if (json.t === "progress" && isProgress(json)) return json;
    if (json.t === "exercise" && isDef(json.def)) return json;
  } catch {
    // corrupt or truncated link
  }
  return null;
}

// --- validation at the trust boundary: links come from other people ---
const num = (x: unknown) => typeof x === "number" && Number.isFinite(x);
const numOrNull = (x: unknown) => x === null || num(x);
const str = (x: unknown, max = 200) => typeof x === "string" && x.length <= max;

function isProgress(p: ProgressShare) {
  return (
    str(p.name, 80) && str(p.at) && num(p.days) && Array.isArray(p.rows) && p.rows.length <= 500 &&
    p.rows.every(
      (r) =>
        str(r.pose_name) && str(r.created_at) && !Number.isNaN(Date.parse(r.created_at)) && num(r.alignment_score) &&
        num(r.duration_seconds) && numOrNull(r.reps) && numOrNull(r.peak_angle) && numOrNull(r.hold_seconds) &&
        numOrNull(r.pain_before) && numOrNull(r.pain_after) && (r.summary === null || str(r.summary, 400)) &&
        Array.isArray(r.region_feedback) && r.region_feedback.every((f) => str(f.label) && typeof f.isCorrect === "boolean")
    )
  );
}

const jointIds = new Set(JOINTS.map((j) => j.id));
const FIG_KEYS = ["head", "ls", "rs", "le", "re", "lw", "rw", "lh", "rh", "lk", "rk", "la", "ra"];
const isPose = (p: unknown) => !!p && FIG_KEYS.every((k) => Array.isArray((p as Record<string, unknown>)[k]) && ((p as Record<string, unknown[]>)[k]).every(num));

function isDef(d: CustomDef) {
  return (
    !!d && /^custom-[\w]+$/.test(d.key) && str(d.name, 60) && str(d.area, 40) && num(d.target) && d.target >= 1 && d.target <= 50 &&
    jointIds.has(d.primary?.joint) && (d.primary.pair === undefined || jointIds.has(d.primary.pair)) &&
    typeof d.primary.invert === "boolean" && [d.primary.rest, d.primary.active, d.primary.lo, d.primary.hi].every(num) &&
    Array.isArray(d.holds) && d.holds.every((h) => jointIds.has(h.joint) && num(h.min) && num(h.max)) &&
    Array.isArray(d.traceJoints) && d.traceJoints.every((j) => jointIds.has(j)) &&
    Array.isArray(d.reference) && d.reference.length <= 64 &&
    d.reference.every((row) => Array.isArray(row) && row.length === d.traceJoints.length && row.every((v) => v === null || num(v))) &&
    !!d.figure && (d.figure.view === "front" || d.figure.view === "side") && isPose(d.figure.from) && isPose(d.figure.to) &&
    Array.isArray(d.figure.arc) && d.figure.arc.length === 3 && num(d.demoReps)
  );
}

/** Rows trimmed to what a report needs (no ids, angles already rounded). */
export const toSharedRows = (rows: PracticeSessionRow[]): SharedRow[] =>
  rows.map((r) => ({
    pose_key: r.pose_key, pose_name: r.pose_name, alignment_score: r.alignment_score, duration_seconds: r.duration_seconds,
    summary: r.summary, region_feedback: (r.region_feedback ?? []).map((f) => ({ id: f.id, label: f.label, isCorrect: f.isCorrect, detail: "" })),
    reps: r.reps, peak_angle: r.peak_angle, hold_seconds: r.hold_seconds, pain_before: r.pain_before, pain_after: r.pain_after, created_at: r.created_at,
  }));

/** Reference traces rounded to 0.1° so the link stays short. JSON turns NaN gaps into null, which DTW skips. */
export const toSharedDef = (d: CustomDef): CustomDef => ({
  ...d,
  reference: d.reference.map((row) => row.map((v) => (Number.isNaN(v) ? v : Math.round(v * 10) / 10))),
});

export const shareUrl = (path: string, code: string) => `${window.location.origin}${path}#${code}`;
