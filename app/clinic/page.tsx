"use client";

import CursorPlate, {
  celebrate,
  stumbleFigure,
} from "@/components/auth/CursorPlate";
import ReportSheet from "@/components/report/ReportSheet";
import SiteHeader from "@/components/ui/SiteHeader";
import { NavigationLink } from "@/components/ui/navigation-loader";
import { weakestCheck } from "@/lib/practice-sessions";
import { decodeShare, type ProgressShare, type SharedRow } from "@/lib/share";
import { useEffect, useState } from "react";

const DAY = 86_400_000;
const avg = (xs: number[]) =>
  xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
const fmt = (x: number | null) => (x === null ? "—" : x.toFixed(1));

type Point = { tone: "ok" | "bad" | "mute"; title: string; detail: string };

/** The handful of things worth raising at the appointment, worked out from the shared sessions. */
function talkingPoints(rows: SharedRow[], at: string): Point[] {
  const end = new Date(at).getTime();
  const points: Point[] = [];

  const lastWeek = rows.filter(
    (r) => end - new Date(r.created_at).getTime() <= 7 * DAY,
  );
  const days = new Set(lastWeek.map((r) => r.created_at.slice(0, 10))).size;
  points.push({
    tone: days >= 5 ? "ok" : days >= 3 ? "mute" : "bad",
    title: `Exercised on ${days} of the last 7 days`,
    detail:
      days >= 5
        ? "Good adherence."
        : days >= 3
          ? "Some missed days — worth asking what got in the way."
          : "Low adherence — check the plan is realistic and not painful.",
  });

  const pain = rows.filter(
    (r) => r.pain_before !== null && r.pain_after !== null,
  );
  if (pain.length) {
    const before = avg(pain.map((r) => r.pain_before as number))!;
    const after = avg(pain.map((r) => r.pain_after as number))!;
    const flare = pain.filter(
      (r) => (r.pain_after as number) - (r.pain_before as number) >= 2,
    ).length;
    points.push({
      tone: flare ? "bad" : after <= before ? "ok" : "mute",
      title: `Pain ${fmt(before)} before → ${fmt(after)} after, on average`,
      detail: flare
        ? `${flare} session${flare > 1 ? "s" : ""} raised pain by 2 or more points — review load or technique.`
        : "No session raised pain by 2 or more points.",
    });
  }

  const byEx = new Map<string, SharedRow[]>();
  for (const r of [...rows].reverse())
    if (r.peak_angle !== null)
      byEx.set(r.pose_name, [...(byEx.get(r.pose_name) ?? []), r]);
  for (const [name, rs] of byEx) {
    if (rs.length < 2) continue;
    const delta =
      (rs[rs.length - 1].peak_angle as number) - (rs[0].peak_angle as number);
    points.push({
      tone: delta >= 5 ? "ok" : delta <= -5 ? "bad" : "mute",
      title: `${name}: peak ${rs[0].peak_angle}° → ${rs[rs.length - 1].peak_angle}°`,
      detail:
        delta >= 5
          ? `Range up ${delta}° over ${rs.length} sessions.`
          : delta <= -5
            ? `Range down ${-delta}° — worth checking.`
            : "Range roughly unchanged.",
    });
  }

  const weak = weakestCheck(rows);
  if (weak && weak.ok / weak.n < 0.7)
    points.push({
      tone: "bad",
      title: `Most-missed form check: ${weak.label}`,
      detail: `Met in ${weak.ok} of ${weak.n} sessions — a good one to demonstrate again.`,
    });

  return points;
}

export default function ClinicPage() {
  const [share, setShare] = useState<ProgressShare | null>(null);
  const [status, setStatus] = useState<
    "empty" | "loading" | "bad" | "exercise" | "ok"
  >("loading");
  const [paste, setPaste] = useState("");

  useEffect(() => {
    const load = async () => {
      const code = window.location.hash.slice(1);
      if (!code) return setStatus("empty");
      setStatus("loading");
      const data = await decodeShare(code);
      if (!data) {
        stumbleFigure("broken or incomplete");
        return setStatus("bad");
      }
      if (data.t === "exercise") {
        stumbleFigure("exercise link");
        return setStatus("exercise");
      }
      setShare(data);
      setStatus("ok");
      void celebrate(
        `${data.name}'s report is open: ${data.rows.length} session${data.rows.length === 1 ? "" : "s"} to review.`,
      );
    };
    void load();
    window.addEventListener("hashchange", load);
    return () => window.removeEventListener("hashchange", load);
  }, []);

  function open(e: React.FormEvent) {
    e.preventDefault();
    const code = paste.trim().split("#").pop() ?? "";
    if (code) window.location.hash = code;
    setPaste("");
  }

  const tone = {
    ok: "border-ok",
    bad: "border-bad",
    mute: "border-ink/30",
  } as const;

  return (
    <main className="mx-auto max-w-4xl px-4 py-4 sm:px-8 print:max-w-none print:p-0">
      <SiteHeader />

      <div className="no-print pt-10">
        <p className="label text-mute">For clinicians</p>
        <h1 className="display mt-4 text-[clamp(2.4rem,6vw,4.5rem)]">
          Patient <span className="accent">progress</span>
        </h1>
      </div>
      <div className="no-print grid gap-8 pb-10 pt-4 md:grid-cols-12 md:items-end">
        <div className="md:col-span-6">
          <p className="max-w-xl text-mute">
            Open the link a patient sent you from their PosePilot report.
            Nothing is uploaded — the report travels inside the link, and this
            page reads it on your device.
          </p>

          <form
            onSubmit={open}
            className="mt-6 flex max-w-2xl flex-col gap-2 sm:flex-row"
          >
            <input
              value={paste}
              onChange={(e) => setPaste(e.target.value)}
              placeholder="Paste the patient's link"
              className="field font-mono text-sm"
              aria-label="Patient link"
            />
            <button
              type="submit"
              disabled={!paste.trim()}
              className="btn btn-signal shrink-0"
            >
              Open <span aria-hidden>→</span>
            </button>
          </form>

          {status === "bad" && (
            <p className="mt-4 border-l-4 border-bad bg-bad/10 px-4 py-3 text-sm">
              This link is broken or incomplete. Ask the patient to copy it
              again from their report.
            </p>
          )}
          {status === "exercise" && (
            <p className="mt-4 border-l-4 border-signal bg-signal/10 px-4 py-3 text-sm">
              That&rsquo;s an exercise link, not a progress report — it&rsquo;s
              meant for the patient to open.
            </p>
          )}
        </div>
        {/* same plate figure as the sign-in pages: follows the cursor, stumbles on a bad link, celebrates a good one */}
        <div className="overflow-hidden bg-ink p-4 text-paper md:col-span-6">
          <CursorPlate compact />
        </div>
      </div>

      {status === "ok" && share && (
        <>
          <section className="no-print mb-8">
            <div className="flex flex-wrap items-baseline justify-between gap-3 border-b-[1.5px] border-ink pb-3">
              <h2 className="text-2xl font-extrabold uppercase tracking-tight [font-stretch:115%]">
                {share.name}
              </h2>
              <p className="label text-mute">
                Snapshot ·{" "}
                {new Intl.DateTimeFormat("en-GB", {
                  dateStyle: "medium",
                  timeStyle: "short",
                }).format(new Date(share.at))}{" "}
                · {share.rows.length} sessions
              </p>
            </div>
            <p className="label mt-6">To discuss</p>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2">
              {talkingPoints(share.rows, share.at).map((p) => (
                <li
                  key={p.title}
                  className={`border-l-4 bg-paper-2 px-4 py-3 ${tone[p.tone]}`}
                >
                  <p className="font-semibold">{p.title}</p>
                  <p className="mt-1 text-sm text-mute">{p.detail}</p>
                </li>
              ))}
            </ul>
            <div className="mt-6 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="btn btn-ghost"
              >
                Print / save PDF
              </button>
            </div>
          </section>
          <ReportSheet
            sessions={share.rows}
            who={share.name}
            at={share.at}
            days={share.days}
            generated={false}
          />
        </>
      )}

      <section className="no-print mt-14 grid gap-6 border-t-[1.5px] border-ink py-10 sm:grid-cols-2">
        <div>
          <p className="label">Prescribe an exercise</p>
          <p className="mt-3 text-2xl font-bold leading-snug">
            Not in the library? Teach it once,{" "}
            <span className="accent">send it as a link.</span>
          </p>
        </div>
        <div>
          <ol className="space-y-2 text-sm">
            {[
              "Record a 12-second demo of the exercise in front of any camera.",
              "On the exercise's page, choose “Share with a patient”.",
              "Send the link. When your patient opens it, the exercise is added to their library and every rep is scored against your demo.",
            ].map((t, i) => (
              <li key={t} className="flex gap-3">
                <span className="font-mono text-signal">0{i + 1}</span>
                {t}
              </li>
            ))}
          </ol>
          <NavigationLink
            href="/session/teach"
            loadingLabel="Opening the teach studio"
            className="btn btn-signal mt-6"
          >
            Teach an exercise <span aria-hidden>→</span>
          </NavigationLink>
          <p className="mt-2 text-xs text-mute">
            Needs a free account, so the exercise can be saved.
          </p>
        </div>
      </section>
    </main>
  );
}
