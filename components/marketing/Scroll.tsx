"use client";

import Figure from "@/components/Figure";
import type { Exercise, ExerciseKey, FigurePose } from "@/lib/exercises";
import { AnimatePresence, motion, useInView, useReducedMotion, useScroll, useTransform, type MotionValue } from "framer-motion";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

const ease = [0.2, 0.8, 0.2, 1] as const;

export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  return <motion.div style={{ scaleX: scrollYProgress }} className="no-print fixed inset-x-0 top-0 z-50 h-[3px] origin-left bg-signal" />;
}

export function Reveal({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-10% 0px" }}
      transition={{ duration: 0.8, ease, delay }}
    >
      {children}
    </motion.div>
  );
}

/** Each line slides up out of a mask when the heading enters view. */
export function RevealLines({ lines, className }: { lines: ReactNode[]; className?: string }) {
  return (
    <motion.h2 className={className} initial="hidden" whileInView="show" viewport={{ once: true, margin: "-12% 0px" }} transition={{ staggerChildren: 0.09 }}>
      {lines.map((line, i) => (
        <span key={i} className="block overflow-hidden pb-[0.06em]">
          <motion.span
            className="inline-block"
            variants={{ hidden: { y: "105%" }, show: { y: 0, transition: { duration: 0.85, ease } } }}
          >
            {line}
          </motion.span>
        </span>
      ))}
    </motion.h2>
  );
}

function Word({ children, progress, range }: { children: string; progress: MotionValue<number>; range: [number, number] }) {
  const opacity = useTransform(progress, range, [0.14, 1]);
  return (
    <motion.span style={{ opacity }} className="inline-block">
      {children}&nbsp;
    </motion.span>
  );
}

/** Words darken one by one as the paragraph scrolls through the viewport. */
export function ScrollWords({ text, className }: { text: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.85", "end 0.45"] });
  const words = text.split(" ");
  return (
    <p ref={ref} className={className}>
      {words.map((w, i) => (
        <Word key={i} progress={scrollYProgress} range={[i / words.length, (i + 1) / words.length]}>
          {w}
        </Word>
      ))}
    </p>
  );
}

/** Vertical heartbeat trace that draws as you scroll, with a beat at each step. */
export function PulseSteps({ steps }: { steps: [string, string][] }) {
  const ref = useRef<HTMLOListElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.75", "end 0.55"] });
  const n = steps.length;
  let d = "M40 0";
  steps.forEach((_, i) => {
    const y = ((i + 0.5) / n) * 1000;
    d += ` V${y - 40} L28 ${y - 18} L58 ${y + 6} L30 ${y + 30} L40 ${y + 40}`;
  });
  d += " V1000";

  return (
    <ol ref={ref} className="relative grid grid-cols-[56px_1fr] sm:grid-cols-[80px_1fr]">
      <svg viewBox="0 0 80 1000" preserveAspectRatio="none" className="row-span-full h-full w-full" aria-hidden="true">
        <path d={d} fill="none" stroke="var(--color-line)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        <motion.path d={d} fill="none" stroke="var(--color-signal)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" style={{ pathLength: scrollYProgress }} />
      </svg>
      <div className="col-start-2 row-start-1 grid">
        {steps.map(([h, b], i) => (
          <motion.li
            key={h}
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: "-25% 0px" }}
            transition={{ duration: 0.7, ease }}
            className="flex min-h-[38vh] flex-col justify-center border-b border-line py-10 pl-4 last:border-0 sm:pl-10"
          >
            <span className="font-mono text-sm text-signal">Step 0{i + 1}</span>
            <h3 className="mt-3 text-[clamp(1.8rem,3.4vw,3rem)] font-extrabold uppercase leading-none tracking-tight [font-stretch:115%]">{h}</h3>
            <p className="mt-4 max-w-lg text-lg leading-relaxed text-mute">{b}</p>
          </motion.li>
        ))}
      </div>
    </ol>
  );
}

export function PlateCard({
  exerciseKey, plate, name, area, usedFor, target, index,
}: { exerciseKey: ExerciseKey; plate: string; name: string; area: string; usedFor: string; target: string; index: number }) {
  const [hover, setHover] = useState(false);
  return (
    <motion.article
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      initial={{ opacity: 0, y: 60 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-8% 0px" }}
      transition={{ duration: 0.8, ease, delay: index * 0.1 }}
      className="group flex flex-col bg-paper"
    >
      <div className="flex justify-between px-4 pt-4">
        <span className="label">Plate {plate}</span>
        <span className="label text-mute">{area}</span>
      </div>
      <Figure exerciseKey={exerciseKey} animate={hover} className="aspect-square w-full" />
      <div className="flex-1 border-t-[1.5px] border-ink p-4 transition-colors duration-300 group-hover:bg-ink group-hover:text-paper">
        <h3 className="text-xl font-bold">{name}</h3>
        <p className="mt-1 text-sm opacity-70">{usedFor}</p>
        <p className="label mt-4">{target}</p>
      </div>
    </motion.article>
  );
}

type Row = { date: string; name: string; result: string; rom: string; form: number; pain: string };

export function ReportRows({ rows }: { rows: Row[] }) {
  return (
    <motion.tbody initial="hidden" whileInView="show" viewport={{ once: true, margin: "-15% 0px" }} transition={{ staggerChildren: 0.14, delayChildren: 0.2 }}>
      {rows.map((r) => (
        <motion.tr
          key={r.date + r.name + r.rom}
          variants={{ hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0, transition: { duration: 0.5, ease } } }}
          className="border-t border-line"
        >
          <td className="py-2.5">{r.date}</td>
          <td className="font-sans font-semibold">{r.name}</td>
          <td>{r.result}</td>
          <td className="text-signal">{r.rom}</td>
          <td>
            <motion.span
              variants={{ hidden: { width: 0 }, show: { width: r.form / 2.5, transition: { duration: 0.9, ease } } }}
              className="inline-block h-2 bg-ink align-middle"
            />{" "}
            {r.form}%
          </td>
          <td>{r.pain}</td>
        </motion.tr>
      ))}
    </motion.tbody>
  );
}

/** Camera-viewfinder corners that close in on their content as it scrolls into place. */
export function Viewfinder({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "center center"] });
  const gap = useTransform(scrollYProgress, [0, 1], [70, 0]);
  const neg = useTransform(gap, (g) => -g);
  const corner = "absolute h-10 w-10 border-signal";
  return (
    <div ref={ref} className="relative p-6 sm:p-10">
      <motion.span style={{ x: neg, y: neg }} className={`${corner} left-0 top-0 border-l-[3px] border-t-[3px]`} />
      <motion.span style={{ x: gap, y: neg }} className={`${corner} right-0 top-0 border-r-[3px] border-t-[3px]`} />
      <motion.span style={{ x: neg, y: gap }} className={`${corner} bottom-0 left-0 border-b-[3px] border-l-[3px]`} />
      <motion.span style={{ x: gap, y: gap }} className={`${corner} bottom-0 right-0 border-b-[3px] border-r-[3px]`} />
      {children}
    </div>
  );
}

const HeroIndex = createContext(0);

/**
 * One timer for the hero: the headline word and the plate figure change together every `interval` ms.
 * The first change waits for the intro to finish (or not, on repeat visits).
 */
export function HeroCycle({ count, interval = 1500, children }: { count: number; interval?: number; children: ReactNode }) {
  const [i, setI] = useState(0);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) return;
    let tick = 0;
    const introSeen = document.documentElement.dataset.introSeen === "1";
    const start = window.setTimeout(() => {
      setI(1);
      tick = window.setInterval(() => setI((v) => (v + 1) % count), interval);
    }, (introSeen ? 300 : 2300) + interval);
    return () => {
      window.clearTimeout(start);
      window.clearInterval(tick);
    };
  }, [count, interval, reduced]);

  return <HeroIndex.Provider value={i}>{children}</HeroIndex.Provider>;
}

/** The last word of the hero headline. Screen readers get the static headline instead. */
export function RotatingWord({ words }: { words: string[] }) {
  const word = words[useContext(HeroIndex) % words.length];
  return (
    <motion.span layout transition={{ duration: 0.5, ease }} className="relative inline-flex overflow-hidden pb-[0.12em] align-bottom" aria-hidden="true">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={word}
          initial={{ y: "105%", rotate: 4 }}
          animate={{ y: 0, rotate: 0 }}
          exit={{ y: "-105%", rotate: -4 }}
          transition={{ duration: 0.6, ease }}
          className="accent inline-block origin-bottom-left"
        >
          {word}
        </motion.span>
      </AnimatePresence>
    </motion.span>
  );
}

type HeroPlateItem = { key: string; plate: string; name: string; caption: string; figure?: Exercise["figure"] };

/** The hero's plate: swaps to the exercise that matches the current headline word. */
export function HeroPlate({ items, interval = 1500 }: { items: HeroPlateItem[]; interval?: number }) {
  const item = items[useContext(HeroIndex) % items.length];
  const swap = { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -8 }, transition: { duration: 0.35, ease } };
  return (
    <figure className="crop fade-late relative min-w-0 self-end border-[1.5px] border-ink bg-paper lg:col-span-5">
      <div className="flex items-center justify-between border-b-[1.5px] border-ink px-3 py-2">
        <span className="label relative h-4 flex-1 overflow-hidden">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span key={item.key} {...swap} className="absolute inset-0 whitespace-nowrap">
              Plate {item.plate} · {item.name}
            </motion.span>
          </AnimatePresence>
        </span>
        <span className="label flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-signal blink" /> Live angle
        </span>
      </div>
      <div className="relative aspect-square w-full">
        <AnimatePresence initial={false}>
          <motion.div
            key={item.key}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.03 }}
            transition={{ duration: 0.4, ease }}
            className="absolute inset-0"
          >
            <Figure exerciseKey={item.figure ? undefined : (item.key as ExerciseKey)} figure={item.figure} name={item.name} animate period={interval} className="h-full w-full" />
          </motion.div>
        </AnimatePresence>
      </div>
      <figcaption className="relative h-12 overflow-hidden border-t-[1.5px] border-ink px-3 py-2 font-mono text-xs text-mute sm:h-10">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span key={item.key} {...swap} className="block">
            {item.caption}
          </motion.span>
        </AnimatePresence>
      </figcaption>
    </figure>
  );
}

/** Small signed credit for the footer: a short heartbeat runs into the name, which writes itself once in view. */
export function Signature({ name }: { name: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-10% 0px" });
  return (
    <div ref={ref} className={`sig ${inView ? "is-in" : ""}`}>
      <p className="label text-paper/45">Designed &amp; built by</p>
      <svg viewBox="0 0 500 110" className="mt-1 h-14 w-auto md:ml-auto" role="img" aria-label={name}>
        <path className="sig-ecg" pathLength={1} d="M0 78 H30 L38 78 L44 68 L50 78 L60 78 L66 84 L73 34 L81 100 L88 70 L95 78 H108" />
        <text className="sig-name" x="114" y="80" fontSize="70" style={{ fontFamily: "var(--font-instrument)", fontStyle: "italic" }}>
          {name}
        </text>
        <path className="sig-swash" pathLength={1} d="M118 96 C 210 106, 330 88, 470 94" />
      </svg>
    </div>
  );
}

/**
 * Elbow flexion, as if a physio had just taught it. Side view: a curl moves toward the camera,
 * so from the front the forearm would appear to swing outward.
 */
const standSide: FigurePose = {
  head: [49, 14], ls: [48, 27], rs: [48, 27], le: [48, 41], re: [48, 41], lw: [49, 54], rw: [49, 54],
  lh: [48, 54], rh: [48, 54], lk: [49, 71], rk: [49, 71], la: [48, 88], ra: [48, 88],
};
export const TAUGHT_FIGURE: Exercise["figure"] = {
  view: "side",
  from: standSide,
  to: { ...standSide, lw: [52, 29], rw: [52, 29] },
  arc: ["ls", "le", "lw"],
};

const learned = [
  ["Moving joint", "Both elbows"],
  ["Range in demo", "170° → 35° (bending)"],
  ["Rep counts at", "75°, resets at 130°"],
  ["Form checks", "Shoulders steady · Both sides together"],
];
const STAGES = ["Record", "Learn", "Coach"] as const;

/** Looping three-stage demo of teaching an exercise: record → learn → coach. Runs only while on screen. */
export function TeachDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: "-15% 0px" });
  const reduced = useReducedMotion();
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!inView || reduced) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 400);
    return () => window.clearInterval(id);
  }, [inView, reduced]);

  // 10 ticks (4 s) per stage
  const stage = Math.floor(tick / 10) % STAGES.length;
  const local = tick % 10;
  const reps = Math.min(3, Math.floor(local / 3) + 1);
  const scores = [91, 88, 94];

  return (
    <div ref={ref} className="border-[1.5px] border-ink bg-paper">
      <div className="flex border-b-[1.5px] border-ink">
        {STAGES.map((s, i) => (
          <span
            key={s}
            className={`label flex-1 border-r-[1.5px] border-ink px-3 py-2 transition-colors duration-300 last:border-r-0 ${
              i === stage ? "bg-ink text-paper" : "text-mute"
            }`}
          >
            0{i + 1} · {s}
          </span>
        ))}
      </div>

      <div className="relative grid sm:grid-cols-2">
        <div className="relative overflow-hidden border-b-[1.5px] border-ink sm:border-b-0 sm:border-r-[1.5px]">
          <Figure figure={TAUGHT_FIGURE} name="Elbow flexion" animate={stage !== 1} period={2400} className="aspect-square w-full" />
          {stage === 0 && (
            <span className="label absolute left-3 top-3 flex items-center gap-2 bg-ink px-2 py-1 text-paper">
              <span className="h-2 w-2 rounded-full bg-bad blink" /> Rec 00:{String(Math.min(12, local + 3)).padStart(2, "0")}
            </span>
          )}
          {stage === 1 && (
            <motion.span
              key={tick >= 10 ? "scan" : "s"}
              initial={{ top: "0%" }}
              animate={{ top: "100%" }}
              transition={{ duration: 1.6, repeat: Infinity, ease: "linear" }}
              className="absolute inset-x-0 h-[2px] bg-signal shadow-[0_0_0_6px_rgb(255_79_0/0.12)]"
            />
          )}
        </div>

        <div className="flex flex-col justify-center p-5">
          {stage === 0 && (
            <div>
              <p className="label text-mute">Physio records once</p>
              <p className="mt-3 text-2xl font-bold leading-snug">Two or three good reps, in front of any camera.</p>
              <div className="mt-6 h-1.5 bg-ink/10">
                <div className="h-full bg-bad transition-[width] duration-300" style={{ width: `${(local / 9) * 100}%` }} />
              </div>
            </div>
          )}
          {stage === 1 && (
            <dl className="space-y-3 font-mono text-sm">
              {learned.map(([k, v], i) => (
                <motion.div
                  key={k}
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: local >= i * 2 ? 1 : 0, x: local >= i * 2 ? 0 : 12 }}
                  transition={{ duration: 0.4, ease }}
                >
                  <dt className="label text-mute">{k}</dt>
                  <dd>{v}</dd>
                </motion.div>
              ))}
            </dl>
          )}
          {stage === 2 && (
            <div>
              <p className="label text-mute">Patient at home</p>
              <p className="mt-2 font-mono text-6xl leading-none">
                {reps}
                <span className="text-2xl text-mute">/10</span>
              </p>
              <ul className="mt-5 space-y-1.5 font-mono text-sm">
                {scores.slice(0, reps).map((sc, i) => (
                  <motion.li key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex justify-between">
                    <span>Rep {i + 1} vs demo</span>
                    <span className="text-ok">{sc}%</span>
                  </motion.li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
