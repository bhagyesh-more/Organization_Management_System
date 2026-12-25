import crypto from "crypto";
import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { signOutToRedirectAction } from "@/modules/organizations/actions";
import { AcceptInviteForm } from "@/components/oms/member-controls";
import { AlertTriangle, Building2, CheckCircle2, LogOut, UserPlus } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const supabase = await createSupabaseServerClient();

  const tokenHash = crypto.createHash("sha256").update(token.trim()).digest("hex");
  const [{ data: authData }, { data: previewRows }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.rpc("get_org_invitation_preview", { p_token_hash: tokenHash }),
  ]);

  const user = authData.user;
  const preview = previewRows?.[0];
  const status = preview?.status ?? "not_found";

  if (status !== "valid" || !preview?.invited_email) {
    const title =
      status === "accepted"
        ? "Invitation already accepted"
        : status === "revoked"
          ? "Invitation revoked"
          : status === "expired"
            ? "Invitation expired"
            : "Invitation not found";
    const description =
      status === "accepted"
        ? "This invite link has already been used. Sign in to access your workspace."
        : status === "revoked"
          ? "An Organization Manager revoked this invite link. Ask them to send a fresh invite."
          : status === "expired"
            ? "This invite link has passed its 7-day expiry. Ask your Organization Manager to resend it."
            : "We could not find an active invitation matching this link.";

    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 py-12">
        <div className="w-full rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
          <div
            className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${
              status === "accepted"
                ? "bg-emerald-50 text-emerald-700"
                : "bg-amber-50 text-amber-700"
            }`}
          >
            {status === "accepted" ? (
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            ) : (
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            )}
          </div>
          <h1 className="mt-4 text-xl font-bold text-slate-900">{title}</h1>
          <p className="mt-1.5 text-sm text-slate-600">{description}</p>
          <div className="mt-6 flex flex-col gap-2.5">
            <Link
              href={status === "accepted" && preview?.org_slug ? `/org/${preview.org_slug}/dashboard` : "/login"}
              className="block w-full rounded-lg bg-blue-600 px-4 py-2.5 text-center text-sm font-medium text-white hover:bg-blue-700"
            >
              {status === "accepted" ? "Open workspace" : "Go to sign in"}
            </Link>
            <Link
              href="/"
              className="block w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-center text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              Back to home
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const invitedEmail = preview.invited_email;
  const userEmail = (user?.email ?? "").trim().toLowerCase();
  const emailMatches = Boolean(user) && userEmail === invitedEmail.trim().toLowerCase();
  const nextPath = `/invite/${token}`;
  const loginHref = `/login?next=${encodeURIComponent(nextPath)}&email=${encodeURIComponent(invitedEmail)}`;
  const signupHref = `/signup?next=${encodeURIComponent(nextPath)}&email=${encodeURIComponent(invitedEmail)}&lockEmail=1`;

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 py-12">
      <div className="w-full rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
        <div
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-white"
          style={{ backgroundColor: preview.brand_color ?? "#2563eb" }}
        >
          <Building2 className="h-5 w-5" aria-hidden="true" />
        </div>
        <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-blue-700">
          Workspace Invitation
        </p>
        <h1 className="mt-1 text-xl font-bold text-slate-900">
          Join {preview.org_name ?? "Organization"}
        </h1>

        <dl className="mt-4 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
          <div className="flex justify-between gap-2">
            <dt className="text-slate-500">Role</dt>
            <dd className="font-medium text-slate-900">{preview.role_name}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-slate-500">Scope</dt>
            <dd className="font-medium text-slate-900">
              {preview.unit_name ?? "All chapters / Org-wide"}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-slate-500">Invited email</dt>
            <dd className="truncate font-mono text-xs font-medium text-slate-900">
              {invitedEmail}
            </dd>
          </div>
          {preview.expires_at ? (
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Expires</dt>
              <dd className="text-xs text-slate-700">{preview.expires_at.slice(0, 10)}</dd>
            </div>
          ) : null}
        </dl>

        <div className="mt-6">
          {user && emailMatches ? (
            <>
              <p className="mb-3 flex items-center gap-1.5 text-xs text-emerald-700">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                Signed in as {user.email}
              </p>
              <AcceptInviteForm token={token} />
            </>
          ) : user && !emailMatches ? (
            <div className="space-y-3">
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <p className="font-semibold">Wrong account signed in</p>
                <p className="mt-1">
                  This invitation is for <strong>{invitedEmail}</strong>, but you are currently
                  signed in as <strong>{user.email}</strong>. Sign out and sign in (or create an
                  account) using <strong>{invitedEmail}</strong>.
                </p>
              </div>
              <form action={signOutToRedirectAction}>
                <input type="hidden" name="redirectTo" value={loginHref} />
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Sign out &amp; switch account
                </button>
              </form>
            </div>
          ) : (
            <div className="space-y-3">
              <Link
                href={loginHref}
                className="block w-full rounded-lg bg-blue-600 px-4 py-2.5 text-center text-sm font-medium text-white hover:bg-blue-700"
              >
                Sign in with {invitedEmail}
              </Link>
              <Link
                href={signupHref}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-center text-sm font-medium text-slate-800 hover:bg-slate-50"
              >
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                Create account using {invitedEmail}
              </Link>
              <p className="text-center text-[11px] text-slate-500">
                You must sign in or register with <strong>{invitedEmail}</strong> to accept this
                invitation.
              </p>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
