"use client";

import AuthShell, { Notice } from "@/components/auth/AuthShell";
import { NavigationLink } from "@/components/ui/navigation-loader";
import { formatAuthErrorMessage, getAuthRedirectUrl } from "@/lib/auth-feedback";
import { backend, getSupabaseClient, supabaseConfigErrorMessage } from "@/lib/supabase";
import { useState, type FormEvent } from "react";

export default function ForgotPasswordForm() {
  const supabase = getSupabaseClient();
  const authUnavailableMessage = !supabase ? supabaseConfigErrorMessage : null;
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (!supabase) {
      setError(supabaseConfigErrorMessage);
      return;
    }

    setIsPending(true);
    const normalizedEmail = email.trim();

    const { error: resetError } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
      redirectTo: getAuthRedirectUrl("/reset-password"),
    });

    setIsPending(false);

    if (resetError) {
      setError(formatAuthErrorMessage(resetError));
      return;
    }

    setSuccess("Password reset link sent. Check your email to continue.");
  }

  return (
    <AuthShell
      title="Locked out?"
      accent="Happens."
      description={
        backend === "local"
          ? "Local mode: no email is sent. Enter your address and you will go straight to choosing a new password."
          : "We will email you a link to set a new password."
      }
    >
      <form onSubmit={handleSubmit} className="w-full max-w-md">
        <p className="label mb-6">Reset password</p>
        <label className="mb-5 block">
          <span className="label mb-2 block text-mute">Email</span>
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            className="field"
            required
          />
        </label>
        {authUnavailableMessage ? <Notice tone="bad">{authUnavailableMessage}</Notice> : null}
        {error ? <Notice tone="bad">{error}</Notice> : null}
        {success ? <Notice tone="ok">{success}</Notice> : null}
        <button type="submit" disabled={isPending || !supabase} className="btn w-full">
          {isPending ? "Sending…" : "Send reset link"} <span aria-hidden>→</span>
        </button>
        <p className="mt-6 border-t-[1.5px] border-ink pt-4 text-sm">
          Remembered it?{" "}
          <NavigationLink href="/login" loadingLabel="Opening login" className="font-semibold underline underline-offset-4 hover:text-signal">
            Back to log in
          </NavigationLink>
        </p>
      </form>
    </AuthShell>
  );
}
