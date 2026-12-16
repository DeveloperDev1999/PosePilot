"use client";

import Figure from "@/components/Figure";
import { NavigationLink } from "@/components/ui/navigation-loader";
import { useCustomExercises } from "@/lib/custom-exercises";

const row =
  "group grid grid-cols-[3rem_5rem_1fr_auto] items-center gap-4 py-3 transition-colors hover:bg-ink hover:text-paper sm:grid-cols-[4rem_7rem_1fr_12rem_auto] sm:gap-6 sm:px-3";

export default function TaughtExercises() {
  const defs = useCustomExercises() ?? [];
  return (
    <section className="mt-14">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="label">Taught by demonstration</h2>
        <p className="text-sm text-mute">Any movement the camera can see — record it once, get rep counting and form checks.</p>
      </div>
      <ol className="border-t-[1.5px] border-ink">
        {defs.map((d) => (
          <li key={d.key} className="border-b-[1.5px] border-ink">
            <NavigationLink href={`/session/${d.key}`} loadingLabel={`Opening ${d.name}`} className={row}>
              <span className="font-mono text-sm">C</span>
              <span className="block border-[1.5px] border-current">
                <Figure figure={d.figure} name={d.name} showArc={false} className="aspect-square w-full" />
              </span>
              <span>
                <span className="block text-2xl font-extrabold uppercase tracking-tight [font-stretch:115%] sm:text-4xl">{d.name}</span>
                <span className="label mt-1 block opacity-60">{d.area} · taught</span>
              </span>
              <span className="label hidden sm:block">{d.target} reps</span>
              <span className="text-3xl transition-transform group-hover:translate-x-1 group-hover:text-signal" aria-hidden>
                →
              </span>
            </NavigationLink>
          </li>
        ))}
        <li className="border-b-[1.5px] border-ink">
          <NavigationLink href="/session/teach" loadingLabel="Opening the teach studio" className={row}>
            <span className="font-mono text-sm text-signal">+</span>
            <span className="flex aspect-square items-center justify-center border-[1.5px] border-dashed border-current text-3xl">●</span>
            <span>
              <span className="block text-2xl font-extrabold uppercase tracking-tight [font-stretch:115%] sm:text-4xl">
                Teach a new <span className="accent normal-case">exercise</span>
              </span>
              <span className="label mt-1 block opacity-60">Record a 12-second demo</span>
            </span>
            <span className="label hidden sm:block">Any movement</span>
            <span className="text-3xl transition-transform group-hover:translate-x-1 group-hover:text-signal" aria-hidden>
              →
            </span>
          </NavigationLink>
        </li>
      </ol>
    </section>
  );
}
