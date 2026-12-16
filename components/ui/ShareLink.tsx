"use client";

import { useState, type ReactNode } from "react";

/** Button → makes a link → shows it with Copy (and the phone's share sheet where there is one). */
export default function ShareLink({
  make,
  label,
  title,
  note,
  children,
  className = "btn btn-ghost",
}: {
  make: () => Promise<string>;
  label: ReactNode;
  title: string;
  note: string;
  children?: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "copied" | "error">("idle");

  async function create() {
    setState("busy");
    try {
      setUrl(await make());
      setState("idle");
    } catch {
      setState("error");
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setState("copied");
    } catch {
      // clipboard blocked (http, old browser): the field is selected so Ctrl/Cmd+C works
      (document.getElementById("share-url") as HTMLInputElement | null)?.select();
    }
  }

  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className={className}>
        {label}
      </button>
    );

  return (
    <div className="w-full border-[1.5px] border-ink bg-paper p-4 text-ink sm:p-5">
      <div className="flex items-start justify-between gap-4">
        <p className="label">{title}</p>
        <button type="button" onClick={() => { setOpen(false); setUrl(""); setState("idle"); }} className="label text-mute hover:text-ink" aria-label="Close">
          ✕
        </button>
      </div>
      {!url ? (
        <div className="mt-4">
          {children}
          <button type="button" onClick={create} disabled={state === "busy"} className="btn btn-signal mt-4">
            {state === "busy" ? "Making the link…" : <>Make the link <span aria-hidden>→</span></>}
          </button>
          {state === "error" && <p className="mt-3 text-sm text-bad">This browser can&rsquo;t make share links. Try a current Chrome, Edge, Safari or Firefox.</p>}
        </div>
      ) : (
        <div className="mt-4">
          <input id="share-url" readOnly value={url} onFocus={(e) => e.currentTarget.select()} className="field font-mono text-xs" />
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={copy} className="btn btn-signal">
              {state === "copied" ? "Copied ✓" : "Copy link"}
            </button>
            {typeof navigator !== "undefined" && "share" in navigator && (
              <button type="button" onClick={() => navigator.share({ title: "PosePilot", url }).catch(() => {})} className="btn btn-ghost">
                Send…
              </button>
            )}
          </div>
        </div>
      )}
      <p className="mt-4 text-xs leading-relaxed text-mute">{note}</p>
    </div>
  );
}
