"use client";

import { getSupabaseClient } from "@/lib/supabase";
import {
  clearPendingPracticeSessions,
  getPendingPracticeSessions,
} from "@/lib/practice-sessions";
import { useEffect, useRef } from "react";

export default function PendingPracticeSessionSync({
  onSynced,
}: {
  onSynced?: () => void;
}) {
  const hasSyncedRef = useRef(false);

  useEffect(() => {
    if (hasSyncedRef.current) {
      return;
    }

    hasSyncedRef.current = true;
    const supabaseClient = getSupabaseClient();

    if (!supabaseClient) {
      return;
    }

    const client = supabaseClient;

    async function syncPendingSessions() {
      const pendingSessions = getPendingPracticeSessions();

      if (!pendingSessions.length) {
        return;
      }

      const {
        data: { user },
      } = await client.auth.getUser();

      if (!user) {
        return;
      }

      // client_id is a local de-dupe key only; it has no column
      const rows = pendingSessions.map((session) => {
        const row: Record<string, unknown> = { ...session, user_id: user.id };
        delete row.client_id;
        return row;
      });

      const { error } = await client.from("practice_sessions").insert(rows);

      if (error) {
        return;
      }

      clearPendingPracticeSessions(pendingSessions.map((session) => session.client_id));
      onSynced?.();
    }

    void syncPendingSessions();
  }, [onSynced]);

  return null;
}
