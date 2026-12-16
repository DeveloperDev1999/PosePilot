import Goniometer from "@/components/marketing/Goniometer";
import Intro from "@/components/marketing/Intro";
import {
  PlateCard,
  PulseSteps,
  Reveal,
  RevealLines,
  ReportRows,
  HeroCycle,
  HeroPlate,
  RotatingWord,
  ScrollProgress,
  ScrollWords,
  TAUGHT_FIGURE,
  TeachDemo,
  Signature,
  Viewfinder,
} from "@/components/marketing/Scroll";
import SiteHeader, { BrandMark } from "@/components/ui/SiteHeader";
import { NavigationLink } from "@/components/ui/navigation-loader";
import { exerciseList, type ExerciseKey } from "@/lib/exercises";

const contactEmail = process.env.NEXT_PUBLIC_CONTACT_EMAIL;

const ticker = [
  "Video never leaves your device",
  "Counts every rep",
  "Range of motion in degrees",
  "Spoken form cues",
  "Pain score before and after",
  "One-page report for your physio",
  "Teach any exercise with a 12-second demo",
  "Runs in the browser — nothing to install",
];

const sample = [
  { date: "02 Dec", name: "Shoulder Abduction", result: "10 reps", rom: "142°", form: 88, pain: "4 → 3" },
  { date: "03 Dec", name: "Shoulder Abduction", result: "10 reps", rom: "149°", form: 91, pain: "4 → 2" },
  { date: "03 Dec", name: "Mini Squat", result: "12 reps", rom: "61°", form: 76, pain: "3 → 3" },
  { date: "04 Dec", name: "Shoulder Abduction", result: "12 reps", rom: "156°", form: 94, pain: "3 → 2" },
];

const heroPlates = [
  { word: "measured", key: "shoulder-abduction", plate: "01", name: "Shoulder abduction", caption: "Fig. 1 — Shoulder angle measured 30 times a second." },
  { word: "counted", key: "sit-to-stand", plate: "02", name: "Chair stand", caption: "Fig. 2 — 30-second chair stand. Every full stand counted for you." },
  { word: "corrected", key: "mini-squat", plate: "03", name: "Mini squat", caption: "Fig. 3 — Mini squat. Too deep or leaning? You hear it on the spot." },
  { word: "coached", key: "warrior-ii", plate: "04", name: "Warrior II", caption: "Fig. 4 — Warrior II. Spoken cues coach you through the whole hold." },
  { word: "taught", key: "taught", plate: "C", name: "Your own exercise", caption: "Fig. 5 — Not in the library? Teach it with a 12-second demo.", figure: TAUGHT_FIGURE },
];

const line = (i: number) => ({ "--i": i }) as React.CSSProperties;

export default function Home() {
  return (
    <main className="overflow-x-clip">
      <Intro />
      <ScrollProgress />

      <div className="px-4 pt-4 sm:px-8">
        <SiteHeader />
      </div>

      {/* Hero: headline word and plate change together */}
      <HeroCycle count={heroPlates.length}>
      <section className="columns grid gap-10 px-4 pb-16 pt-10 sm:px-8 lg:grid-cols-12 lg:pt-16">
        <div className="min-w-0 lg:col-span-7">
          <p className="label fade-late mb-8 inline-block bg-ink px-2 py-1 text-paper">Home exercise programme</p>
          <h1 className="display text-[clamp(2.1rem,6.3vw,7.5rem)]">
            <span className="sr-only">Physio homework, measured.</span>
            <span className="rise" aria-hidden="true">
              <span style={line(0)}>Physio</span>
            </span>
            <span className="rise" aria-hidden="true">
              <span style={line(1)}>homework,</span>
            </span>
            <span className="rise" aria-hidden="true">
              <span style={line(2)} className="whitespace-nowrap">
                <RotatingWord words={heroPlates.map((h) => h.word)} />
                <span className="ml-[0.06em] inline-block h-[0.66em] w-[0.2em] translate-y-[0.04em] bg-signal blink" />
              </span>
            </span>
          </h1>
          <div className="fade-late">
            <p className="mt-10 max-w-xl text-lg leading-relaxed sm:text-xl">
              Prop up your phone and do your exercises. PosePilot counts the reps, measures how far each joint
              moves, and tells you out loud when your form slips — then puts it all on one page for your physio.
            </p>
            <div className="mt-10 flex flex-wrap gap-3">
              <NavigationLink href="/signup" loadingLabel="Opening account setup" className="btn btn-signal">
                Start free <span aria-hidden>→</span>
              </NavigationLink>
              <a href="#clinics" className="btn btn-ghost">
                For clinics <span aria-hidden>↓</span>
              </a>
            </div>
          </div>
        </div>

        <HeroPlate items={heroPlates} />
      </section>
      </HeroCycle>

      {/* Ticker */}
      <div className="overflow-hidden bg-ink py-3 text-paper" aria-hidden="true">
        <div className="marquee">
          {[...ticker, ...ticker].map((t, i) => (
            <span key={i} className="label flex items-center gap-6 pr-6 text-[13px]">
              {t} <span className="text-signal">✕</span>
            </span>
          ))}
        </div>
      </div>

      <section className="border-t-[1.5px] border-ink px-4 py-24 sm:px-8 sm:py-32">
        <p className="label mb-10">§ 01 — The problem</p>
        <ScrollWords
          className="display max-w-6xl text-[clamp(2rem,5vw,4.6rem)]"
          text="Most home exercise plans are a printed sheet and good intentions. Nobody knows if the reps happened — or how well."
        />
      </section>

      <Goniometer />

      <section className="border-t-[1.5px] border-ink px-4 py-16 sm:px-8 sm:py-24">
        <p className="label mb-10">§ 03 — How it works</p>
        <RevealLines className="display mb-12 text-[clamp(2.4rem,6vw,5.6rem)]" lines={["Set up in", <span key="a" className="accent">a minute.</span>]} />
        <PulseSteps
          steps={[
            ["Pick today's exercise", "From the built-in library, or one your physio taught it by demonstration — each with clear set-up and form cues."],
            ["Prop up your phone", "The camera tracks 33 points on your body. It counts you in, counts reps and talks you through your form, so you never have to look at the screen."],
            ["Share the numbers", "Range of motion, reps, form and pain before and after — on one printable page for your next appointment."],
          ]}
        />
      </section>

      <section className="border-t-[1.5px] border-ink px-4 py-16 sm:px-8 sm:py-24">
        <p className="label mb-10">§ 04 — Exercise library</p>
        <RevealLines
          className="display mb-12 text-[clamp(2.4rem,6vw,5.6rem)]"
          lines={["Four plates to", <span key="a"><span className="accent">start</span> with.</span>]}
        />
        <div className="grid gap-px border-[1.5px] border-ink bg-ink sm:grid-cols-2 xl:grid-cols-4">
          {exerciseList.map((ex, i) => (
            <PlateCard
              key={ex.key}
              index={i}
              exerciseKey={ex.key as ExerciseKey}
              plate={ex.plate}
              name={ex.name}
              area={ex.area}
              usedFor={ex.usedFor}
              target={ex.mode === "hold" ? `Hold ${ex.target}s` : ex.timeLimit ? `${ex.timeLimit}s timed test` : `${ex.target} reps`}
            />
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-baseline justify-between gap-3">
          <p className="label text-mute">Hover a plate to see the movement.</p>
          <a href="#teach" className="label underline underline-offset-4 hover:text-signal">
            Need something else? Teach it ↓
          </a>
        </div>
      </section>

      <section id="teach" className="border-t-[1.5px] border-ink bg-paper-2 px-4 py-16 sm:px-8 sm:py-24">
        <p className="label mb-10">§ 05 — Your own exercises</p>
        <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5">
            <RevealLines
              className="display text-[clamp(2.4rem,5.2vw,5rem)]"
              lines={["Any exercise.", "Record it once.", <span key="a" className="accent text-signal">As simple as that.</span>]}
            />
            <Reveal delay={0.2}>
              <p className="mt-8 max-w-md text-lg leading-relaxed">
                The library is only the start. Do a movement in front of the camera for 12 seconds and PosePilot
                learns it — which joint moves, how far, what has to stay still.
              </p>
              <p className="mt-4 max-w-md leading-relaxed text-mute">
                From then on every rep is counted, coached out loud and scored against your demo. No forms to fill, no
                angles to type in, no code.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <NavigationLink href="/session/teach" loadingLabel="Opening the teach studio" className="btn btn-signal">
                  Teach an exercise <span aria-hidden>→</span>
                </NavigationLink>
              </div>
            </Reveal>
          </div>
          <Reveal className="lg:col-span-7" delay={0.1}>
            <TeachDemo />
          </Reveal>
        </div>
      </section>

      <section id="clinics" className="bg-ink px-4 py-16 text-paper sm:px-8 sm:py-24">
        <p className="label mb-10">§ 06 — For clinicians</p>
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <RevealLines
              className="display text-[clamp(2.2rem,3.8vw,4rem)]"
              lines={["Built for the", <span key="a" className="accent">follow-up</span>, "appointment."]}
            />
            <Reveal delay={0.2}>
              <p className="mt-8 max-w-md text-lg leading-relaxed text-paper/70">
                See whether the exercises were done, how far the joint moved, and whether pain went down — measured
                data, not &ldquo;I did them most days&rdquo;.
              </p>
              <p className="mt-4 max-w-md leading-relaxed text-paper/70">
                Prescribe something specific? Teach it once in the clinic and your patient is coached on that exact
                movement at home.
              </p>
              <NavigationLink href="/clinic" loadingLabel="Opening the clinician view" className="btn btn-signal mt-10 mr-3">
                Open the clinician view <span aria-hidden>→</span>
              </NavigationLink>
              {contactEmail ? (
                <a href={`mailto:${contactEmail}?subject=PosePilot%20for%20our%20clinic`} className="btn btn-ghost mt-10 border-paper text-paper">
                  Talk to us <span aria-hidden>→</span>
                </a>
              ) : null}
            </Reveal>
          </div>

          <Reveal className="lg:col-span-7" delay={0.1}>
            <div className="border-[1.5px] border-paper/40 bg-paper p-5 text-ink sm:p-7">
              <div className="flex items-end justify-between border-b-[1.5px] border-ink pb-3">
                <div>
                  <p className="label text-mute">Exercise report · sample</p>
                  <p className="mt-1 text-xl font-bold">Week of 1 December</p>
                </div>
                <p className="font-mono text-xs text-mute">4 sessions · 4 days</p>
              </div>
              <div className="overflow-x-auto">
                <table className="mt-2 w-full min-w-[520px] font-mono text-sm">
                  <thead>
                    <tr className="label text-left text-mute">
                      <th className="py-2 font-normal">Date</th>
                      <th className="font-normal">Exercise</th>
                      <th className="font-normal">Result</th>
                      <th className="font-normal">ROM</th>
                      <th className="font-normal">Form</th>
                      <th className="font-normal">Pain</th>
                    </tr>
                  </thead>
                  <ReportRows rows={sample} />
                </table>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="border-t-[1.5px] border-ink px-4 py-16 sm:px-8 sm:py-24">
        <p className="label mb-10">§ 07 — Privacy</p>
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <Viewfinder>
              <p className="label mb-4 flex items-center gap-2 text-mute">
                <span className="relative inline-block h-2.5 w-2.5 rounded-full border border-mute">
                  <span className="absolute left-1/2 top-1/2 h-px w-4 -translate-x-1/2 -translate-y-1/2 -rotate-45 bg-mute" />
                </span>
                Rec · off
              </p>
              <h2 className="display text-[clamp(2.4rem,6vw,5.6rem)]">
                The camera feed <span className="accent">never</span> leaves your device.
              </h2>
            </Viewfinder>
          </div>
          <Reveal className="space-y-4 leading-relaxed lg:col-span-4 lg:pt-12" delay={0.15}>
            <p>Body tracking runs inside your browser. No video or images are recorded, streamed or stored.</p>
            <p>When you finish a session, only the numbers are saved: reps, angles, form score, pain score and duration.</p>
          </Reveal>
        </div>
      </section>

      <section className="flex flex-col items-start gap-8 border-t-[1.5px] border-ink px-4 py-20 sm:px-8 md:flex-row md:items-end md:justify-between">
        <RevealLines className="display text-[clamp(2.6rem,7vw,6.5rem)]" lines={[<span key="a">Start today&rsquo;s <span className="accent">set.</span></span>]} />
        <Reveal delay={0.2}>
          <NavigationLink href="/signup" loadingLabel="Opening account setup" className="btn btn-signal">
            Create a free account <span aria-hidden>→</span>
          </NavigationLink>
        </Reveal>
      </section>

      <footer className="bg-ink px-4 pb-8 pt-14 text-paper/60 sm:px-8">
        <div className="grid gap-10 md:grid-cols-12 md:items-end">
          <div className="md:col-span-5">
            <div className="flex items-center gap-2.5 text-paper">
              <BrandMark size={30} />
              <span className="text-xl font-extrabold uppercase tracking-tight [font-stretch:125%]">PosePilot</span>
            </div>
            <p className="mt-4 max-w-sm text-paper/70">
              Home exercise, <span className="accent text-lg text-paper">measured.</span> For patients doing the work and the
              physios who check on it.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              {["Video stays on your device", "Teach any exercise", "Works in the browser", "Printable physio report"].map((t) => (
                <span key={t} className="label border border-paper/25 px-2 py-1 text-paper/70">
                  {t}
                </span>
              ))}
            </div>
          </div>
          <p className="text-sm md:col-span-4">
            PosePilot is an exercise guidance tool. It does not diagnose, treat or replace advice from a qualified
            clinician. Stop any exercise that causes sharp or increasing pain.
          </p>
          <div className="md:col-span-3 md:text-right">
            <Signature name="Devarsh Shah" />
          </div>
        </div>
        <div className="mt-10 flex flex-col justify-between gap-2 border-t border-paper/15 pt-5 font-mono text-xs md:flex-row">
          <span>© {new Date().getFullYear()} PosePilot. All rights reserved.</span>
          <span>Made for home rehab · v1.0</span>
        </div>
      </footer>
    </main>
  );
}
