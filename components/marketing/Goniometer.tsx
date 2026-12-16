"use client";

import { motion, useMotionValueEvent, useScroll, useTransform } from "framer-motion";
import { useRef, useState } from "react";

// Pinned section: scrolling sweeps the arm through a goniometer, the protractor physios measure joints with.
const S = { x: 300, y: 230 }; // shoulder pivot
const ARM = 190;
const TARGET = 80;
const pt = (deg: number, r: number) => ({
  x: S.x + Math.sin((deg * Math.PI) / 180) * r,
  y: S.y + Math.cos((deg * Math.PI) / 180) * r,
});

const steps = [
  { from: 0, title: "Rest", body: "Arms by your sides. PosePilot waits until you're still before counting." },
  { from: 40, title: "Lifting", body: "Most people stop short around here. If you do, it tells you — out loud." },
  { from: TARGET, title: "Rep counted", body: "Past 80° the rep counts. Your highest angle becomes today's range of motion." },
];

export default function Goniometer() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const angle = useTransform(scrollYProgress, [0.08, 0.8], [0, 165], { clamp: true });
  const [deg, setDeg] = useState(0);
  useMotionValueEvent(angle, "change", (v) => setDeg(Math.round(v)));

  const elbow = pt(deg, ARM / 2);
  const hand = pt(deg, ARM);
  const w = pt(deg, 120);
  const reached = deg >= TARGET;
  const active = [...steps].reverse().find((s) => deg >= s.from)!;

  return (
    <section ref={ref} className="relative h-[300vh] border-t-[1.5px] border-ink bg-paper-2">
      <div className="sticky top-0 grid h-[100svh] content-center items-center gap-4 overflow-hidden px-4 py-6 sm:px-8 lg:grid-cols-12 lg:gap-6">
        <div className="lg:col-span-5">
          <p className="label mb-6">§ 02 — Range of motion</p>
          <h2 className="display text-[clamp(2.2rem,4.6vw,4.4rem)]">
            Every <span className="accent">degree</span> counts.
          </h2>
          <p className={`mt-4 font-mono text-[clamp(3.5rem,11vw,10rem)] lg:mt-6 leading-none tabular-nums transition-colors duration-300 ${reached ? "text-ok" : "text-ink"}`}>
            {String(deg).padStart(3, "0")}°
          </p>
          <p className="mt-4 max-w-md border-l-[3px] border-signal pl-4 lg:hidden">
            <span className="font-bold">{active.title}.</span> <span className="text-sm text-mute">{active.body}</span>
          </p>
          <ol className="mt-6 hidden max-w-md space-y-3 lg:block">
            {steps.map((s) => (
              <li key={s.title} className={`border-l-[3px] pl-4 transition-all duration-300 ${s === active ? "border-signal opacity-100" : "border-transparent opacity-35"}`}>
                <p className="font-bold">{s.title}</p>
                <p className="text-sm leading-relaxed text-mute">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>

        <div className="relative lg:col-span-7">
          <svg viewBox="0 0 650 600" className="mx-auto max-h-[52vh] w-full max-w-[680px] lg:max-h-none" role="img" aria-label={`Arm raised to ${deg} degrees`}>
            {/* protractor scale, 0° (arm down) to 180° (arm overhead) */}
            <path d={`M ${pt(0, 230).x} ${pt(0, 230).y} A 230 230 0 0 0 ${pt(180, 230).x} ${pt(180, 230).y}`} fill="none" stroke="var(--color-ink)" strokeWidth="1.5" />
            {Array.from({ length: 37 }, (_, i) => {
              const d = i * 5;
              const major = d % 30 === 0;
              const a = pt(d, 230);
              const b = pt(d, major ? 212 : 220);
              const l = pt(d, 254);
              return (
                <g key={d}>
                  <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--color-ink)" strokeWidth={major ? 1.6 : 0.8} opacity={d <= deg ? 1 : 0.35} />
                  {major && (
                    <text x={l.x} y={l.y + 5} textAnchor="middle" fontSize="14" fontFamily="var(--font-mono)" fill="var(--color-mute)">
                      {d}
                    </text>
                  )}
                </g>
              );
            })}
            {/* target mark */}
            {(() => {
              const a = pt(TARGET, 238);
              const b = pt(TARGET, 196);
              const l = pt(TARGET, 290);
              return (
                <g>
                  <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--color-ok)" strokeWidth="3" />
                  <text x={l.x} y={l.y + 4} textAnchor="middle" fontSize="12" fontFamily="var(--font-mono)" fill="var(--color-ok)">
                    80° REP
                  </text>
                </g>
              );
            })()}

            {/* swept wedge */}
            <path
              d={`M ${S.x} ${S.y} L ${pt(0, 120).x} ${pt(0, 120).y} A 120 120 0 0 0 ${w.x} ${w.y} Z`}
              fill={reached ? "var(--color-ok)" : "var(--color-signal)"}
              opacity="0.16"
            />
            <path d={`M ${pt(0, 120).x} ${pt(0, 120).y} A 120 120 0 0 0 ${w.x} ${w.y}`} fill="none" stroke={reached ? "var(--color-ok)" : "var(--color-signal)"} strokeWidth="2.5" />

            {/* figure */}
            <g stroke="var(--color-ink)" strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" fill="none">
              <path d="M200 230 L300 230 M210 232 L222 400 M290 232 L278 400 M222 400 L278 400 M228 400 L226 560 M272 400 L274 560" />
              <path d="M200 230 L188 320 L184 400" />
              <line x1={S.x} y1={S.y} x2={elbow.x} y2={elbow.y} />
              <line x1={elbow.x} y1={elbow.y} x2={hand.x} y2={hand.y} />
              <line x1="250" y1="200" x2="250" y2="228" />
            </g>
            <circle cx="250" cy="160" r="38" fill="var(--color-ink)" />
            {[S, elbow, hand].map((p, i) => (
              <circle key={i} cx={p.x} cy={p.y} r="6" fill="var(--color-paper-2)" stroke="var(--color-ink)" strokeWidth="2" />
            ))}
            <circle cx={S.x} cy={S.y} r="9" fill={reached ? "var(--color-ok)" : "var(--color-signal)"} />
          </svg>
          <motion.p
            animate={{ opacity: reached ? 1 : 0, scale: reached ? 1 : 0.8, rotate: reached ? -6 : 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 18 }}
            className="label absolute left-0 top-0 border-2 border-ok px-3 py-2 text-[13px] text-ok lg:left-auto lg:right-[6%] lg:top-[8%]"
          >
            Rep 1 counted
          </motion.p>
        </div>
      </div>
    </section>
  );
}
