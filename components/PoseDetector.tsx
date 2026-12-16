"use client";

import { createLandmarkFilter, type CheckResult, type Landmark, type Segment } from "@/lib/exercise-engine";
import type { PoseLandmarker as PoseLandmarkerType } from "@mediapipe/tasks-vision";
import { useEffect, useRef, useState } from "react";

const BASE = "/vendor/mediapipe/tasks";

// BlazePose skeleton, body only (face points 0–10 are skipped)
const CONNECTIONS: Segment[] = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24],
  [23, 25], [25, 27], [27, 29], [29, 31], [27, 31], [24, 26], [26, 28], [28, 30], [30, 32], [28, 32],
  [15, 17], [15, 19], [15, 21], [16, 18], [16, 20], [16, 22],
];

async function createLandmarker(): Promise<PoseLandmarkerType> {
  const { FilesetResolver, PoseLandmarker } = await import("@mediapipe/tasks-vision");
  const vision = await FilesetResolver.forVisionTasks(BASE);
  const options = (delegate: "GPU" | "CPU") => ({
    baseOptions: { modelAssetPath: `${BASE}/pose_landmarker_full.task`, delegate },
    runningMode: "VIDEO" as const,
    numPoses: 1,
    minPoseDetectionConfidence: 0.5,
    minPosePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });
  try {
    return await PoseLandmarker.createFromOptions(vision, options("GPU"));
  } catch {
    return PoseLandmarker.createFromOptions(vision, options("CPU")); // no WebGL2: slower but works
  }
}

const OK = "#22c06a";
const BAD = "#ff4f2e";

function line(ctx: CanvasRenderingContext2D, a: Landmark, b: Landmark, color: string, width: number) {
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.stroke();
}

/** `img` is in normalised image space, already mirrored to match the mirrored video. */
function drawOverlay(ctx: CanvasRenderingContext2D, img: Landmark[], results: CheckResult[] | null) {
  const { width, height } = ctx.canvas;
  const p = img.map((l) => ({ x: l.x * width, y: l.y * height, visibility: l.visibility }));
  const scale = width / 1280;
  // Only draw what the camera actually sees; off-screen joints are guesses.
  const seen = (i: number) => (p[i]?.visibility ?? 1) >= 0.5;

  for (const [a, b] of CONNECTIONS) if (seen(a) && seen(b)) line(ctx, p[a], p[b], "rgba(238,234,225,0.35)", 2 * scale);

  // A bone is red if ANY check covering it fails; reds are drawn last so they sit on top.
  const bones = new Map<string, { seg: Segment; ok: boolean }>();
  for (const r of results ?? []) {
    for (const seg of r.segments) {
      const key = [...seg].sort((x, y) => x - y).join("-");
      bones.set(key, { seg, ok: (bones.get(key)?.ok ?? true) && r.ok });
    }
  }
  const ordered = [...bones.values()].sort((x, y) => Number(y.ok) - Number(x.ok));
  for (const { seg: [a, b], ok } of ordered) if (seen(a) && seen(b)) line(ctx, p[a], p[b], ok ? OK : BAD, 8 * scale);

  ctx.fillStyle = "#eeeae1";
  for (let i = 11; i < p.length; i++) {
    if (!seen(i)) continue;
    ctx.beginPath();
    ctx.arc(p[i].x, p[i].y, 4 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Camera + MediaPipe Pose Landmarker + drawing. `onPose` receives the 3D world landmarks
 * (metres, hip-centred, smoothed) or null when no body is found, and returns check results
 * to colour the skeleton with.
 */
export default function PoseDetector({
  onPose,
  stopped = false,
}: {
  onPose: (world: Landmark[] | null) => CheckResult[] | null;
  stopped?: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onPoseRef = useRef(onPose);
  const stopRef = useRef<() => void>(() => {});
  const [status, setStatus] = useState<"starting" | "running" | "error">("starting");
  const [error, setError] = useState("");

  useEffect(() => {
    onPoseRef.current = onPose;
  }, [onPose]);

  useEffect(() => {
    if (stopped) stopRef.current();
  }, [stopped]);

  useEffect(() => {
    let active = true;
    let landmarker: PoseLandmarkerType | null = null;
    let stream: MediaStream | null = null;
    let frame = 0;
    // One Euro tuning: the overlay must stay glued to the body during fast moves (high beta),
    // the angle data can afford a little more smoothing. beta 0.4 lagged visibly on jumping jacks.
    const smoothWorld = createLandmarkFilter(1.0, 1.5);
    const smoothImage = createLandmarkFilter(1.0, 4);

    const stop = () => {
      if (!active) return;
      active = false;
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach((t) => t.stop());
      if (videoRef.current) videoRef.current.srcObject = null;
      landmarker?.close();
      landmarker = null;
    };
    stopRef.current = stop;

    async function start() {
      try {
        [landmarker, stream] = await Promise.all([
          createLandmarker(),
          navigator.mediaDevices.getUserMedia({
            audio: false,
            video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
          }),
        ]);
        const video = videoRef.current;
        if (!video || !active) return stop();
        video.srcObject = stream;
        await video.play();
        setStatus("running");

        let lastVideoTime = -1;
        const loop = () => {
          if (!active || !landmarker) return;
          const canvas = canvasRef.current;
          const ctx = canvas?.getContext("2d");
          if (canvas && ctx && video.videoWidth && video.currentTime !== lastVideoTime) {
            lastVideoTime = video.currentTime;
            if (canvas.width !== video.videoWidth) {
              canvas.width = video.videoWidth;
              canvas.height = video.videoHeight;
            }
            const now = performance.now();
            const res = landmarker.detectForVideo(video, now);
            const rawImg = res.landmarks[0];
            const rawWorld = res.worldLandmarks[0];

            // mirror the picture so the user sees themselves like in a mirror
            ctx.save();
            ctx.translate(canvas.width, 0);
            ctx.scale(-1, 1);
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            ctx.restore();

            if (rawImg && rawWorld) {
              // MediaPipe still guesses joints that are outside the picture (legs under a desk) and often
              // rates them "visible"; their jitter then looks like movement. Out of frame = not seen.
              // a little slack: points just past the edge are still placed well; legs under a desk are far outside
              const vis = rawImg.map((l) => (l.x < -0.08 || l.x > 1.08 || l.y < -0.08 || l.y > 1.08 ? 0 : l.visibility));
              const img = smoothImage(rawImg.map((l, i) => ({ x: 1 - l.x, y: l.y, visibility: vis[i] })), now);
              // World points carry the image visibility so "can the camera see it" stays meaningful.
              // Depth (z) is dropped on purpose: measured on real footage it biased straight knees to
              // ~150° and hanging arms to ~135°, while the x/y plane read 173–180° as it should.
              const world = smoothWorld(rawWorld.map((l, i) => ({ x: l.x, y: l.y, visibility: vis[i] })), now);
              drawOverlay(ctx, img, onPoseRef.current(world));
            } else {
              onPoseRef.current(null);
            }
          }
          frame = requestAnimationFrame(loop);
        };
        frame = requestAnimationFrame(loop);
      } catch (e) {
        if (!active) return;
        setStatus("error");
        const name = e instanceof DOMException ? e.name : "";
        setError(
          name === "NotAllowedError"
            ? "Camera access was blocked. Allow it from the address bar, then reload."
            : name === "NotFoundError"
              ? "No camera found on this device."
              : "Could not start body tracking. Check your connection and reload."
        );
      }
    }

    void start();

    const onHide = () => document.visibilityState === "hidden" && stop();
    window.addEventListener("pagehide", stop);
    window.addEventListener("posepilot:leave-live-session", stop);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("pagehide", stop);
      window.removeEventListener("posepilot:leave-live-session", stop);
      document.removeEventListener("visibilitychange", onHide);
      stop();
    };
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden bg-night">
      <video ref={videoRef} className="hidden" muted playsInline />
      <canvas ref={canvasRef} width={1280} height={720} className="h-full w-full object-contain" />
      {status !== "running" && (
        <div className="absolute inset-0 flex items-center justify-center p-6 text-center">
          <p className={`label max-w-sm ${status === "error" ? "text-signal" : "text-paper/70"}`}>
            {status === "error" ? error : <>Loading body tracking<span className="blink">_</span></>}
          </p>
        </div>
      )}
    </div>
  );
}
