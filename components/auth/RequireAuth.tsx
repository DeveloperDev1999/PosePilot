"use client";

import { clearAllPendingPracticeSessions } from "@/lib/practice-sessions";
import { getSupabaseClient, supabaseConfigErrorMessage } from "@/lib/supabase";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";

export default function RequireAuth({ children }: { children: ReactNode }) {
  const hasSupabaseClient = Boolean(getSupabaseClient());
  const router = useRouter();
  const pathname = usePathname();
  const [isReady, setIsReady] = useState(false);

  const loginHref = useMemo(() => {
    const next = pathname && pathname !== "/" ? pathname : "/dashboard";
    return `/login?next=${encodeURIComponent(next)}`;
  }, [pathname]);

  useEffect(() => {
    let isMounted = true;
    const supabaseClient = getSupabaseClient();

    if (!supabaseClient) {
      return;
    }

    const client = supabaseClient;

    async function checkSession() {
      const {
        data: { user },
      } = await client.auth.getUser();

      if (!isMounted) {
        return;
      }

      if (!user) {
        clearAllPendingPracticeSessions();
        setIsReady(false);
        router.replace(loginHref);
        return;
      }

      setIsReady(true);
    }

    void checkSession();

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange(async (_event, session) => {
      if (!session) {
        clearAllPendingPracticeSessions();
        setIsReady(false);
        router.replace(loginHref);
        return;
      }

      setIsReady(true);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [hasSupabaseClient, loginHref, router]);

  if (!hasSupabaseClient || !isReady) {
    return (
      <div className="flex min-h-screen items-center justify-center px-6">
        <p className="label max-w-md text-center">
          {!hasSupabaseClient ? supabaseConfigErrorMessage : <>Checking your session<span className="blink">_</span></>}
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
