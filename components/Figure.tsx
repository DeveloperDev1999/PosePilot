"use client";

import { angle } from "@/lib/exercise-engine";
import { exercises, type Exercise, type ExerciseKey, type FigurePose } from "@/lib/exercises";
import { useEffect, useState } from "react";

type J = keyof FigurePose;
type P = [number, number];

// Kinematic chain rooted at the feet, so limbs rotate instead of shrinking mid-motion.
const PARENT: Partial<Record<J, J>> = {
  lk: "la", rk: "ra", lh: "lk", rh: "rk", ls: "lh", rs: "rh", le: "ls", re: "rs", lw: "le", rw: "re",
};
const ORDER: J[] = ["la", "ra", "lk", "rk", "lh", "rh", "ls", "rs", "le", "re", "lw", "rw", "head"];
const BONES: [J, J][] = [
  ["ls", "rs"], ["lh", "rh"], ["ls", "lh"], ["rs", "rh"],
  ["ls", "le"], ["le", "lw"], ["rs", "re"], ["re", "rw"],
  ["lh", "lk"], ["lk", "la"], ["rh", "rk"], ["rk", "ra"],
];

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const neck = (p: FigurePose): P => [(p.ls[0] + p.rs[0]) / 2, (p.ls[1] + p.rs[1]) / 2];

function interpolate(from: FigurePose, to: FigurePose, t: number): FigurePose {
  const out = {} as FigurePose;
  for (const j of ORDER) {
    const parent = PARENT[j];
    const base: [P, P, P] | null = parent
      ? [out[parent], from[parent], to[parent]]
      : j === "head"
        ? [neck(out), neck(from), neck(to)]
        : null;
    if (!base) {
      out[j] = [lerp(from[j][0], to[j][0], t), lerp(from[j][1], to[j][1], t)];
      continue;
    }
    const [now, pf, pt] = base;
    const a0 = Math.atan2(from[j][1] - pf[1], from[j][0] - pf[0]);
    let a1 = Math.atan2(to[j][1] - pt[1], to[j][0] - pt[0]);
    if (a1 - a0 > Math.PI) a1 -= 2 * Math.PI;
    if (a0 - a1 > Math.PI) a1 += 2 * Math.PI;
    const r = lerp(Math.hypot(from[j][0] - pf[0], from[j][1] - pf[1]), Math.hypot(to[j][0] - pt[0], to[j][1] - pt[1]), t);
    const a = lerp(a0, a1, t);
    out[j] = [now[0] + Math.cos(a) * r, now[1] + Math.sin(a) * r];
  }
  return out;
}

function useCycle(enabled: boolean, period = 3600) {
  const [t, setT] = useState(1);
  useEffect(() => {
    if (!enabled || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let id = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const phase = ((now - start) % period) / period;
      // ease in-out with a short pause at each end
      const x = Math.min(Math.max((Math.abs(phase * 2 - 1) - 0.1) / 0.8, 0), 1);
      setT(1 - (x * x * (3 - 2 * x)));
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [enabled, period]);
  return t;
}

export default function Figure({
  exerciseKey,
  figure,
  name,
  animate = false,
  period = 3600,
  dark = false,
  showArc = true,
  className,
}: {
  exerciseKey?: ExerciseKey;
  /** Pass a figure directly (taught exercises) instead of a built-in key. */
  figure?: Exercise["figure"];
  name?: string;
  animate?: boolean;
  /** ms for one full rest → peak → rest movement */
  period?: number;
  dark?: boolean;
  showArc?: boolean;
  className?: string;
}) {
  const fig = figure ?? exercises[exerciseKey ?? "shoulder-abduction"].figure;
  const label = name ?? (exerciseKey ? exercises[exerciseKey].name : "Exercise");
  const t = useCycle(animate, period);
  const { from, to, arc, view, prop } = fig;
  const p = interpolate(from, to, animate ? t : 1);
  const ink = dark ? "var(--color-paper)" : "var(--color-ink)";
  const bg = dark ? "var(--color-night)" : "var(--color-paper)";
  const pt = (j: J) => ({ x: p[j][0], y: p[j][1] });
  const deg = Math.round(angle(pt(arc[0]), pt(arc[1]), pt(arc[2])));

  // protractor arc at the measured joint
  const [ax, ay] = p[arc[1]];
  const a1 = Math.atan2(p[arc[0]][1] - ay, p[arc[0]][0] - ax);
  const a2 = Math.atan2(p[arc[2]][1] - ay, p[arc[2]][0] - ax);
  let sweep = a2 - a1;
  if (sweep > Math.PI) sweep -= 2 * Math.PI;
  if (sweep < -Math.PI) sweep += 2 * Math.PI;
  const R = 8;
  const arcPath = `M ${ax + Math.cos(a1) * R} ${ay + Math.sin(a1) * R} A ${R} ${R} 0 0 ${sweep > 0 ? 1 : 0} ${ax + Math.cos(a2) * R} ${ay + Math.sin(a2) * R}`;
  const far = (j: J) => view === "side" && j.startsWith("r");

  return (
    <svg viewBox="0 0 100 100" className={className} role="img" aria-label={`${label} illustration`}>
      {/* ruler */}
      {Array.from({ length: 11 }, (_, i) => (
        <line key={i} x1="2" x2={i % 5 ? 3.5 : 5} y1={5 + i * 8.5} y2={5 + i * 8.5} stroke={ink} strokeWidth="0.3" opacity="0.5" />
      ))}
      <line x1="8" x2="96" y1="90.5" y2="90.5" stroke={ink} strokeWidth="0.35" strokeDasharray="1 1.4" opacity="0.6" />

      {prop === "chair" && (
        <g stroke={ink} strokeWidth="1" fill="none" opacity="0.45" strokeLinecap="square">
          <path d="M24 46 V90 M24 73 H46 M44 73 V90" />
        </g>
      )}

      <g strokeLinecap="round" strokeLinejoin="round">
        {BONES.map(([a, b]) => (
          <line
            key={a + b}
            x1={p[a][0]} y1={p[a][1]} x2={p[b][0]} y2={p[b][1]}
            stroke={ink}
            strokeWidth="3"
            opacity={far(a) || far(b) ? 0.35 : 1}
          />
        ))}
        <line x1={neck(p)[0]} y1={neck(p)[1]} x2={p.head[0]} y2={p.head[1] + 5} stroke={ink} strokeWidth="3" />
        <circle cx={p.head[0]} cy={p.head[1]} r="6" fill={ink} />
        {ORDER.filter((j) => j !== "head" && !far(j)).map((j) => (
          <circle key={j} cx={p[j][0]} cy={p[j][1]} r="1.25" fill={bg} stroke={ink} strokeWidth="0.6" />
        ))}
      </g>

      {showArc && (
        <g>
          <path d={arcPath} fill="none" stroke="var(--color-signal)" strokeWidth="1.2" />
          <circle cx={ax} cy={ay} r="1.6" fill="var(--color-signal)" />
          <text x="96" y="9" textAnchor="end" fontSize="7" fontFamily="var(--font-mono)" fill="var(--color-signal)">
            {deg}°
          </text>
        </g>
      )}
    </svg>
  );
}
