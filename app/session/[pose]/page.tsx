import RequireAuth from "@/components/auth/RequireAuth";
import SessionExperience from "@/components/session/SessionExperience";
import { isExerciseKey } from "@/lib/exercises";
import { notFound } from "next/navigation";

export default async function PosePage({
  params,
}: {
  params: Promise<{ pose: string }>;
}) {
  const { pose } = await params;

  if (!isExerciseKey(pose) && !pose.startsWith("custom-")) {
    notFound();
  }

  return (
    <RequireAuth>
      <SessionExperience poseKey={pose} />
    </RequireAuth>
  );
}
