"use client";

import { useEffect } from "react";

/** Buttons lean slightly toward the cursor. One delegated listener for every `.btn`; mouse/pen only. */
export default function MagneticButtons() {
  useEffect(() => {
    if (!window.matchMedia("(pointer: fine)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let current: HTMLElement | null = null;

    const reset = (el: HTMLElement | null) => {
      el?.style.setProperty("--mx", "0px");
      el?.style.setProperty("--my", "0px");
    };
    const onMove = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest?.<HTMLElement>(".btn") ?? null;
      if (el !== current) {
        reset(current);
        current = el;
      }
      if (!el) return;
      const r = el.getBoundingClientRect();
      // pull up to ~6px toward the pointer
      el.style.setProperty("--mx", `${((e.clientX - r.left) / r.width - 0.5) * 12}px`);
      el.style.setProperty("--my", `${((e.clientY - r.top) / r.height - 0.5) * 10}px`);
    };
    const onLeave = () => {
      reset(current);
      current = null;
    };

    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    return () => {
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
    };
  }, []);
  return null;
}
