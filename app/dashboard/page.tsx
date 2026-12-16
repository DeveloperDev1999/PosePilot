"use client";

import CursorPlate, { celebrate } from "@/components/auth/CursorPlate";
import RequireAuth from "@/components/auth/RequireAuth";
import PendingPracticeSessionSync from "@/components/session/PendingPracticeSessionSync";
import SiteHeader from "@/components/ui/SiteHeader";
import { NavigationLink } from "@/components/ui/navigation-loader";
import { exercises, isExerciseKey } from "@/lib/exercises";
import {
  buildStats,
  fetchSessions,
  formatDate,
  formatDuration,
  weakestCheck,
  weekStrip,
  type PracticeSessionRow,
} from "@/lib/practice-sessions";
import { getSupabaseClient } from "@/lib/supabase";
import { useCallback, useEffect, useState } from "react";

const dayKey = (t: number) => new Date(t).toISOString().slice(0, 10);

/** Consecutive days with a session, counting back from today (or yesterday, if today isn't done yet). */
function streak(sessions: PracticeSessionRow[]) {
  const days = new Set(sessions.map((s) => s.created_at.slice(0, 10)));
  let t = Date.now();
  if (!days.has(dayKey(t))) t -= 86_400_000;
  let n = 0;
  while (days.has(dayKey(t))) {
    n += 1;
    t -= 86_400_000;
  }
  return n;
}

function RomChart({ sessions }: { sessions: PracticeSessionRow[] }) {
  // Chart the measured exercise the person does most
  const counts = new Map<string, number>();
  for (const s of sessions) if (s.peak_angle !== null) counts.set(s.pose_key, (counts.get(s.pose_key) ?? 0) + 1);
  const key = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
  const points = sessions.filter((s) => s.pose_key === key && s.peak_angle !== null).slice(0, 14).reverse();

  if (!key || points.length < 2) {
    return (
      <div className="flex h-56 items-center justify-center border-[1.5px] border-dashed border-ink/40 p-6 text-center text-mute">
        Your range-of-motion chart appears after two measured sessions.
      </div>
    );
  }

  const values = points.map((p) => p.peak_angle as number);
  const lo = Math.max(0, Math.floor((Math.min(...values) - 10) / 10) * 10);
  const hi = Math.min(180, Math.ceil((Math.max(...values) + 10) / 10) * 10);
  const x = (i: number) => 2 + (i / (points.length - 1)) * 96;
  const y = (v: number) => 6 + (1 - (v - lo) / (hi - lo)) * 80;
  const label = isExerciseKey(key) ? exercises[key].name : points[0].pose_name;
  const delta = values[values.length - 1] - values[0];

  return (
    <div>
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <p className="font-semibold">{label} — peak angle</p>
        <p className={`font-mono text-sm ${delta >= 0 ? "text-ok" : "text-bad"}`}>
          {delta >= 0 ? "+" : ""}
          {delta}° since {formatDate(points[0].created_at)}
        </p>
      </div>
      <div className="relative h-56 pl-10">
        {[lo, (lo + hi) / 2, hi].map((v) => (
          <span
            key={v}
            className="absolute left-0 -translate-y-1/2 font-mono text-[11px] text-mute"
            style={{ top: `${(y(v) / 94) * 100}%` }}
          >
            {Math.round(v)}°
          </span>
        ))}
        <svg viewBox="0 0 100 94" className="h-full w-full animate-[wipe_1.4s_cubic-bezier(.5,0,.3,1)_both]" preserveAspectRatio="none" role="img" aria-label={`${label} range of motion over time`}>
          {[lo, (lo + hi) / 2, hi].map((v) => (
            <line key={v} x1="0" x2="100" y1={y(v)} y2={y(v)} stroke="var(--color-line)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          ))}
          <polyline
            points={points.map((p, i) => `${x(i)},${y(p.peak_angle as number)}`).join(" ")}
            fill="none"
            stroke="var(--color-ink)"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />

        </svg>
        {points.map((p, i) => (
          <span
            key={p.id}
            title={`${formatDate(p.created_at)}: ${p.peak_angle}°`}
            className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 bg-signal"
            style={{ left: `calc(2.5rem + (100% - 2.5rem) * ${x(i) / 100})`, top: `${(y(p.peak_angle as number) / 94) * 100}%` }}
          />
        ))}
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [sessions, setSessions] = useState<PracticeSessionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [{ doneToday, run }, setDay] = useState({ doneToday: false, run: 0 });

  const [refreshKey, setRefreshKey] = useState(0);
  const refresh = useCallback(() => setRefreshKey((k) => k + 1), []);

  useEffect(() => {
    let live = true;
    const client = getSupabaseClient();
    void (client ? fetchSessions(client) : Promise.resolve([])).then((rows) => {
      if (!live) return;
      setSessions(rows);
      setDay({ doneToday: rows.some((s) => s.created_at.slice(0, 10) === dayKey(Date.now())), run: streak(rows) });
      setLoading(false);
    });
    return () => {
      live = false;
    };
  }, [refreshKey]);


  // once per day per tab: a finished day gets a little victory lap from the figure
  useEffect(() => {
    if (loading || !doneToday) return;
    const key = `pp-cheered-${dayKey(Date.now())}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // storage blocked: cheering every visit is fine
    }
    const id = window.setTimeout(() => void celebrate(run > 1 ? `Today's set is done. ${run} days in a row.` : "Today's set is done. See you tomorrow."), 600);
    return () => window.clearTimeout(id);
  }, [loading, doneToday, run]);

  const stats = buildStats(sessions);
  const week = weekStrip(sessions);
  const weak = weakestCheck(sessions);

  return (
    <RequireAuth>
      <main className="px-4 py-4 sm:px-8">
        <PendingPracticeSessionSync onSynced={refresh} />
        <SiteHeader />

        <div className="flex flex-col justify-between gap-6 py-12 md:flex-row md:items-end">
          <div>
            <p className="label text-mute">
              {new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" }).format(new Date())}
            </p>
            <h1 className="display mt-3 text-[clamp(3rem,8vw,7rem)]">
              Your <span className="accent">progress</span>
            </h1>
          </div>
          <div className="flex flex-col gap-4 md:w-[26rem]">
           {/* same plate figure as the sign-in pages: follows the cursor, celebrates a finished day */}
           <div className="overflow-hidden bg-ink p-4 text-paper">
            <CursorPlate
              compact
              hint={loading ? undefined : doneToday ? "Done for today. Have a stretch." : run ? `${run}-day streak. Keep it going today.` : "No session yet today."}
            />
           </div>
          <div className="flex flex-wrap gap-3">
            <NavigationLink href="/report" loadingLabel="Building your report" className="btn btn-ghost">
              Report for your physio
            </NavigationLink>
            <NavigationLink href="/session" loadingLabel="Opening exercises" className="btn btn-signal">
              Start a session <span aria-hidden>→</span>
            </NavigationLink>
          </div>
          </div>
        </div>

        {/* week strip + KPIs */}
        <section className="grid border-[1.5px] border-ink sm:grid-cols-3 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div className="border-b-[1.5px] border-ink p-5 sm:col-span-3 lg:col-span-1 lg:border-b-0 lg:border-r-[1.5px]">
            <p className="label text-mute">Last 7 days</p>
            <div className="mt-4 grid grid-cols-7 gap-1.5">
              {week.map((d, i) => (
                <div key={d.key} className="text-center">
                  <div
                    className={`aspect-square border-[1.5px] border-ink ${d.done ? "animate-[pop_0.5s_cubic-bezier(.3,1.6,.5,1)_both] bg-signal" : ""}`}
                    style={{ animationDelay: `${0.3 + i * 0.08}s` }}
                    title={d.key}
                  />
                  <span className="label mt-1 block text-mute">{d.label}</span>
                </div>
              ))}
            </div>
            <p className="mt-4 font-mono text-sm">{stats.activeDays}/7 active days</p>
          </div>
          {[
            ["Sessions this week", String(stats.weekSessions), ""],
            ["Average form", stats.form === null ? "—" : `${Math.round(stats.form)}%`, "Share of checks held"],
            [
              "Pain, before → after",
              stats.painBefore === null ? "—" : `${stats.painBefore}→${stats.painAfter}`,
              "Average on a 0–10 scale",
            ],
          ].map(([k, v, hint], i) => (
            <div key={k} style={{ "--i": i + 1 } as React.CSSProperties} className="row-in border-b-[1.5px] border-ink p-5 last:border-0 sm:border-b-0 sm:border-r-[1.5px]">
              <p className="label text-mute">{k}</p>
              <p className="mt-3 font-mono text-5xl">{v}</p>
              {hint && <p className="mt-2 text-xs text-mute">{hint}</p>}
            </div>
          ))}
        </section>

        <section className="mt-8 grid gap-8 lg:grid-cols-12">
          <div className="border-[1.5px] border-ink p-5 lg:col-span-8">
            <RomChart sessions={sessions} />
          </div>
          <div className="flex flex-col justify-between bg-ink p-5 text-paper lg:col-span-4">
            <p className="label text-paper/60">Focus next</p>
            <p className="mt-6 text-2xl font-bold leading-snug">
              {weak
                ? `${weak.label} slips most often — held in ${Math.round((weak.ok / weak.n) * 100)}% of your sessions.`
                : "Finish a session and we'll point out the one thing to work on."}
            </p>
            <p className="mt-6 text-sm text-paper/60">Based on your saved sessions.</p>
          </div>
        </section>

        <section className="mt-8">
          <h2 className="label mb-3">Session log</h2>
          <div className="overflow-x-auto border-t-[1.5px] border-ink">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="label text-left text-mute">
                  <th className="py-3 font-normal">Date</th>
                  <th className="font-normal">Exercise</th>
                  <th className="font-normal">Result</th>
                  <th className="font-normal">Peak</th>
                  <th className="font-normal">Form</th>
                  <th className="font-normal">Pain</th>
                  <th className="font-normal">Time</th>
                </tr>
              </thead>
              <tbody className="font-mono">
                {sessions.slice(0, 12).map((s, i) => (
                  <tr key={s.id} className="row-in border-t border-line" style={{ "--i": i } as React.CSSProperties}>
                    <td className="py-3">{formatDate(s.created_at)}</td>
                    <td className="font-sans font-semibold">{s.pose_name}</td>
                    <td>{s.reps !== null ? `${s.reps} reps` : s.hold_seconds ? `${s.hold_seconds}s held` : "—"}</td>
                    <td className="text-signal">{s.peak_angle !== null ? `${s.peak_angle}°` : "—"}</td>
                    <td>{s.alignment_score}%</td>
                    <td>{s.pain_before !== null ? `${s.pain_before} → ${s.pain_after ?? "?"}` : "—"}</td>
                    <td>{formatDuration(s.duration_seconds)}</td>
                  </tr>
                ))}
                {!sessions.length && (
                  <tr>
                    <td colSpan={7} className="py-10 text-center font-sans text-mute">
                      {loading ? "Loading…" : "No sessions yet. Your first one will show up here."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </RequireAuth>
  );
}
