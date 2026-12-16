"use client";

import { NavigationLink, useNavigationLoader } from "@/components/ui/navigation-loader";
import PasswordField from "@/components/ui/PasswordField";
import AuthShell, { Notice } from "@/components/auth/AuthShell";
import { celebrate } from "@/components/auth/CursorPlate";
import { formatAuthErrorMessage, getAuthRedirectUrl } from "@/lib/auth-feedback";
import { getSupabaseClient, supabaseConfigErrorMessage } from "@/lib/supabase";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";

type AuthMode = "login" | "signup";

const authCopy: Record<
  AuthMode,
  { title: string; accent: string; description: string; button: string; alternateHref: string; alternateLabel: string; alternateCta: string }
> = {
  login: {
    title: "Back to",
    accent: "it.",
    description: "Your exercises, your numbers, where you left them.",
    button: "Log in",
    alternateHref: "/signup",
    alternateLabel: "No account yet?",
    alternateCta: "Create one",
  },
  signup: {
    title: "Your first session takes",
    accent: "four minutes.",
    description: "Free for patients. No video is ever uploaded — only the numbers you choose to save.",
    button: "Create account",
    alternateHref: "/login",
    alternateLabel: "Already have an account?",
    alternateCta: "Log in",
  },
};

export default function AuthForm({ mode }: { mode: AuthMode }) {
  const copy = authCopy[mode];
  const supabase = getSupabaseClient();
  const authUnavailableMessage = !supabase ? supabaseConfigErrorMessage : null;
  const router = useRouter();
  const searchParams = useSearchParams();
  const { startLoading } = useNavigationLoader();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const loginStatusMessage =
    mode === "login"
      ? searchParams.get("reset") === "success"
        ? "Password updated. Sign in with your new password."
        : searchParams.get("confirmed") === "1"
          ? "Email confirmed. You can sign in now."
          : null
      : null;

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

    const response =
      mode === "login"
        ? await supabase.auth.signInWithPassword({ email: normalizedEmail, password })
        : await supabase.auth.signUp({
            email: normalizedEmail,
            password,
            options: {
              emailRedirectTo: getAuthRedirectUrl("/dashboard"),
            },
          });

    if (response.error) {
      setIsPending(false);
      setError(formatAuthErrorMessage(response.error));
      return;
    }

    if (mode === "signup" && !response.data.session) {
      setIsPending(false);
      setPassword("");
      setSuccess("Account created. Check your email to confirm your account before logging in.");
      return;
    }

    const requestedNext = searchParams.get("next");
    const destination =
      requestedNext && requestedNext.startsWith("/") && requestedNext !== "/login"
        ? requestedNext
        : "/dashboard";

    // button stays "pending" while the figure celebrates
    await celebrate(mode === "login" ? "Welcome back. Your plan is waiting." : "Account ready. Session one awaits.");
    startLoading(destination === "/dashboard" ? "Opening your dashboard" : "Opening your session");
    router.push(destination);
  }

  return (
    <AuthShell title={copy.title} accent={copy.accent} description={copy.description}>
      <form onSubmit={handleSubmit} className="w-full max-w-md">
        <p className="label mb-6">{mode === "login" ? "Log in" : "New account"}</p>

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

        <PasswordField
          label="Password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="At least 6 characters"
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          minLength={6}
          required
          wrapperClassName="mb-3 block"
        />

        {mode === "login" ? (
          <div className="mb-5 flex justify-end">
            <NavigationLink href="/forgot-password" loadingLabel="Opening password recovery" className="text-sm underline underline-offset-4 hover:text-signal">
              Forgot password?
            </NavigationLink>
          </div>
        ) : (
          <div className="mb-5" />
        )}

        {authUnavailableMessage ? <Notice tone="bad">{authUnavailableMessage}</Notice> : null}
        {error ? <Notice tone="bad">{error}</Notice> : null}
        {success ?? loginStatusMessage ? <Notice tone="ok">{success ?? loginStatusMessage}</Notice> : null}

        <button type="submit" disabled={isPending || !supabase} className="btn w-full">
          {isPending ? "One moment…" : copy.button} <span aria-hidden>→</span>
        </button>

        <p className="mt-6 border-t-[1.5px] border-ink pt-4 text-sm">
          {copy.alternateLabel}{" "}
          <NavigationLink
            href={copy.alternateHref}
            loadingLabel={mode === "login" ? "Opening account setup" : "Opening login"}
            className="font-semibold underline underline-offset-4 hover:text-signal"
          >
            {copy.alternateCta}
          </NavigationLink>
        </p>
      </form>
    </AuthShell>
  );
}
