"use client";

import RequireAuth from "@/components/auth/RequireAuth";
import Figure from "@/components/Figure";
import PoseDetector from "@/components/PoseDetector";
import SiteHeader from "@/components/ui/SiteHeader";
import { NavigationLink } from "@/components/ui/navigation-loader";
import { JOINTS, analyseDemo, saveCustom, type CustomDef, type DemoFrame } from "@/lib/custom-exercises";
import type { Landmark } from "@/lib/exercise-engine";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

const RECORD_SECONDS = 12;
const AREAS = ["Shoulder", "Elbow", "Hip", "Knee", "Back", "Balance", "Other"];
const jointLabel = (id: string) => JOINTS.find((j) => j.id === id)?.label ?? id;

type Phase = "setup" | "countdown" | "recording" | "result";

function say(text: string) {
  if (typeof speechSynthesis === "undefined") return;
  speechSynthesis.cancel();
  speechSynthesis.speak(new SpeechSynthesisUtterance(text));
}

function Teach() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [area, setArea] = useState("Knee");
  const [target, setTarget] = useState(10);
  const [phase, setPhase] = useState<Phase>("setup");
  const [count, setCount] = useState(3);
  const [elapsed, setElapsed] = useState(0);
  const [seen, setSeen] = useState(false);
  const [result, setResult] = useState<CustomDef | { error: string } | null>(null);
  const frames = useRef<DemoFrame[]>([]);
  const recording = useRef(false);
  const lastSeen = useRef(0);

  const onPose = useCallback((lm: Landmark[] | null) => {
    if (lm) lastSeen.current = performance.now();
    if (recording.current && lm) frames.current.push({ t: performance.now(), lm });
    return null;
  }, []);

  // "is anyone in view" indicator, polled so the camera loop never sets React state
  useEffect(() => {
    const id = window.setInterval(() => setSeen(performance.now() - lastSeen.current < 500), 300);
    return () => window.clearInterval(id);
  }, []);

  function start() {
    setResult(null);
    frames.current = [];
    setPhase("countdown");
    setCount(3);
    say("Get into the starting position. Three. Two. One.");
    let n = 3;
    const cd = window.setInterval(() => {
      n -= 1;
      if (n > 0) return setCount(n);
      window.clearInterval(cd);
      recording.current = true;
      setPhase("recording");
      say("Go. Two or three slow reps.");
      const t0 = performance.now();
      const rec = window.setInterval(() => {
        const s = (performance.now() - t0) / 1000;
        setElapsed(s);
        if (s < RECORD_SECONDS) return;
        window.clearInterval(rec);
        recording.current = false;
        say("Stop. Analysing.");
        setResult(analyseDemo(frames.current, { name, area, target }));
        setPhase("result");
      }, 100);
    }, 1000);
  }

  function save(def: CustomDef) {
    saveCustom(def);
    router.push(`/session/${def.key}`);
  }

  const ok = result && !("error" in result) ? result : null;

  return (
    <main className="px-4 py-4 sm:px-8">
      <SiteHeader />
      <div className="flex flex-col justify-between gap-4 py-10 md:flex-row md:items-end">
        <div>
          <NavigationLink href="/session" loadingLabel="Opening exercises" className="label hover:text-signal">
            ← All exercises
          </NavigationLink>
          <h1 className="display mt-6 text-[clamp(2.6rem,7vw,6rem)]">
            Teach a new <span className="accent">exercise</span>
          </h1>
        </div>
        <p className="max-w-md text-mute">
          Do the exercise once in front of the camera. PosePilot works out which joint moves, how far, what should stay
          still — then coaches and scores every rep against your demo.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="relative aspect-video overflow-hidden border-[1.5px] border-ink bg-night lg:col-span-7">
          <PoseDetector onPose={onPose} />
          <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-3">
            <span className={`label self-start px-2 py-1 ${seen ? "bg-ok text-night" : "bg-paper text-ink"}`}>
              {seen ? "Body in view" : "Step into view"}
            </span>
            {phase === "recording" && (
              <div className="bg-night/80 p-3 text-paper">
                <p className="label flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-bad blink" /> Recording · {Math.max(0, Math.ceil(RECORD_SECONDS - elapsed))}s
                </p>
                <div className="mt-2 h-1.5 bg-paper/15">
                  <div className="h-full bg-signal" style={{ width: `${Math.min(100, (elapsed / RECORD_SECONDS) * 100)}%` }} />
                </div>
              </div>
            )}
          </div>
          {phase === "countdown" && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <span key={count} className="animate-[count-in_1s_ease-out] font-mono text-[22vmin] leading-none text-paper">
                {count}
              </span>
            </div>
          )}
        </div>

        <div className="lg:col-span-5">
          {phase !== "result" ? (
            <div className="border-[1.5px] border-ink p-5">
              <p className="label mb-4">01 · Describe it</p>
              <label className="mb-4 block">
                <span className="label mb-2 block text-mute">Name</span>
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Seated knee extension" className="field" maxLength={60} />
              </label>
              <div className="mb-6 grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="label mb-2 block text-mute">Body area</span>
                  <select value={area} onChange={(e) => setArea(e.target.value)} className="field">
                    {AREAS.map((a) => (
                      <option key={a}>{a}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="label mb-2 block text-mute">Reps per set</span>
                  <input type="number" min={3} max={30} value={target} onChange={(e) => setTarget(Math.min(30, Math.max(3, Number(e.target.value) || 10)))} className="field" />
                </label>
              </div>

              <p className="label mb-3">02 · Record the demo</p>
              <ol className="mb-6 space-y-2 text-sm">
                {[
                  "Position the camera the way the patient will use it.",
                  "Start still, in the starting position.",
                  `Do 2–3 slow, perfect reps in ${RECORD_SECONDS} seconds, returning fully each time.`,
                ].map((t, i) => (
                  <li key={t} className="flex gap-3">
                    <span className="font-mono text-signal">0{i + 1}</span>
                    {t}
                  </li>
                ))}
              </ol>
              <button type="button" onClick={start} disabled={phase !== "setup" || !name.trim()} className="btn btn-signal w-full">
                {phase === "setup" ? <>Record demo <span aria-hidden>●</span></> : phase === "countdown" ? "Get ready…" : "Recording…"}
              </button>
              {!name.trim() && <p className="mt-2 text-xs text-mute">Give it a name first.</p>}
            </div>
          ) : ok ? (
            <div className="border-[1.5px] border-ink">
              <div className="flex items-center justify-between border-b-[1.5px] border-ink px-4 py-2">
                <span className="label">Learned from your demo</span>
                <span className="label text-ok">✓ Ready</span>
              </div>
              <Figure figure={ok.figure} name={ok.name} animate className="aspect-[4/3] w-full" />
              <dl className="divide-y divide-line border-t-[1.5px] border-ink text-sm">
                {[
                  ["Moving joint", `${jointLabel(ok.primary.joint)}${ok.primary.pair ? " (both sides)" : ""}`],
                  ["Range in demo", `${ok.primary.lo}° → ${ok.primary.hi}°${ok.primary.invert ? " (bending)" : ""}`],
                  ["Rep counts at", `${ok.primary.active}°, resets at ${ok.primary.rest}°`],
                  ["Reps found in demo", String(ok.demoReps)],
                  [
                    "Form checks",
                    [...ok.holds.map((h) => `${jointLabel(h.joint)} ${h.min}–${h.max}°`), ...(ok.primary.pair ? ["Both sides together"] : [])].join(" · ") || "None needed",
                  ],
                  ["Each rep scored", "Against your demo, by dynamic time warping"],
                ].map(([k, v]) => (
                  <div key={k} className="grid grid-cols-[9rem_1fr] gap-3 px-4 py-2.5">
                    <dt className="label pt-0.5 text-mute">{k}</dt>
                    <dd className="font-mono">{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="flex flex-wrap gap-3 border-t-[1.5px] border-ink p-4">
                <button type="button" onClick={() => save(ok)} className="btn btn-signal">
                  Save exercise <span aria-hidden>→</span>
                </button>
                <button type="button" onClick={() => setPhase("setup")} className="btn btn-ghost">
                  Record again
                </button>
              </div>
            </div>
          ) : (
            <div className="border-[1.5px] border-ink p-5">
              <p className="border-l-4 border-bad bg-bad/10 px-4 py-3">{result && "error" in result ? result.error : ""}</p>
              <button type="button" onClick={() => setPhase("setup")} className="btn mt-5">
                Record again
              </button>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

export default function TeachPage() {
  return (
    <RequireAuth>
      <Teach />
    </RequireAuth>
  );
}
