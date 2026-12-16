"use client";

import Figure from "@/components/Figure";
import SiteHeader from "@/components/ui/SiteHeader";
import { NavigationLink } from "@/components/ui/navigation-loader";
import { JOINTS, saveCustom, useCustomExercises, type CustomDef } from "@/lib/custom-exercises";
import { decodeShare } from "@/lib/share";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const jointLabel = (id: string) => JOINTS.find((j) => j.id === id)?.label ?? id;

/** Patient side of a clinician's exercise link: preview, then add to this device's exercises. */
export default function ImportExercisePage() {
  const router = useRouter();
  const [def, setDef] = useState<CustomDef | null>(null);
  const [status, setStatus] = useState<"loading" | "bad" | "ok">("loading");
  const existing = useCustomExercises();

  useEffect(() => {
    void decodeShare(window.location.hash.slice(1)).then((data) => {
      if (data?.t === "exercise") {
        // JSON turned out-of-view gaps into null; NaN is what the engine expects
        setDef({ ...data.def, reference: data.def.reference.map((row) => row.map((v) => (v === null ? NaN : v))) });
        setStatus("ok");
      } else setStatus("bad");
    });
  }, []);

  const already = def && existing?.some((d) => d.key === def.key);

  function add() {
    if (!def) return;
    saveCustom(def);
    router.push(`/session/${def.key}`);
  }

  return (
    <main className="px-4 py-4 sm:px-8">
      <SiteHeader />
      <div className="mx-auto max-w-4xl py-10">
        <p className="label text-mute">From your physio</p>
        {status === "loading" && <p className="mt-6 text-mute">Opening the exercise…</p>}
        {status === "bad" && (
          <>
            <h1 className="display mt-4 text-5xl">
              Link <span className="accent">broken.</span>
            </h1>
            <p className="mt-4 max-w-lg text-mute">This exercise link is incomplete or damaged. Ask your physio to send it again.</p>
            <NavigationLink href="/session" loadingLabel="Opening exercises" className="btn mt-8">
              See the exercise library
            </NavigationLink>
          </>
        )}
        {status === "ok" && def && (
          <div className="mt-4 grid gap-10 lg:grid-cols-2">
            <div>
              <h1 className="display text-[clamp(2.6rem,6vw,5rem)]">{def.name}</h1>
              <p className="mt-4 text-lg">Your physio recorded this exercise for you. PosePilot will count every rep and score it against their demo.</p>
              <dl className="mt-8 divide-y divide-line border-y-[1.5px] border-ink text-sm">
                {[
                  ["Area", def.area],
                  ["Moving joint", `${jointLabel(def.primary.joint)}${def.primary.pair ? " (both sides)" : ""}`],
                  ["Range in demo", `${def.primary.lo}° → ${def.primary.hi}°`],
                  ["Reps per set", String(def.target)],
                  ["Keep steady", def.holds.map((h) => jointLabel(h.joint)).join(" · ") || "—"],
                ].map(([k, v]) => (
                  <div key={k} className="grid grid-cols-[9rem_1fr] gap-3 py-2.5">
                    <dt className="label pt-0.5 text-mute">{k}</dt>
                    <dd className="font-mono">{v}</dd>
                  </div>
                ))}
              </dl>
              <button type="button" onClick={add} className="btn btn-signal mt-8">
                {already ? "Update my copy" : "Add to my exercises"} <span aria-hidden>→</span>
              </button>
              <p className="mt-3 text-xs text-mute">Saved on this device. You&rsquo;ll be asked to log in to start it.</p>
            </div>
            <figure className="border-[1.5px] border-ink">
              <Figure figure={def.figure} name={def.name} animate className="aspect-square w-full" />
            </figure>
          </div>
        )}
      </div>
    </main>
  );
}
