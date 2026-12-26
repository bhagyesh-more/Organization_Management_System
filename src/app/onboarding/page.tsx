import Link from "next/link";
import { loadMyOrganizations, requireAuthenticatedUser } from "@/modules/organizations/context";
import { signOutAction } from "@/modules/organizations/actions";
import { canCreateOrganization } from "@/modules/organizations/governance";
import { OnboardingForm } from "@/components/oms/onboarding-form";
import { ThemeToggle } from "@/components/oms/theme-toggle";
import { ArrowRight, Building2, Lock, LogOut } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const { user } = await requireAuthenticatedUser();
  const orgs = await loadMyOrganizations();
  const canCreate = canCreateOrganization(user.email, process.env.PLATFORM_ADMIN_EMAILS);

  return (
    <main className="mx-auto max-w-4xl px-6 py-10 lg:py-14">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
            Organization Management System
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">Your Workspaces</h1>
          <p className="mt-1 text-sm text-slate-600">Signed in as {user.email}</p>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle compact />
          <Link
            href="/transcript"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            My transcript
          </Link>
          <form action={signOutAction}>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </button>
          </form>
        </div>
      </header>

      {orgs.length > 0 ? (
        <section className="mt-8" aria-label="Existing organizations">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
            Open an existing workspace
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {orgs.map((org) => (
              <Link
                key={org.org_id}
                href={`/org/${org.slug}/dashboard`}
                className="group flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-blue-400"
              >
                <div className="flex items-center gap-3">
                  <span
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-white"
                    style={{ backgroundColor: org.brand_color }}
                  >
                    <Building2 className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{org.name}</p>
                    <p className="text-xs text-slate-500">
                      /{org.slug} · {org.title ?? "Member"}
                    </p>
                  </div>
                </div>
                <ArrowRight
                  className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-blue-600"
                  aria-hidden="true"
                />
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section className="mt-10 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Create a new organization</h2>
        {canCreate ? (
          <>
            <p className="mt-1 text-sm text-slate-600">
              Each organization gets an isolated workspace powered by Row-Level Security.
            </p>
            <div className="mt-6">
              <OnboardingForm />
            </div>
          </>
        ) : (
          <div className="mt-3 flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
            <p>
              Organization creation is restricted to platform administrators. Please ask your
              platform administrator to create the workspace and share an Organization Manager invite
              link.
            </p>
          </div>
        )}
      </section>
    </main>
  );
}
