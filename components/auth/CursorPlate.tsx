"use client";

import Figure from "@/components/Figure";
import { angle, createRepCounter } from "@/lib/exercise-engine";
import { exercises, type FigurePose } from "@/lib/exercises";
import { useEffect, useRef, useState } from "react";

const base = exercises["shoulder-abduction"].figure.from;
const UPPER = 14;
const ARM = 27;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Both arms abducted to `deg` (0 = by the sides), head nudged toward the cursor. */
function armsAt(deg: number, look: [number, number]): FigurePose {
  const r = (deg * Math.PI) / 180;
  const s = Math.sin(r), c = Math.cos(r);
  const [lx, ly] = base.ls, [rx, ry] = base.rs;
  return {
    ...base,
    head: [base.head[0] + look[0], base.head[1] + look[1]],
    le: [lx - s * UPPER, ly + c * UPPER], lw: [lx - s * ARM, ly + c * ARM],
    re: [rx + s * UPPER, ry + c * UPPER], rw: [rx + s * ARM, ry + c * ARM],
  };
}
// hands over the eyes while a password is being typed
const covering: FigurePose = { ...base, le: [36, 30], lw: [47, 13.5], re: [64, 30], rw: [53, 13.5] };

// one hand to the forehead, head dropped: the "that rep didn't count" face
const facepalm: FigurePose = { ...base, head: [50, 14.5], re: [65, 22], rw: [53, 13.5] };
const OOPS_MS = 2400;
const CHEER_MS = 1600;
/** Delay a redirect so the plate can celebrate first. Skipped when the plate isn't on screen or motion is reduced. */
export function celebrate(line: string): Promise<void> {
  window.dispatchEvent(new CustomEvent("pp:figure-cheer", { detail: line }));
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return new Promise((r) => setTimeout(r, reduced ? 0 : CHEER_MS));
}

/** Physio-flavoured one-liner for a validation failure. */
/** Make every plate figure on the page stumble; `message` picks the one-liner (see quipFor). */
export const stumbleFigure = (message: string) => window.dispatchEvent(new CustomEvent("pp:figure-oops", { detail: message }));

export function quipFor(message: string, field?: HTMLInputElement): string {
  const v = field?.validity;
  if (/broken|incomplete/i.test(message)) return "That link is missing a few reps. Ask for a fresh one.";
  if (/exercise link/i.test(message)) return "Wrong plate. That link is for the patient.";
  if (v?.valueMissing) return "Skipped a field. That's a skipped rep.";
  if (v?.typeMismatch) return "Half an email is a partial rep. Finish it.";
  if (v?.tooShort || /at least 6/i.test(message)) return "Needs more range: 6 characters minimum.";
  if (/match/i.test(message)) return "Those two don't line up. Like a wobbly squat.";
  if (/invalid login|credentials|password/i.test(message)) return "Wrong password. That rep doesn't count.";
  if (/already|registered|exists/i.test(message)) return "We've met before. Try logging in.";
  return "Ouch. Pain score 6/10. Try again.";
}

const isPassword = (el: Element | null) => el instanceof HTMLInputElement && el.type === "password";

/** Auth-screen plate: the figure lifts its arms toward the cursor, counts reps past 80°, and looks away from passwords. */
/** `compact`: the phone layout, a small plate beside its meter, no crosshair. */
/** `hint` replaces the idle line under the meter (e.g. a nudge on the dashboard). */
export default function CursorPlate({ compact = false, hint }: { compact?: boolean; hint?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [pose, setPose] = useState<FigurePose>(base);
  const [deg, setDeg] = useState(0);
  const [reps, setReps] = useState(0);
  const [flash, setFlash] = useState(0);
  const [shy, setShy] = useState(false);
  const [oops, setOops] = useState<{ n: number; quip: string } | null>(null);
  const [cheer, setCheer] = useState<string | null>(null);
  const [hair, setHair] = useState<[number, number, number, number] | null>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let counter = createRepCounter(30, 80);
    let repBase = 0;
    // a fresh counter starts unarmed, so arms coming down from a celebration don't count as a rep
    const disarm = () => {
      repBase += counter.reps;
      counter = createRepCounter(30, 80);
    };
    let target = { deg: 0, look: [0, 0] as [number, number] };
    let cur = { ...target, deg: 0 };
    let hidden = isPassword(document.activeElement);
    let shown: FigurePose = base;
    let id = 0;
    let oopsUntil = 0;
    let oopsTimer = 0;
    let cheering = false;
    let cheerTimer = 0;
    const onSuccess = (e: Event) => {
      cheering = true;
      disarm();
      oopsUntil = 0;
      setOops(null);
      setCheer((e as CustomEvent<string>).detail || "Set complete.");
      // auth pages navigate away before this; pages that stay (the clinic) get their figure back
      window.clearTimeout(cheerTimer);
      cheerTimer = window.setTimeout(() => {
        cheering = false;
        setCheer(null);
      }, CHEER_MS + 900);
    };

    const stumble = (quip: string) => {
      if (performance.now() < oopsUntil - OOPS_MS + 300) return; // several invalid fields at once = one stumble
      oopsUntil = performance.now() + OOPS_MS;
      setOops((o) => ({ n: (o?.n ?? 0) + 1, quip }));
      window.clearTimeout(oopsTimer);
      oopsTimer = window.setTimeout(() => setOops(null), OOPS_MS);
    };
    const onInvalid = (e: Event) => stumble(quipFor("", e.target as HTMLInputElement));
    const onError = (e: Event) => stumble(quipFor((e as CustomEvent<string>).detail ?? ""));

    const move = (e: PointerEvent) => {
      const r = box.current?.getBoundingClientRect();
      if (!r?.width) return; // this copy is hidden (desktop vs phone layout)
      const x = ((e.clientX - r.left) / r.width) * 100;
      const y = ((e.clientY - r.top) / r.height) * 100;
      const sh = x < 50 ? base.ls : base.rs;
      const dx = Math.abs(x - sh[0]);
      const dy = y - sh[1];
      target = {
        deg: clamp((Math.atan2(dx, dy) * 180) / Math.PI, 0, 170),
        look: [clamp((x - 50) * 0.05, -2.5, 2.5), clamp((y - 13) * 0.03, -1.5, 1.5)],
      };
      const p = panel.current?.getBoundingClientRect();
      const inside = p && e.clientX >= p.left && e.clientX <= p.right && e.clientY >= p.top && e.clientY <= p.bottom;
      setHair(inside ? [e.clientX - p.left, e.clientY - p.top, (e.clientX - p.left) / p.width, (e.clientY - p.top) / p.height] : null);
    };
    const focus = () => {
      hidden = isPassword(document.activeElement);
      setShy(hidden);
    };
    const blur = () => setTimeout(focus);

    const tick = () => {
      // the other layout's copy is display:none; don't animate it
      if (!box.current?.offsetWidth) {
        id = requestAnimationFrame(tick);
        return;
      }
      // ease toward the cursor so the arm moves like a limb, not a pointer
      cur = {
        deg: cur.deg + (target.deg - cur.deg) * 0.14,
        look: [cur.look[0] + (target.look[0] - cur.look[0]) * 0.14, cur.look[1] + (target.look[1] - cur.look[1]) * 0.14],
      };
      const stumbling = performance.now() < oopsUntil;
      const want = cheering ? armsAt(150, [0, -1]) : stumbling ? facepalm : hidden ? covering : armsAt(cur.deg, cur.look);
      const next = {} as FigurePose;
      for (const k of Object.keys(want) as (keyof FigurePose)[]) {
        next[k] = [shown[k][0] + (want[k][0] - shown[k][0]) * 0.22, shown[k][1] + (want[k][1] - shown[k][1]) * 0.22];
      }
      shown = next;
      setPose(next);
      if (!hidden && !stumbling && !cheering) {
        // same hip–shoulder–elbow angle the plate's protractor shows
        const a = angle({ x: next.lh[0], y: next.lh[1] }, { x: next.ls[0], y: next.ls[1] }, { x: next.le[0], y: next.le[1] });
        setDeg(Math.round(a));
        if (counter.update(a) === "rep") {
          setReps(repBase + counter.reps);
          setFlash((f) => f + 1);
        }
      }
      id = requestAnimationFrame(tick);
    };

    focus();
    id = requestAnimationFrame(tick);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerdown", move); // taps on phones
    document.addEventListener("focusin", focus);
    document.addEventListener("focusout", blur);
    document.addEventListener("invalid", onInvalid, true); // native required / email / minLength checks
    window.addEventListener("pp:figure-oops", onError); // server and custom errors, from <Notice tone="bad">
    window.addEventListener("pp:figure-cheer", onSuccess);
    return () => {
      window.clearTimeout(oopsTimer);
      window.clearTimeout(cheerTimer);
      document.removeEventListener("invalid", onInvalid, true);
      window.removeEventListener("pp:figure-oops", onError);
      window.removeEventListener("pp:figure-cheer", onSuccess);
      cancelAnimationFrame(id);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", move);
      document.removeEventListener("focusin", focus);
      document.removeEventListener("focusout", blur);
    };
  }, []);

  const inRange = deg >= 80;

  return (
    <>
    {/* crosshair layer spans the whole panel, under the text */}
    <div ref={panel} aria-hidden className={compact ? "hidden" : "pointer-events-none absolute inset-0"}>
      {hair && (
        <div>
          <span className="absolute inset-y-0 w-px bg-paper/15" style={{ left: hair[0] }} />
          <span className="absolute inset-x-0 h-px bg-paper/15" style={{ top: hair[1] }} />
          <span
            className="absolute h-6 w-6 -translate-x-1/2 -translate-y-1/2 border border-signal"
            style={{ left: hair[0], top: hair[1] }}
          />
        </div>
      )}
    </div>

    {/* plate + meter sit in the panel's flow, between header and headline, sized to the viewport so they never collide */}
    <div className={compact ? "relative flex items-center gap-4" : "relative flex flex-1 flex-col items-center justify-center py-8"}>
      <div ref={box} className={`relative aspect-square ${compact ? "h-32 shrink-0 touch-none sm:h-40" : "h-[min(24rem,34vh)]"}`}>
        {/* on a validation error: loses balance (pivots on the feet) and every bone goes red, like a bad rep in live tracking */}
        <div
          key={cheer ? "cheer" : (oops?.n ?? 0)}
          className={`absolute inset-0 ${
            cheer
              ? "origin-bottom animate-[hop_0.8s_ease-out_2] [--color-paper:var(--color-ok)]"
              : oops
                ? "origin-[50%_88%] animate-[wobble_0.9s_ease-in-out] [--color-paper:var(--color-bad)]"
                : ""
          }`}
        >
        <Figure
          figure={{ view: "front", from: pose, to: pose, arc: ["lh", "ls", "le"] }}
          name="Shoulder abduction"
          dark
          showArc={!shy && !oops && !cheer}
          className="h-full w-full opacity-90"
        />
        {(shy || oops) && (
          // forearms drawn over the head, so the hands actually cover the eyes
          <svg viewBox="0 0 100 100" aria-hidden className="pointer-events-none absolute inset-0 h-full w-full opacity-90">
            {(["l", "r"] as const).map((sd) => {
              const e = pose[`${sd}e`], w = pose[`${sd}w`];
              return (
                <g key={sd}>
                  <line x1={e[0]} y1={e[1]} x2={w[0]} y2={w[1]} stroke="var(--color-paper)" strokeWidth="3" strokeLinecap="round" />
                  <circle cx={w[0]} cy={w[1]} r="1.8" fill="var(--color-paper)" stroke="var(--color-night)" strokeWidth="0.6" />
                </g>
              );
            })}
          </svg>
        )}
        </div>
        {cheer && !compact && (
          <span className="label pointer-events-none absolute bottom-[14%] right-[-12%] animate-[stamp_2.2s_ease-out_forwards] border-2 border-ok bg-night px-3 py-1 text-sm text-ok">
            ✓ Set complete
          </span>
        )}
        {oops && !cheer && !compact && (
          <span key={`x${oops.n}`} className="label pointer-events-none absolute right-[4%] top-[8%] animate-[stamp_2.2s_ease-out_forwards] border-2 border-bad bg-night px-3 py-1 text-sm text-bad">
            ✕ Form
          </span>
        )}
        {flash > 0 && !oops && !cheer && !compact && (
          <span key={flash} className="label pointer-events-none absolute bottom-[14%] right-[6%] animate-[stamp_1.1s_ease-out_forwards] border-2 border-ok bg-night px-3 py-1 text-sm text-ok">
            Rep {reps}
          </span>
        )}
      </div>

      <div className={`font-mono text-xs text-paper/70 ${compact ? "min-w-0 flex-1" : "mt-4 h-12 w-[max(19rem,min(24rem,34vh))]"}`}>
        {cheer ? (
          <div role="status" className="text-ok">
            <div className="flex justify-between">
              <span>Set complete</span>
              <span>10/10</span>
            </div>
            <div className="mt-1.5 h-1 bg-paper/15">
              <div className="h-full origin-left animate-[grow_0.6s_ease-out] bg-ok" />
            </div>
            <p className="mt-1.5 text-paper">{cheer}</p>
          </div>
        ) : oops ? (
          <p role="status" className="text-sm leading-snug text-bad">{oops.quip}</p>
        ) : shy ? (
          <p className="text-paper">Not looking. Your password stays yours.</p>
        ) : (
          <>
            <div className="flex justify-between">
              <span>Shoulder</span>
              <span className={inRange ? "text-ok" : "text-paper"}>{deg}°</span>
            </div>
            <div className="relative mt-1.5 h-1 bg-paper/15">
              <div className={`h-full ${inRange ? "bg-ok" : "bg-signal"}`} style={{ width: `${(deg / 170) * 100}%` }} />
              <span className="absolute -top-1 h-3 w-px bg-paper" style={{ left: `${(80 / 170) * 100}%` }} />
            </div>
            <div className="mt-1.5 flex justify-between">
              <span>{reps ? `Reps ${reps}` : (hint ?? (compact ? "Drag the arm up past 80°" : "Raise the cursor above the shoulder"))}</span>
              <span>target 80°</span>
            </div>
          </>
        )}
      </div>
    </div>
    </>
  );
}
