"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { SessionSummary } from "@/lib/exercise-engine";
import type { Exercise } from "@/lib/exercises";

const PENDING_SESSIONS_KEY = "posepilot.pending-practice-sessions";

export type RegionFeedback = { id: string; label: string; detail: string; isCorrect: boolean };

export type PracticeSessionRow = {
  id: number;
  pose_key: string;
  pose_name: string;
  alignment_score: number;
  duration_seconds: number;
  status: "completed" | "abandoned";
  summary: string | null;
  region_feedback: RegionFeedback[];
  reps: number | null;
  peak_angle: number | null;
  hold_seconds: number | null;
  pain_before: number | null;
  pain_after: number | null;
  created_at: string;
};

export const SESSION_COLUMNS =
  "id, pose_key, pose_name, alignment_score, duration_seconds, status, summary, region_feedback, reps, peak_angle, hold_seconds, pain_before, pain_after, created_at";

export type PendingPracticeSession = Omit<PracticeSessionRow, "id"> & { client_id: string };

function read(): PendingPracticeSession[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(window.localStorage.getItem(PENDING_SESSIONS_KEY) ?? "[]");
  } catch {
    window.localStorage.removeItem(PENDING_SESSIONS_KEY);
    return [];
  }
}

function write(value: PendingPracticeSession[]) {
  if (typeof window === "undefined") return;
  if (!value.length) window.localStorage.removeItem(PENDING_SESSIONS_KEY);
  else window.localStorage.setItem(PENDING_SESSIONS_KEY, JSON.stringify(value));
}

export function queuePracticeSession(session: PendingPracticeSession) {
  write([...read(), session]);
}

export const getPendingPracticeSessions = read;

export function clearPendingPracticeSessions(clientIds: string[]) {
  write(read().filter((s) => !clientIds.includes(s.client_id)));
}

export function clearAllPendingPracticeSessions() {
  write([]);
}

export function buildPracticeSessionPayload(
  ex: Exercise,
  s: SessionSummary,
  durationSeconds: number,
  painBefore: number | null,
  painAfter: number | null,
  demoMatch: number | null = null
): PendingPracticeSession {
  const key = ex.key;
  const weakest = [...s.checks].sort((a, b) => a.accuracy - b.accuracy)[0];
  const result = (ex.mode === "hold" ? `${s.holdSeconds}s held` : `${s.reps} reps`) + (demoMatch !== null ? ` · ${demoMatch}% match to demo` : "");
  return {
    client_id: crypto.randomUUID(),
    created_at: new Date().toISOString(),
    pose_key: key,
    pose_name: ex.name,
    alignment_score: s.formScore,
    duration_seconds: Math.max(durationSeconds, 1),
    status: "completed",
    summary: weakest && weakest.accuracy < 70 ? `${result}. Work on: ${weakest.label.toLowerCase()}.` : `${result}. Clean form throughout.`,
    region_feedback: s.checks.map((c) => ({
      id: c.id,
      label: c.label,
      isCorrect: c.accuracy >= 70,
      detail: `Held in ${c.accuracy}% of frames`,
    })),
    reps: ex.mode === "reps" ? s.reps : null,
    peak_angle: s.peak,
    hold_seconds: s.holdSeconds,
    pain_before: painBefore,
    pain_after: painAfter,
  };
}

export function formatDuration(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (!m) return `${Math.max(s, 1)}s`;
  return s ? `${m}m ${s}s` : `${m}m`;
}

export function formatDate(timestamp: string) {
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short" }).format(new Date(timestamp));
}

const DAY = 86_400_000;
const dayKey = (t: string | number) => new Date(t).toISOString().slice(0, 10);

/** Days with at least one session in the last 7 days, oldest first. */
export function weekStrip(sessions: PracticeSessionRow[]) {
  const done = new Set(sessions.map((s) => dayKey(s.created_at)));
  return Array.from({ length: 7 }, (_, i) => {
    const t = Date.now() - (6 - i) * DAY;
    return {
      key: dayKey(t),
      label: new Intl.DateTimeFormat("en-GB", { weekday: "narrow" }).format(t),
      done: done.has(dayKey(t)),
    };
  });
}

export function buildStats(sessions: PracticeSessionRow[]) {
  const week = sessions.filter((s) => Date.now() - new Date(s.created_at).getTime() <= 7 * DAY);
  const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);
  const withPain = sessions.filter((s) => s.pain_before !== null && s.pain_after !== null);
  return {
    activeDays: new Set(week.map((s) => dayKey(s.created_at))).size,
    weekSessions: week.length,
    form: avg(week.map((s) => s.alignment_score)),
    painBefore: avg(withPain.map((s) => s.pain_before as number)),
    painAfter: avg(withPain.map((s) => s.pain_after as number)),
  };
}

/** The check that fails most often across stored sessions. */
export function weakestCheck(sessions: Pick<PracticeSessionRow, "region_feedback">[]) {
  const map = new Map<string, { label: string; ok: number; n: number }>();
  for (const s of sessions) {
    for (const r of s.region_feedback ?? []) {
      const m = map.get(r.label) ?? { label: r.label, ok: 0, n: 0 };
      m.n += 1;
      m.ok += Number(r.isCorrect);
      map.set(r.label, m);
    }
  }
  return Array.from(map.values()).sort((a, b) => a.ok / a.n - b.ok / b.n)[0] ?? null;
}

const LEGACY_COLUMNS =
  "id, pose_key, pose_name, alignment_score, duration_seconds, status, summary, region_feedback, created_at";

/** Loads the signed-in user's sessions (RLS scopes rows). Falls back if the clinical-fields migration isn't applied yet. */
export async function fetchSessions(client: SupabaseClient, limit = 60): Promise<PracticeSessionRow[]> {
  const q = (cols: string) => client.from("practice_sessions").select(cols).order("created_at", { ascending: false }).limit(limit);
  const res = await q(SESSION_COLUMNS);
  if (!res.error) return (res.data ?? []) as unknown as PracticeSessionRow[];
  const legacy = await q(LEGACY_COLUMNS);
  return ((legacy.data ?? []) as unknown as PracticeSessionRow[]).map((s) => ({
    ...s, reps: null, peak_angle: null, hold_seconds: null, pain_before: null, pain_after: null,
  }));
}
