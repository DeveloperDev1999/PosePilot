import { ImageResponse } from "next/og";

export const alt = "PosePilot — Physio homework, measured";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#eeeae1", color: "#141412", padding: 64, fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "3px solid #141412", paddingBottom: 20, fontSize: 28, fontWeight: 800 }}>
          <span>POSEPILOT</span>
          <span style={{ fontFamily: "monospace", fontWeight: 400 }}>PLATE 01 · 90°</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 128, fontWeight: 900, lineHeight: 0.9, letterSpacing: -4 }}>
          <span>PHYSIO</span>
          <span>HOMEWORK,</span>
          <span style={{ display: "flex", alignItems: "center" }}>
            MEASURED
            <span style={{ width: 34, height: 100, background: "#ff4f00", marginLeft: 12 }} />
          </span>
        </div>
        <div style={{ fontSize: 28, display: "flex" }}>Reps, range of motion and form, from any camera. Video never leaves your device.</div>
      </div>
    ),
    size
  );
}
