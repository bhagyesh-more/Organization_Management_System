"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { AlertCircle, CheckCircle2, Loader2, Lock } from "lucide-react";

interface AuthFormProps {
  mode: "login" | "signup";
  nextPath?: string;
  defaultEmail?: string;
  lockEmail?: boolean;
}

function buildSwitchHref(
  target: "/login" | "/signup",
  nextPath: string,
  defaultEmail: string,
  lockEmail: boolean
): string {
  const params = new URLSearchParams();
  if (nextPath && nextPath !== "/onboarding") params.set("next", nextPath);
  if (defaultEmail) params.set("email", defaultEmail);
  if (target === "/signup" && lockEmail) params.set("lockEmail", "1");
  const qs = params.toString();
  return qs ? `${target}?${qs}` : target;
}

export function AuthForm({
  mode,
  nextPath = "/onboarding",
  defaultEmail = "",
  lockEmail = false,
}: AuthFormProps) {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState(defaultEmail);
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const configured = isSupabaseConfigured();
  const isInviteFlow = nextPath.startsWith("/invite/");

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);

    if (!configured) {
      setError("Supabase environment variables are not configured.");
      return;
    }

    const effectiveEmail = (lockEmail && defaultEmail ? defaultEmail : email).trim();

    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();

      if (mode === "signup") {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: effectiveEmail,
          password,
          options: {
            data: { full_name: fullName.trim() },
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
          },
        });

        if (signUpError) {
          setError(signUpError.message);
          return;
        }

        if (data.session) {
          router.push(nextPath);
          router.refresh();
          return;
        }

        setNotice(
          isInviteFlow
            ? `Account created for ${effectiveEmail}! Check your email inbox to verify your address — the verification link will take you right back to accept your invitation.`
            : "Account created! Check your email inbox to verify your address, then sign in."
        );
        return;
      }

      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: effectiveEmail,
        password,
      });

      if (signInError) {
        setError(signInError.message);
        return;
      }

      router.push(nextPath);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
          Organization Management System
        </p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">
          {mode === "login" ? "Sign in to your workspace" : "Create your account"}
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          {isInviteFlow
            ? mode === "login"
              ? "Sign in with the email address that received the invitation to accept it."
              : "Create your account using the invited organization email to join automatically."
            : mode === "login"
              ? "Access all organizations linked to your single account."
              : "One account can belong to multiple organizations with separate roles."}
        </p>
      </div>

      {error ? (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      {notice ? (
        <div
          role="status"
          className="mb-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === "signup" ? (
          <div>
            <label htmlFor="full-name" className="block text-sm font-medium text-slate-700">
              Full name
            </label>
            <input
              id="full-name"
              type="text"
              required
              minLength={2}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Aarav Deshmukh"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />
          </div>
        ) : null}

        <div>
          <label htmlFor="email" className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
            <span>{lockEmail ? "Invited organization email" : "Email address"}</span>
            {lockEmail ? <Lock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" /> : null}
          </label>
          <input
            id="email"
            type="email"
            required
            readOnly={lockEmail && Boolean(defaultEmail)}
            autoComplete="email"
            value={lockEmail && defaultEmail ? defaultEmail : email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@organization.org"
            className={`mt-1 block w-full rounded-lg border px-3 py-2 text-sm outline-none transition ${
              lockEmail && defaultEmail
                ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-700"
                : "border-slate-300 text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            }`}
          />
          {lockEmail && defaultEmail ? (
            <p className="mt-1 text-[11px] text-slate-500">
              Locked to the email address that received this invitation.
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="password" className="block text-sm font-medium text-slate-700">
            Password
          </label>
          <input
            id="password"
            type="password"
            required
            minLength={8}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-60"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          {mode === "login" ? "Sign in" : "Create account"}
        </button>
      </form>

      <p className="mt-5 text-center text-sm text-slate-600">
        {mode === "login" ? (
          <>
            New here?{" "}
            <Link
              href={buildSwitchHref("/signup", nextPath, defaultEmail, lockEmail)}
              className="font-medium text-blue-700 hover:underline"
            >
              Create an account
            </Link>
          </>
        ) : (
          <>
            Already have an account?{" "}
            <Link
              href={buildSwitchHref("/login", nextPath, defaultEmail, false)}
              className="font-medium text-blue-700 hover:underline"
            >
              Sign in
            </Link>
          </>
        )}
      </p>
    </div>
  );
}
