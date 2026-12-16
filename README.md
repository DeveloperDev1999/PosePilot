# PosePilot

Home exercise programme with a camera coach. Counts reps, measures joint angles, checks form with spoken cues,
records pain before/after, and produces a printable report for the patient's physio. Pose tracking runs in the
browser (MediaPipe Pose, vendored in `public/vendor`); no video leaves the device.

## Run

```bash
npm install
cp .env.example .env.local   # works as is in local mode, see below
npm run dev
```

By default (`NEXT_PUBLIC_BACKEND=local`) accounts and sessions stay in the browser; this is for demos only.
For real accounts, set `NEXT_PUBLIC_BACKEND=supabase` and fill in the Supabase URL + anon key.

Apply every file in `supabase/migrations/` to your Supabase project (SQL editor or `supabase db push`).
`20261204_clinical_session_fields.sql` is required for reps / angle / pain columns; until it is applied,
new sessions stay queued in the browser and are uploaded once it is.

## Where things live

- `lib/exercises.ts` — exercise library: checks, rep thresholds, camera set-up, plate figure poses
- `lib/exercise-engine.ts` — angle maths, rep counter, session tracker (pure; `node lib/exercise-engine.check.ts`)
- `components/PoseDetector.tsx` — camera + MediaPipe + overlay drawing
- `components/session/LiveSessionExperience.tsx` — HUD, voice cues, timed test, end-of-session summary
- `app/report` — printable clinician report

Adding an exercise: either teach it in the app (`/session/teach`, no code), or add an entry to
`lib/exercises.ts` + its key in the `pose_key` check constraint.

## How tracking works

1. **Pose model** — MediaPipe Pose Landmarker (BlazePose, full model, `@mediapipe/tasks-vision`), GPU with
   CPU fallback, files vendored in `public/vendor/mediapipe/tasks`. 33 landmarks per frame.
2. **Angles** — computed from the model's *world* landmarks (metres, hip-centred) in the x/y plane.
   The depth axis is deliberately dropped: on test footage it biased straight knees to ~150° and hanging
   arms to ~135°, while x/y read 173–180°.
3. **Smoothing** — One Euro filter per coordinate (`createLandmarkFilter`): heavy at rest, light in fast
   motion. Overlay uses a more responsive setting than the angle data.
4. **Visibility** — joints under 0.5 visibility are neither drawn nor judged; checks declare `needs` and are
   skipped (not failed) when those joints are off-camera.
5. **Reps** — hysteresis counter on the exercise's main angle (`rest` / `active` thresholds), with
   "partial rep" detection for movements that start but stop short.
6. **Taught exercises** (`lib/custom-exercises.ts`) — from one 12 s demo: picks the joint with the largest
   range, sets thresholds at 30 % / 70 % of that range, turns joints that stayed still into form checks,
   builds the plate figure from the rest/peak frames, and keeps the first rep as a reference. Each live rep is
   scored against it with dynamic time warping (`dtwDistance`), so a slower or faster rep still matches.

Taught exercises live in the browser (localStorage) for now; syncing them to the backend so a physio can
assign them to patients is the next step.
