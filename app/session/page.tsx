import RequireAuth from "@/components/auth/RequireAuth";
import Figure from "@/components/Figure";
import TaughtExercises from "@/components/session/TaughtExercises";
import SiteHeader from "@/components/ui/SiteHeader";
import { NavigationLink } from "@/components/ui/navigation-loader";
import { exerciseList, type ExerciseKey } from "@/lib/exercises";

export const metadata = { title: "Exercises" };

export default function SessionPage() {
  return (
    <RequireAuth>
      <main className="px-4 py-4 sm:px-8">
        <SiteHeader />
        <div className="flex flex-col justify-between gap-4 py-12 md:flex-row md:items-end">
          <h1 className="display text-[clamp(3rem,8vw,7rem)]">
            Your <span className="accent">exercises</span>
          </h1>
          <p className="max-w-sm text-mute">
            Do the ones your physio prescribed. Each takes 2–5 minutes and needs about 2 m of floor space.
          </p>
        </div>

        <ol className="border-t-[1.5px] border-ink">
          {exerciseList.map((ex, i) => (
            <li key={ex.key} className="row-in border-b-[1.5px] border-ink" style={{ "--i": i } as React.CSSProperties}>
              <NavigationLink
                href={`/session/${ex.key}`}
                loadingLabel={`Opening ${ex.name}`}
                className="group grid grid-cols-[3rem_5rem_1fr_auto] items-center gap-4 py-3 transition-colors hover:bg-ink hover:text-paper sm:grid-cols-[4rem_7rem_1fr_12rem_auto] sm:gap-6 sm:px-3"
              >
                <span className="font-mono text-sm">{ex.plate}</span>
                <span className="block border-[1.5px] border-current">
                  <Figure exerciseKey={ex.key as ExerciseKey} showArc={false} className="aspect-square w-full" />
                </span>
                <span>
                  <span className="block text-2xl font-extrabold uppercase tracking-tight [font-stretch:115%] sm:text-4xl">
                    {ex.name}
                  </span>
                  <span className="label mt-1 block opacity-60">{ex.area}</span>
                </span>
                <span className="label hidden sm:block">
                  {ex.mode === "hold" ? `Hold ${ex.target}s` : ex.timeLimit ? `${ex.timeLimit}s test` : `${ex.target} reps`}
                </span>
                <span className="text-3xl transition-transform group-hover:translate-x-1 group-hover:text-signal" aria-hidden>
                  →
                </span>
              </NavigationLink>
            </li>
          ))}
        </ol>

        <TaughtExercises />
      </main>
    </RequireAuth>
  );
}
