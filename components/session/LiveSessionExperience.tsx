"use client";

import Figure from "@/components/Figure";
import PoseDetector from "@/components/PoseDetector";
import { PainScale } from "@/components/session/SessionExperience";
import { useNavigationLoader } from "@/components/ui/navigation-loader";
import {
  L,
  betterSide,
  createCheckStabilizer,
  createSessionTracker,
  createSmoother,
  dtwDistance,
  matchScore,
  missingParts,
  resample,
  runChecks,
  type CheckResult,
  type Landmark,
  type SessionSummary,
} from "@/lib/exercise-engine";
import { useExercise } from "@/lib/custom-exercises";
import type { Exercise } from "@/lib/exercises";
import { ExerciseMissing } from "@/components/session/SessionExperience";
import { buildPracticeSessionPayload, queuePracticeSession } from "@/lib/practice-sessions";
import { useCallback, useEffect, useRef, useState } from "react";

type Phase = "framing" | "ready" | "countdown" | "active" | "done";
type Flash = { kind: "rep" | "partial"; at: number } | null;
type Ui = {
  phase: Phase;
  missing: string[];
  results: CheckResult[];
  metric: number | null;
  reps: number;
  hold: number;
  elapsed: number;
  countdown: number;
  flash: Flash;
  match: number | null;
};

function speak(text: string, enabled: boolean) {
  if (!enabled || typeof speechSynthesis === "undefined") return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 1.02;
  speechSynthesis.speak(u);
}

const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
const listJoin = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

export default function LiveSessionExperience({ poseKey, painBefore }: { poseKey: string; painBefore: number | null }) {
  const ex = useExercise(poseKey);
  if (!ex) return <ExerciseMissing loading={ex === undefined} />;
  return <LiveSession ex={ex} poseKey={poseKey} painBefore={painBefore} />;
}

function LiveSession({ ex, poseKey, painBefore }: { ex: Exercise; poseKey: string; painBefore: number | null }) {
  const { navigate } = useNavigationLoader();

  const tracker = useRef(createSessionTracker(ex.metric?.rest, ex.metric?.active));
  const stabilize = useRef(createCheckStabilizer(6));
  const smooth = useRef(createSmoother(0.6)); // light: landmarks are already One-Euro filtered
  const voiceRef = useRef(true);
  const st = useRef({
    phase: "framing" as Phase,
    phaseAt: 0,
    readySince: null as number | null,
    lostAt: null as number | null,
    activeAt: null as number | null,
    missing: ["body"] as string[],
    results: [] as CheckResult[],
    metric: null as number | null,
    flash: null as Flash,
    failingSince: {} as Record<string, number>,
    lastCueAt: 0,
    lastFramingCueAt: 0,
    // taught exercises: joint-angle trace of the rep in progress, scored against the demo with DTW
    repTrace: [] as number[][],
    repCounted: false,
    matches: [] as number[],
  });

  const [ui, setUi] = useState<Ui>({
    phase: "framing", missing: ["body"], results: [], metric: null, reps: 0, hold: 0, elapsed: 0, countdown: 3, flash: null, match: null,
  });
  const [voice, setVoice] = useState(true);
  const [summary, setSummary] = useState<(SessionSummary & { duration: number; matches: number; demoMatch: number | null }) | null>(null);
  const [painAfter, setPainAfter] = useState(painBefore ?? 0);

  useEffect(() => {
    voiceRef.current = voice;
  }, [voice]);

  const setPhase = useCallback(
    (phase: Phase, now = performance.now()) => {
      const s = st.current;
      if (s.phase === phase) return;
      s.phase = phase;
      s.phaseAt = now;
      if (phase === "ready") speak(ex.startCue, voiceRef.current);
      if (phase === "countdown") speak("Three. Two. One.", voiceRef.current);
      if (phase === "active") {
        s.activeAt = now;
        speak(ex.mode === "hold" ? "Hold" : "Go", voiceRef.current);
      }
    },
    [ex]
  );

  const finish = useCallback((early = true) => {
    const s = st.current;
    if (s.phase === "done") return;
    const now = performance.now();
    s.phase = "done";
    s.phaseAt = now;
    const sum = tracker.current.summary();
    const duration = s.activeAt ? Math.round((now - s.activeAt) / 1000) : 0;
    if (!early) {
      speak(
        ex.timeLimit ? `Time. ${sum.reps} stands.` : ex.mode === "hold" ? "Done. Well held." : `That's ${sum.reps}. Set complete. Well done.`,
        voiceRef.current
      );
    } else if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
    const matches = s.matches.length;
    const demoMatch = matches ? Math.round(s.matches.reduce((a, b) => a + b, 0) / matches) : null;
    // a short beat on "set complete" before the summary sheet slides in
    window.setTimeout(() => setSummary({ ...sum, duration, matches, demoMatch }), early ? 0 : 1400);
  }, [ex]);

  // Runs on every camera frame (~30 fps). Only refs here, no React state.
  const onPose = useCallback(
    (lm: Landmark[] | null) => {
      const s = st.current;
      if (s.phase === "done") return null;
      const now = performance.now();
      const side = lm ? betterSide(lm) : "l";
      const need =
        ex.figure.view === "front"
          ? ex.required
          : [...ex.required, ...(side === "l" ? [L.lHip, L.lKnee, L.lAnkle] : [L.rHip, L.rKnee, L.rAnkle])];
      const missing = lm ? missingParts(lm, need) : ["body"];

      if (missing.length) {
        s.lostAt ??= now;
        s.missing = missing;
        s.results = [];
        s.metric = null;
        s.readySince = null;
        tracker.current.lost();
        // webcams drop the odd frame; only a real absence sends them back to framing (and resets the start timer)
        if (s.phase !== "active" && now - s.lostAt > 800) setPhase("framing", now);
        return null;
      }
      s.lostAt = null;

      s.missing = [];
      const results = stabilize.current(runChecks(ex.checks, lm!));
      const metric = ex.metric ? smooth.current(ex.metric.measure(lm!)) : null;
      s.results = results;
      s.metric = metric;

      if (s.phase === "framing") setPhase("ready", now);
      if (s.phase === "ready") {
        const atStart = !ex.metric || (metric !== null && metric <= ex.metric.rest);
        if (atStart) s.readySince ??= now;
        else s.readySince = null;
        // start once they've held the start position briefly; never strand someone who doesn't rest
        if ((s.readySince !== null && now - s.readySince > 600) || now - s.phaseAt > 5000) setPhase("countdown", now);
      }
      if (s.phase === "active") {
        if (ex.reference && ex.trace && ex.metric && metric !== null) {
          if (metric > ex.metric.rest) s.repTrace.push(ex.trace(lm!));
          else if (s.repTrace.length) {
            if (s.repCounted && s.repTrace.length > 5) s.matches.push(matchScore(dtwDistance(resample(s.repTrace), ex.reference)));
            s.repTrace = [];
            s.repCounted = false;
          }
        }
        const ev = tracker.current.add(results, metric, now);
        if (ev === "rep") s.repCounted = true;
        if (ev === "rep") {
          s.flash = { kind: "rep", at: now };
          speak(String(tracker.current.summary().reps), voiceRef.current);
          s.lastCueAt = now;
        } else if (ev === "partial" && ex.metric) {
          s.flash = { kind: "partial", at: now };
          speak(ex.metric.partialCue, voiceRef.current);
          s.lastCueAt = now;
        }
      }
      return results;
    },
    [ex, setPhase]
  );

  // UI, timers and spoken corrections at ~7 Hz
  useEffect(() => {
    const id = window.setInterval(() => {
      const s = st.current;
      if (s.phase === "done") return;
      const now = performance.now();
      const sum = tracker.current.summary();

      if (s.phase === "countdown" && now - s.phaseAt >= 3000) setPhase("active", now);
      const elapsed = s.activeAt ? Math.floor((now - s.activeAt) / 1000) : 0;

      if (s.phase === "active") {
        if (ex.timeLimit ? elapsed >= ex.timeLimit : ex.mode === "hold" ? sum.holdSeconds >= ex.target : sum.reps >= ex.target) {
          finish(false);
        }
      }

      // framing: say which parts are missing, at most every 6 s
      if (s.missing.length && now - s.lastFramingCueAt > 6000) {
        speak(
          s.missing[0] === "body" ? "I can't see you yet. Step into view." : `I can't see your ${listJoin(s.missing)}. Step back a little.`,
          voiceRef.current
        );
        s.lastFramingCueAt = now;
      }

      // corrections: a check must fail for 1.5 s, cues at least 4 s apart
      if (s.phase === "active") {
        for (const r of s.results) {
          if (r.ok) delete s.failingSince[r.id];
          else s.failingSince[r.id] ??= now;
        }
        const stuck = s.results.find((r) => !r.ok && now - s.failingSince[r.id] > 1500);
        if (stuck && now - s.lastCueAt > 4000) {
          speak(stuck.fix, voiceRef.current);
          s.lastCueAt = now;
        }
      }

      setUi({
        phase: s.phase,
        missing: s.missing,
        results: s.results,
        metric: s.metric,
        reps: sum.reps,
        hold: sum.holdSeconds,
        elapsed,
        countdown: Math.max(1, 3 - Math.floor((now - s.phaseAt) / 1000)),
        flash: s.flash && now - s.flash.at < 900 ? s.flash : null,
        match: s.matches.at(-1) ?? null,
      });
    }, 150);
    return () => window.clearInterval(id);
  }, [ex, finish, setPhase]);

  function save() {
    if (!summary) return;
    queuePracticeSession(buildPracticeSessionPayload(ex, summary, summary.duration, painBefore, painAfter, summary.demoMatch));
    navigate("/dashboard", "Saving your session");
  }

  const big = ex.mode === "hold" ? ui.hold : ui.reps;
  const remaining = ex.timeLimit ? Math.max(ex.timeLimit - ui.elapsed, 0) : null;
  const firstFail = ui.results.find((r) => !r.ok);
  const outOfView = ui.missing.length > 0;

  const cue = outOfView
    ? ui.missing[0] === "body"
      ? "Step into view so I can see you."
      : `I can't see your ${listJoin(ui.missing)} — ${ex.required.includes(L.lKnee) || ex.figure.view === "side" ? "step back" : "move back a little"}${ex.figure.view === "side" ? " and turn side-on" : ""}.`
    : ui.phase === "ready"
      ? `${ex.startCue}.`
      : ui.phase === "countdown"
        ? "Get set…"
        : ui.flash?.kind === "partial" && ex.metric
          ? `${ex.metric.partialCue}.`
          : firstFail
            ? firstFail.fix
            : ui.phase === "done"
              ? "Set complete."
              : ex.mode === "hold"
                ? "That's it. Hold it there."
                : "Good form. Keep going.";
  const cueTone = outOfView || ui.phase === "ready" || ui.phase === "countdown" ? "neutral" : ui.flash?.kind === "partial" || firstFail ? "bad" : "ok";

  // range meter scale
  const m = ex.metric;
  const lo = m ? Math.max(0, m.rest - (m.active - m.rest) * 0.6) : 0;
  const hi = m ? Math.min(180, m.active + (m.active - m.rest) * 0.45) : 1;
  const pct = (v: number) => `${Math.min(100, Math.max(0, ((v - lo) / (hi - lo)) * 100))}%`;
  const reached = m && ui.metric !== null && ui.metric >= m.active;

  return (
    <main className="flex h-[100dvh] flex-col bg-night text-paper">
      <header className="flex items-center gap-3 border-b border-paper/15 px-3 py-2 sm:px-5">
        <button
          type="button"
          onClick={() => {
            window.dispatchEvent(new Event("posepilot:leave-live-session"));
            navigate(`/session/${poseKey}`, "Leaving session");
          }}
          className="label px-2 py-2 hover:text-signal"
        >
          ← Exit
        </button>
        <p className="min-w-0 flex-1 truncate font-extrabold uppercase tracking-tight [font-stretch:115%]">{ex.name}</p>
        <span className="font-mono text-sm tabular-nums">{remaining !== null ? mmss(remaining) : mmss(ui.elapsed)}</span>
        <button
          type="button"
          onClick={() => setVoice((v) => !v)}
          aria-pressed={voice}
          className="label border border-paper/30 px-2 py-2 hover:border-paper"
        >
          Voice {voice ? "on" : "off"}
        </button>
        <button type="button" onClick={() => finish(true)} className="label bg-signal px-3 py-2 text-ink hover:bg-paper">
          Finish
        </button>
      </header>

      <div className="relative min-h-0 flex-1">
        <PoseDetector onPose={onPose} stopped={!!summary} />

        {/* rep / short-rep edge flash */}
        {ui.flash && (
          <div
            key={ui.flash.at}
            className={`pointer-events-none absolute inset-0 animate-[edge-flash_0.9s_ease-out_forwards] ${
              ui.flash.kind === "rep" ? "[--flash:var(--color-ok)]" : "[--flash:var(--color-signal)]"
            }`}
          />
        )}

        {/* framing guide */}
        {outOfView && ui.phase !== "done" && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="relative h-[78%] aspect-[1/2] border-2 border-dashed border-paper/40">
              <span className="label absolute -top-6 left-0 text-paper/60">Fit your {ex.figure.view === "side" ? "side" : ex.required.includes(L.lKnee) ? "whole body" : "upper body"} in here</span>
            </div>
          </div>
        )}

        {/* countdown */}
        {ui.phase === "countdown" && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span key={ui.countdown} className="animate-[count-in_1s_ease-out] font-mono text-[28vmin] leading-none text-paper drop-shadow-[0_4px_30px_rgba(0,0,0,.6)]">
              {ui.countdown}
            </span>
          </div>
        )}

        {/* HUD */}
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-3 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="w-56 bg-night/85 px-4 py-3 sm:w-64">
              <p className="label text-paper/60">
                {ui.phase === "active" || ui.phase === "done" ? (ex.mode === "hold" ? "Seconds held" : "Reps") : "Get ready"}
              </p>
              <p
                key={ui.flash?.kind === "rep" ? ui.flash.at : "n"}
                className={`font-mono text-6xl leading-none tabular-nums sm:text-8xl ${ui.flash?.kind === "rep" ? "animate-[bump_0.5s_ease-out] text-ok" : ""}`}
              >
                {big}
                <span className="text-2xl text-paper/40 sm:text-3xl">/{ex.timeLimit ? "30s" : ex.target}</span>
              </p>

              {m ? (
                <div className="mt-4">
                  <div className="label flex justify-between text-paper/60">
                    <span>{m.label}</span>
                    <span className={reached ? "text-ok" : "text-signal"}>{ui.metric === null ? "—" : `${Math.round(ui.metric)}°`}</span>
                  </div>
                  <div className="relative mt-2 h-3 bg-paper/10">
                    <div
                      className={`absolute inset-y-0 left-0 transition-[width] duration-150 ${reached ? "bg-ok" : "bg-signal"}`}
                      style={{ width: ui.metric === null ? 0 : pct(ui.metric) }}
                    />
                    <div className="absolute -inset-y-1 w-0.5 bg-paper" style={{ left: pct(m.active) }} />
                  </div>
                  <div className="relative mt-1 h-3">
                    <span className="label absolute -translate-x-1/2 whitespace-nowrap text-[10px] text-paper/60" style={{ left: pct(m.active) }}>
                      target {m.active}°
                    </span>
                  </div>
                  {ex.reference && (
                    <p className="label mt-3 flex justify-between border-t border-paper/15 pt-2 text-paper/60">
                      <span>Last rep vs demo</span>
                      <span className={ui.match === null ? "" : ui.match >= 75 ? "text-ok" : "text-signal"}>
                        {ui.match === null ? "—" : `${ui.match}%`}
                      </span>
                    </p>
                  )}
                </div>
              ) : (
                <div className="mt-4">
                  <div className="h-3 bg-paper/10">
                    <div className="h-full bg-ok transition-[width] duration-300" style={{ width: `${Math.min(100, (ui.hold / ex.target) * 100)}%` }} />
                  </div>
                  <p className="label mt-1 text-[10px] text-paper/60">Timer runs only while your form is right</p>
                </div>
              )}
            </div>

            {ui.results.length > 0 && (
              <ul className="hidden space-y-1 sm:block">
                {ui.results.map((r) => (
                  <li
                    key={r.id}
                    data-value={Math.round(r.value)}
                    className={`label flex items-center gap-2 px-3 py-2 transition-colors duration-300 ${r.ok ? "bg-ok text-night" : "bg-bad text-paper"}`}
                  >
                    <span aria-hidden>{r.ok ? "✓" : "✕"}</span> {r.label}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex items-end justify-between gap-3">
            <p
              aria-live="polite"
              className={`max-w-xl px-4 py-3 text-lg font-semibold transition-colors duration-300 sm:text-2xl ${
                cueTone === "neutral" ? "bg-paper text-ink" : cueTone === "bad" ? "bg-bad text-paper" : "bg-ok text-night"
              }`}
            >
              {cue}
            </p>
            <div className="hidden w-28 border border-paper/30 bg-night/80 md:block">
              <p className="label px-2 pt-1 text-paper/60">Target</p>
              <Figure figure={ex.figure} name={ex.name} dark showArc={false} className="aspect-square w-full" />
            </div>
          </div>
        </div>

        {ui.phase === "done" && !summary && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-night/60">
            <p className="display animate-[count-in_0.6s_ease-out] text-center text-6xl sm:text-8xl">
              Set
              <br />
              <span className="accent text-ok">complete.</span>
            </p>
          </div>
        )}

        {summary && (
          <div className="absolute inset-0 animate-[sheet-up_0.5s_cubic-bezier(.2,.8,.2,1)] overflow-y-auto bg-paper text-ink">
            <div className="mx-auto max-w-3xl px-4 py-10 sm:px-8">
              <p className="label text-mute">Session complete · {mmss(summary.duration)}</p>
              <h2 className="display mt-3 text-5xl sm:text-7xl">{ex.name}</h2>

              <dl className="mt-10 grid grid-cols-3 border-y-[1.5px] border-ink">
                {[
                  [ex.mode === "hold" ? "Held" : "Reps", ex.mode === "hold" ? `${summary.holdSeconds}s` : String(summary.reps)],
                  [ex.metric ? `Peak ${ex.metric.label.toLowerCase()}` : "Duration", ex.metric ? `${summary.peak ?? "—"}°` : mmss(summary.duration)],
                  ["Form", `${summary.formScore}%`],
                ].map(([k, v]) => (
                  <div key={k} className="border-r-[1.5px] border-ink py-5 pr-3 last:border-r-0 [&:not(:first-child)]:pl-4">
                    <dt className="label text-mute">{k}</dt>
                    <dd className="mt-1 font-mono text-4xl sm:text-5xl">{v}</dd>
                  </div>
                ))}
              </dl>

              <ul className="mt-8 space-y-3">
                {summary.checks.map((c) => (
                  <li key={c.id} className="grid grid-cols-[9rem_1fr_3rem] items-center gap-3 text-sm sm:grid-cols-[12rem_1fr_3rem]">
                    <span>{c.label}</span>
                    <span className="h-2 bg-ink/10">
                      <span
                        className={`block h-full origin-left animate-[grow_0.8s_cubic-bezier(.2,.8,.2,1)] ${c.accuracy >= 70 ? "bg-ok" : "bg-bad"}`}
                        style={{ width: `${c.accuracy}%` }}
                      />
                    </span>
                    <span className="text-right font-mono">{c.accuracy}%</span>
                  </li>
                ))}
              </ul>

              {summary.demoMatch !== null && (
                <p className="mt-6 flex items-baseline justify-between border-t-[1.5px] border-ink pt-4">
                  <span className="label text-mute">Average match to the demo · {summary.matches} reps</span>
                  <span className="font-mono text-3xl">
                    {summary.demoMatch}%
                  </span>
                </p>
              )}

              {summary.framesInView < 30 ? (
                <p className="mt-10 border-l-4 border-bad bg-bad/10 px-4 py-3">
                  We couldn&rsquo;t see you for long enough to measure this session, so there&rsquo;s nothing to save.
                </p>
              ) : (
                <div className="mt-10">
                  <PainScale value={painAfter} onChange={setPainAfter} label="Pain now (0–10)" />
                  {painBefore !== null && (
                    <p className="mt-2 font-mono text-sm text-mute">
                      Before: {painBefore} → after: {painAfter}
                    </p>
                  )}
                </div>
              )}

              <div className="mt-8 flex flex-wrap gap-3">
                {summary.framesInView >= 30 && (
                  <button type="button" onClick={save} className="btn btn-signal">
                    Save session <span aria-hidden>→</span>
                  </button>
                )}
                <button type="button" onClick={() => window.location.reload()} className="btn btn-ghost">
                  Do it again
                </button>
                <button type="button" onClick={() => navigate("/session", "Opening exercises")} className="btn btn-ghost">
                  Discard
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
