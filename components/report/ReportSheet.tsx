"use client";

import { BrandMark } from "@/components/ui/SiteHeader";
import { formatDate, formatDuration } from "@/lib/practice-sessions";
import type { SharedRow } from "@/lib/share";

function summarise(sessions: SharedRow[]) {
  const groups = new Map<string, SharedRow[]>();
  for (const s of sessions) groups.set(s.pose_name, [...(groups.get(s.pose_name) ?? []), s]);
  return [...groups].map(([name, rows]) => {
    const asc = [...rows].reverse();
    const peaks = asc.filter((r) => r.peak_angle !== null).map((r) => r.peak_angle as number);
    const pain = rows.filter((r) => r.pain_before !== null && r.pain_after !== null);
    const avg = (xs: number[]) => (xs.length ? (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1) : "—");
    return {
      name,
      sessions: rows.length,
      reps: rows.reduce((t, r) => t + (r.reps ?? 0), 0),
      rom: peaks.length ? `${peaks[0]}° → ${peaks[peaks.length - 1]}°` : "—",
      form: `${Math.round(rows.reduce((t, r) => t + r.alignment_score, 0) / rows.length)}%`,
      pain: pain.length ? `${avg(pain.map((r) => r.pain_before as number))} → ${avg(pain.map((r) => r.pain_after as number))}` : "—",
    };
  });
}

/** The printable report sheet. Used by the patient's /report page and by the clinician's /clinic view of a shared link. */
export default function ReportSheet({
  sessions,
  who,
  at,
  days,
  loading = false,
  generated = true,
}: {
  sessions: SharedRow[];
  who: string;
  at: string;
  days: number;
  loading?: boolean;
  /** false when this is someone else's shared snapshot */
  generated?: boolean;
}) {
  const active = new Set(sessions.map((s) => s.created_at.slice(0, 10))).size;
  const rows = summarise(sessions);
  return (
    <article className="border-[1.5px] border-ink bg-white p-6 sm:p-10 print:border-0 print:p-0">
      <header className="flex items-start justify-between gap-6 border-b-[1.5px] border-ink pb-5">
        <div>
          <p className="label text-mute">Home exercise report</p>
          <h1 className="mt-2 text-3xl font-extrabold uppercase tracking-tight [font-stretch:120%]">Last {days} days</h1>
          <p className="mt-2 font-mono text-sm">
            {who} · {generated ? "generated" : "shared"} {new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" }).format(new Date(at))}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <BrandMark size={24} />
          <span className="font-extrabold uppercase [font-stretch:125%]">PosePilot</span>
        </div>
      </header>

      <dl className="grid grid-cols-3 border-b-[1.5px] border-ink">
        {[
          ["Sessions", sessions.length],
          ["Active days", `${active}/${days}`],
          ["Total time", formatDuration(sessions.reduce((t, s) => t + s.duration_seconds, 0) || 0)],
        ].map(([k, v]) => (
          <div key={k} className="border-r border-line py-4 pr-3 last:border-r-0 [&:not(:first-child)]:pl-4">
            <dt className="label text-mute">{k}</dt>
            <dd className="mt-1 font-mono text-3xl">{v}</dd>
          </div>
        ))}
      </dl>

      <h2 className="label mt-8">By exercise</h2>
      <table className="mt-2 w-full text-sm">
        <thead>
          <tr className="label border-b border-ink text-left text-mute">
            <th className="py-2 font-normal">Exercise</th>
            <th className="font-normal">Sessions</th>
            <th className="font-normal">Reps</th>
            <th className="font-normal">Peak angle, first → latest</th>
            <th className="font-normal">Form</th>
            <th className="font-normal">Pain before → after</th>
          </tr>
        </thead>
        <tbody className="font-mono">
          {rows.map((r) => (
            <tr key={r.name} className="border-b border-line">
              <td className="py-2.5 font-sans font-semibold">{r.name}</td>
              <td>{r.sessions}</td>
              <td>{r.reps || "—"}</td>
              <td>{r.rom}</td>
              <td>{r.form}</td>
              <td>{r.pain}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2 className="label mt-8">All sessions</h2>
      <table className="mt-2 w-full text-xs">
        <thead>
          <tr className="label border-b border-ink text-left text-mute">
            <th className="py-2 font-normal">Date</th>
            <th className="font-normal">Exercise</th>
            <th className="font-normal">Result</th>
            <th className="font-normal">Peak</th>
            <th className="font-normal">Form</th>
            <th className="font-normal">Pain</th>
            <th className="font-normal">Notes</th>
          </tr>
        </thead>
        <tbody className="font-mono">
          {sessions.map((s, i) => (
            <tr key={i} className="border-b border-line align-top">
              <td className="py-2">{formatDate(s.created_at)}</td>
              <td className="font-sans">{s.pose_name}</td>
              <td>{s.reps !== null ? `${s.reps} reps` : s.hold_seconds ? `${s.hold_seconds}s` : "—"}</td>
              <td>{s.peak_angle !== null ? `${s.peak_angle}°` : "—"}</td>
              <td>{s.alignment_score}%</td>
              <td>{s.pain_before !== null ? `${s.pain_before}→${s.pain_after ?? "?"}` : "—"}</td>
              <td className="font-sans">{s.summary}</td>
            </tr>
          ))}
          {!sessions.length && (
            <tr>
              <td colSpan={7} className="py-8 text-center font-sans text-mute">
                {loading ? "Loading…" : `No sessions in the last ${days} days.`}
              </td>
            </tr>
          )}
        </tbody>
      </table>

      <footer className="mt-10 border-t border-ink pt-4 text-xs leading-relaxed text-mute">
        Angles are estimated from a single camera and can differ from a goniometer reading — use them to follow
        trends, not as a clinical measurement. Form is the share of camera frames in which
        each form check was met. Pain is self-reported on a 0–10 numeric rating scale. PosePilot does not diagnose
        or treat any condition.
      </footer>
    </article>
  );
}
