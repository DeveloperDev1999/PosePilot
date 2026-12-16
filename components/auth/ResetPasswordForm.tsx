"use client";

import AuthShell, { Notice } from "@/components/auth/AuthShell";
import { celebrate } from "@/components/auth/CursorPlate";
import { NavigationLink, useNavigationLoader } from "@/components/ui/navigation-loader";
import PasswordField from "@/components/ui/PasswordField";
import { formatAuthErrorMessage } from "@/lib/auth-feedback";
import { getSupabaseClient, supabaseConfigErrorMessage } from "@/lib/supabase";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

export default function ResetPasswordForm() {
  const hasSupabaseClient = Boolean(getSupabaseClient());
  const authUnavailableMessage = !hasSupabaseClient ? supabaseConfigErrorMessage : null;
  const router = useRouter();
  const { startLoading } = useNavigationLoader();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [isCheckingRecovery, setIsCheckingRecovery] = useState(hasSupabaseClient);

  useEffect(() => {
    let isMounted = true;
    const supabaseClient = getSupabaseClient();

    if (!supabaseClient) {
      return;
    }

    const client = supabaseClient;

    async function checkRecoveryState() {
      const { data } = await client.auth.getSession();

      if (isMounted) {
        setIsReady(Boolean(data.session));
        setIsCheckingRecovery(false);
      }
    }

    void checkRecoveryState();

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event, session) => {
      if (!isMounted) {
        return;
      }

      if (event === "PASSWORD_RECOVERY" || Boolean(session)) {
        setIsReady(true);
        setIsCheckingRecovery(false);
        return;
      }

      if (event === "SIGNED_OUT") {
        setIsReady(false);
        setIsCheckingRecovery(false);
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [hasSupabaseClient]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    const supabaseClient = getSupabaseClient();

    if (!supabaseClient) {
      setError(supabaseConfigErrorMessage);
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setIsPending(true);

    const client = supabaseClient;

    const { error: updateError } = await client.auth.updateUser({ password });

    setIsPending(false);

    if (updateError) {
      setError(formatAuthErrorMessage(updateError));
      return;
    }

    setSuccess("Password updated. Redirecting to login.");
    await client.auth.signOut();
    await celebrate("New password set. Log in with it next.");
    startLoading("Opening login");
    window.setTimeout(() => {
      router.push("/login?reset=success");
    }, 300);
  }

  return (
    <AuthShell title="Pick a new" accent="password." description="Then you are straight back to your exercises.">
      <form onSubmit={handleSubmit} className="w-full max-w-md">
        <p className="label mb-6">New password</p>
        {isCheckingRecovery ? (
          <p className="mb-5 text-sm text-mute">Checking your reset link…</p>
        ) : !isReady ? (
          <p className="mb-5 text-sm text-mute">Open the reset link from your email to continue.</p>
        ) : (
          <>
            <PasswordField
              label="New password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="At least 6 characters"
              autoComplete="new-password"
              required
              wrapperClassName="mb-4 block"
            />
            <PasswordField
              label="Confirm password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              placeholder="Type it again"
              autoComplete="new-password"
              required
              wrapperClassName="mb-5 block"
            />
          </>
        )}
        {authUnavailableMessage ? <Notice tone="bad">{authUnavailableMessage}</Notice> : null}
        {error ? <Notice tone="bad">{error}</Notice> : null}
        {success ? <Notice tone="ok">{success}</Notice> : null}
        <button type="submit" disabled={isPending || !isReady || !hasSupabaseClient} className="btn w-full">
          {isPending ? "Saving…" : "Save password"} <span aria-hidden>→</span>
        </button>
        <p className="mt-6 border-t-[1.5px] border-ink pt-4 text-sm">
          Link expired?{" "}
          <NavigationLink href="/forgot-password" loadingLabel="Opening password recovery" className="font-semibold underline underline-offset-4 hover:text-signal">
            Send a new one
          </NavigationLink>
        </p>
      </form>
    </AuthShell>
  );
}
