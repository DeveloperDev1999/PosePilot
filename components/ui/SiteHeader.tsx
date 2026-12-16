"use client";

import LogoutButton from "@/components/auth/LogoutButton";
import { NavigationLink } from "@/components/ui/navigation-loader";
import { getSupabaseClient } from "@/lib/supabase";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function SiteHeader({
  className,
  hideGuestActions = false,
}: {
  className?: string;
  hideGuestActions?: boolean;
}) {
  const hasSupabaseClient = Boolean(getSupabaseClient());
  const pathname = usePathname();
  const router = useRouter();
  const [hasUser, setHasUser] = useState(false);
  const [isReady, setIsReady] = useState(!hasSupabaseClient);
  const isLiveSessionRoute = pathname.startsWith("/session/") && pathname.endsWith("/live");

  useEffect(() => {
    let isMounted = true;
    const supabaseClient = getSupabaseClient();

    if (!supabaseClient) {
      return;
    }

    const client = supabaseClient;

    async function loadUser() {
      const {
        data: { user },
      } = await client.auth.getUser();

      if (!isMounted) {
        return;
      }

      setHasUser(Boolean(user));
      setIsReady(true);
    }

    void loadUser();

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, session) => {
      if (!isMounted) {
        return;
      }

      setHasUser(Boolean(session?.user));
      setIsReady(true);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [hasSupabaseClient]);

  useEffect(() => {
    if (!isReady || !hasUser) {
      return;
    }

    router.prefetch("/dashboard");
    router.prefetch("/session");
  }, [hasUser, isReady, router]);

  function handleHeaderNavigation() {
    if (!isLiveSessionRoute) {
      return;
    }

    window.dispatchEvent(new Event("posepilot:leave-live-session"));
  }

  const link = "label whitespace-nowrap px-2 py-2 hover:bg-ink hover:text-paper sm:px-3";

  return (
    <header className={`no-print ${className ?? ""}`}>
      <div className="flex items-center justify-between gap-4 border-b-[1.5px] border-current pb-3">
        <NavigationLink
          href="/"
          loadingLabel="Opening home"
          onClick={handleHeaderNavigation}
          className="flex items-center gap-2.5"
        >
          <BrandMark />
          {/* signed in, phones need the room for three links; the mark alone still reads as the brand */}
          <span className={`text-lg font-extrabold uppercase tracking-tight [font-stretch:125%] ${isReady && hasUser ? "hidden sm:inline" : ""}`}>PosePilot</span>
        </NavigationLink>

        <nav className="flex shrink-0 flex-nowrap items-center justify-end sm:gap-1">
          {isReady && hasUser ? (
            <>
              {pathname !== "/dashboard" ? (
                <NavigationLink href="/dashboard" loadingLabel="Opening your dashboard" onClick={handleHeaderNavigation} className={link}>
                  Progress
                </NavigationLink>
              ) : null}
              {pathname !== "/session" ? (
                <NavigationLink href="/session" loadingLabel="Opening exercises" onClick={handleHeaderNavigation} className={link}>
                  Exercises
                </NavigationLink>
              ) : null}
              <LogoutButton className={`${link} disabled:opacity-50`} />
            </>
          ) : isReady && !hideGuestActions ? (
            <>
              {pathname !== "/login" ? (
                <NavigationLink href="/login" loadingLabel="Opening login" onClick={handleHeaderNavigation} className={link}>
                  Log in
                </NavigationLink>
              ) : null}
              {pathname !== "/signup" ? (
                <NavigationLink href="/signup" loadingLabel="Opening account setup" onClick={handleHeaderNavigation} className="label whitespace-nowrap bg-signal px-3 py-2 text-ink hover:bg-ink hover:text-paper">
                  Start free
                </NavigationLink>
              ) : null}
            </>
          ) : null}
        </nav>
      </div>
    </header>
  );
}

export function BrandMark({ size = 28 }: { size?: number }) {
  // two limbs meeting at a joint, with the measured angle
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" fill="var(--color-ink)" stroke="var(--color-paper)" strokeOpacity="0.25" />
      <path d="M7 25 L16 12 L26 21" fill="none" stroke="var(--color-paper)" strokeWidth="3" strokeLinecap="square" />
      <path d="M12.3 18.3 A6.5 6.5 0 0 0 20.8 16.5" fill="none" stroke="var(--color-signal)" strokeWidth="2" />
      <circle cx="16" cy="12" r="2.6" fill="var(--color-signal)" />
    </svg>
  );
}
