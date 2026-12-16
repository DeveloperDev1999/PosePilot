-- New exercise library + clinical outcome fields (reps, range of motion, hold time, pain score).
alter table public.practice_sessions drop constraint if exists practice_sessions_pose_key_check;

alter table public.practice_sessions
  add constraint practice_sessions_pose_key_check
  check (pose_key in (
    'warrior', 'armpress', 'chair',                                  -- legacy rows
    'shoulder-abduction', 'sit-to-stand', 'mini-squat', 'warrior-ii'
  ) or pose_key like 'custom-%');                                    -- taught by demonstration

alter table public.practice_sessions
  add column if not exists reps integer check (reps >= 0),
  add column if not exists peak_angle integer check (peak_angle between 0 and 180),
  add column if not exists hold_seconds integer check (hold_seconds >= 0),
  add column if not exists pain_before smallint check (pain_before between 0 and 10),
  add column if not exists pain_after smallint check (pain_after between 0 and 10);

-- Let people remove their own data (right to erasure).
drop policy if exists "Users can delete their own practice sessions" on public.practice_sessions;
create policy "Users can delete their own practice sessions"
on public.practice_sessions
for delete
to authenticated
using ((select auth.uid()) is not null and (select auth.uid()) = user_id);
