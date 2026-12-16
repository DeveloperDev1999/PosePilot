import RequireAuth from "@/components/auth/RequireAuth";
import LiveSessionExperience from "@/components/session/LiveSessionExperience";
import { isExerciseKey } from "@/lib/exercises";
import { notFound } from "next/navigation";

export default async function LivePosePage({
  params,
  searchParams,
}: {
  params: Promise<{ pose: string }>;
  searchParams: Promise<{ pain?: string }>;
}) {
  const { pose } = await params;
  const pain = Number((await searchParams).pain);

  if (!isExerciseKey(pose) && !pose.startsWith("custom-")) {
    notFound();
  }

  return (
    <RequireAuth>
      <LiveSessionExperience poseKey={pose} painBefore={Number.isInteger(pain) && pain >= 0 && pain <= 10 ? pain : null} />
    </RequireAuth>
  );
}
