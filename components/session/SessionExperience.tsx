"use client";

import Figure from "@/components/Figure";
import PendingPracticeSessionSync from "@/components/session/PendingPracticeSessionSync";
import SiteHeader from "@/components/ui/SiteHeader";
import { NavigationLink } from "@/components/ui/navigation-loader";
import ShareLink from "@/components/ui/ShareLink";
import { deleteCustom, useCustomExercises, useExercise } from "@/lib/custom-exercises";
import { encodeShare, shareUrl, toSharedDef } from "@/lib/share";
import type { Exercise } from "@/lib/exercises";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function PainScale({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  return (
    <fieldset>
      <legend className="label mb-3">{label}</legend>
      <div className="grid grid-cols-11 border-[1.5px] border-current">
        {Array.from({ length: 11 }, (_, i) => (
          <label
            key={i}
            className={`flex h-12 cursor-pointer items-center justify-center border-r border-current/30 font-mono text-sm last:border-r-0 ${
              value === i ? "bg-signal font-medium text-ink" : "hover:bg-current/10"
            }`}
          >
            <input type="radio" name={label} value={i} checked={value === i} onChange={() => onChange(i)} className="sr-only" />
            {i}
          </label>
        ))}
      </div>
      <div className="label mt-2 flex justify-between opacity-60">
        <span>No pain</span>
        <span>Worst imaginable</span>
      </div>
    </fieldset>
  );
}

export function ExerciseMissing({ loading }: { loading: boolean }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 px-4 text-center">
      <p className="label">
        {loading ? <>Loading exercise<span className="blink">_</span></> : "This exercise isn't on this device."}
      </p>
      {!loading && (
        <NavigationLink href="/session" loadingLabel="Opening exercises" className="btn">
          All exercises
        </NavigationLink>
      )}
    </main>
  );
}

export default function SessionExperience({ poseKey }: { poseKey: string }) {
  const ex = useExercise(poseKey);
  if (!ex) return <ExerciseMissing loading={ex === undefined} />;
  return <Brief ex={ex} poseKey={poseKey} />;
}

function Brief({ ex, poseKey }: { ex: Exercise; poseKey: string }) {
  const [pain, setPain] = useState(0);
  const router = useRouter();
  const taught = poseKey.startsWith("custom-");

  return (
    <main className="px-4 py-4 sm:px-8">
      <PendingPracticeSessionSync />
      <SiteHeader />

      <div className="grid gap-10 py-10 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <NavigationLink href="/session" loadingLabel="Opening exercises" className="label hover:text-signal">
            ← All exercises
          </NavigationLink>
          <p className="label mt-8 text-mute">
            Plate {ex.plate} · {ex.area}
          </p>
          <h1 className="display mt-3 text-[clamp(2.8rem,7vw,6.5rem)]">{ex.name}</h1>
          <p className="mt-6 max-w-xl text-lg">{ex.usedFor}</p>

          <dl className="mt-10 grid grid-cols-3 border-y-[1.5px] border-ink">
            {[
              ["Goal", ex.mode === "hold" ? `${ex.target}s` : `${ex.target} reps`],
              ["Time", ex.timeLimit ? `${ex.timeLimit}s` : "2–5 min"],
              ["View", ex.figure.view === "side" ? "Side-on" : "Facing"],
            ].map(([k, v]) => (
              <div key={k} className="border-r-[1.5px] border-ink py-4 pr-4 last:border-r-0 [&:not(:first-child)]:pl-4">
                <dt className="label text-mute">{k}</dt>
                <dd className="mt-1 font-mono text-2xl">{v}</dd>
              </div>
            ))}
          </dl>

          <h2 className="label mt-10">Set-up</h2>
          <p className="mt-2 max-w-xl">{ex.camera}</p>

          <h2 className="label mt-8">Form cues</h2>
          <ol className="mt-2 max-w-xl space-y-2">
            {ex.cues.map((c, i) => (
              <li key={c} className="flex gap-4">
                <span className="font-mono text-signal">{String(i + 1).padStart(2, "0")}</span>
                {c}
              </li>
            ))}
          </ol>
        </div>

        <div className="lg:col-span-5">
          <figure className="crop border-[1.5px] border-ink">
            <Figure figure={ex.figure} name={ex.name} animate className="aspect-square w-full" />
          </figure>

          <div className="mt-6 border-[1.5px] border-ink p-5">
            <PainScale value={pain} onChange={setPain} label="Pain right now (0–10)" />
            <NavigationLink
              href={`/session/${poseKey}/live?pain=${pain}`}
              loadingLabel="Starting the camera"
              className="btn btn-signal mt-6 w-full"
            >
              Start — camera on <span aria-hidden>→</span>
            </NavigationLink>
            <p className="mt-3 text-xs text-mute">
              Your browser will ask for camera access. Video is processed on this device and never uploaded.
            </p>
            {taught && (
              <button
                type="button"
                onClick={() => {
                  if (!window.confirm(`Delete "${ex.name}" from this device?`)) return;
                  deleteCustom(poseKey);
                  router.push("/session");
                }}
                className="label mt-4 text-mute underline underline-offset-4 hover:text-bad"
              >
                Delete this taught exercise
              </button>
            )}
          </div>
          {taught && <ShareExercise poseKey={poseKey} />}
        </div>
      </div>
    </main>
  );
}

/** Clinician → patient: the taught exercise (thresholds, checks, reference rep) packed into a link. */
function ShareExercise({ poseKey }: { poseKey: string }) {
  const def = useCustomExercises()?.find((d) => d.key === poseKey);
  if (!def) return null;
  return (
    <div className="mt-6">
      <ShareLink
        make={async () => shareUrl("/session/import", await encodeShare({ v: 1, t: "exercise", def: toSharedDef(def) }))}
        className="btn btn-ghost w-full"
        label={<>Share with a patient <span aria-hidden>→</span></>}
        title={`Send “${def.name}” to a patient`}
        note="The exercise travels inside the link: your demo's measurements, not the video. When the patient opens it, it's added to their exercises and every rep is scored against your demo."
      />
    </div>
  );
}
