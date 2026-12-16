"use client";

import CursorPlate, { stumbleFigure } from "@/components/auth/CursorPlate";
import SiteHeader from "@/components/ui/SiteHeader";
import { useEffect, type ReactNode } from "react";

export function Notice({ tone, children }: { tone: "ok" | "bad"; children: ReactNode }) {
  // tell the plate figure, so it can react to the error
  useEffect(() => {
    if (tone === "bad") stumbleFigure(typeof children === "string" ? children : "");
  }, [tone, children]);
  return (
    <p
      role={tone === "bad" ? "alert" : "status"}
      className={`mb-5 border-l-4 px-4 py-3 text-sm ${tone === "bad" ? "border-bad bg-bad/10" : "border-ok bg-ok/10"}`}
    >
      {children}
    </p>
  );
}

export default function AuthShell({
  title,
  accent,
  description,
  children,
}: {
  title: string;
  accent?: string;
  description: string;
  children: ReactNode;
}) {
  const heading = (
    <>
      {title} {accent && <span className="accent">{accent}</span>}
    </>
  );
  return (
    <main className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden min-h-screen flex-col overflow-hidden bg-ink p-10 text-paper lg:flex">
        <div className="relative z-10"><SiteHeader hideGuestActions /></div>
        <CursorPlate />
        <div className="relative z-10 max-w-lg">
          <h1 className="display text-5xl xl:text-6xl [@media(max-height:820px)]:text-4xl">{heading}</h1>
          <p className="mt-6 max-w-sm text-lg text-paper/70">{description}</p>
        </div>
      </section>

      <section className="flex flex-col px-4 py-6 sm:px-10">
        <div className="lg:hidden">
          <SiteHeader hideGuestActions />
          <h1 className="display mt-10 text-5xl">{heading}</h1>
          <p className="mt-4 text-mute">{description}</p>
          {/* same figure as the desktop panel; follows taps and drags */}
          <div className="mt-8 overflow-hidden bg-ink p-4 text-paper">
            <CursorPlate compact />
          </div>
        </div>
        <div className="flex flex-1 items-center justify-center py-12">{children}</div>
      </section>
    </main>
  );
}
