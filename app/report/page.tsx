"use client";

import RequireAuth from "@/components/auth/RequireAuth";
import ReportSheet from "@/components/report/ReportSheet";
import SiteHeader from "@/components/ui/SiteHeader";
import ShareLink from "@/components/ui/ShareLink";
import { fetchSessions, type PracticeSessionRow } from "@/lib/practice-sessions";
import { encodeShare, shareUrl, toSharedRows } from "@/lib/share";
import { getSupabaseClient } from "@/lib/supabase";
import { useEffect, useState } from "react";

const DAYS = 30;

export default function ReportPage() {
  const [sessions, setSessions] = useState<PracticeSessionRow[]>([]);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [at] = useState(() => new Date().toISOString());

  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) return;
    void (async () => {
      const [{ data }, rows] = await Promise.all([client.auth.getUser(), fetchSessions(client, 200)]);
      setEmail(data.user?.email ?? "");
      setSessions(rows.filter((r) => Date.now() - new Date(r.created_at).getTime() <= DAYS * 86_400_000));
      setLoading(false);
    })();
  }, []);

  const makeLink = async () =>
    shareUrl(
      "/clinic",
      await encodeShare({ v: 1, t: "progress", name: name.trim() || "A patient", at: new Date().toISOString(), days: DAYS, rows: toSharedRows(sessions) })
    );

  return (
    <RequireAuth>
      <main className="mx-auto max-w-4xl px-4 py-4 sm:px-8 print:max-w-none print:p-0">
        <SiteHeader />
        <div className="no-print flex flex-wrap items-center justify-between gap-3 py-8">
          <p className="text-mute">Print it, save it as PDF, or send your physio a link before the appointment.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => window.print()} className="btn btn-ghost">
              Print / save PDF
            </button>
          </div>
          {!loading && sessions.length > 0 && (
            <ShareLink
              make={makeLink}
              className="btn btn-signal"
              label={<>Share with my physio <span aria-hidden>→</span></>}
              title="Share this report with your physio"
              note="The report is packed into the link itself; nothing is uploaded and no copy is kept anywhere. Anyone you send the link to can read it, so send it only to your physio. Your email address is not included."
            >
              <label className="block">
                <span className="label mb-2 block text-mute">Your name, as your physio knows you</span>
                <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="e.g. Priya Patel" className="field" />
              </label>
            </ShareLink>
          )}
        </div>

        <ReportSheet sessions={sessions} who={email} at={at} days={DAYS} loading={loading} />
      </main>
    </RequireAuth>
  );
}
