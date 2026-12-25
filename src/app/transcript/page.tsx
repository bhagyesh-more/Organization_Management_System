import Link from "next/link";
import { requireAuthenticatedUser } from "@/modules/organizations/context";
import { Award, ExternalLink } from "lucide-react";

export const dynamic = "force-dynamic";

/**
 * User-owned Cross-Org Contribution Transcript.
 * Aggregates ONLY the signed-in user's verified contributions across every
 * organization they belong to (RLS enforces privacy per organization).
 */
export default async function PersonalTranscriptPage() {
  const { supabase, user } = await requireAuthenticatedUser();

  const { data: memberships } = await supabase
    .from("org_memberships")
    .select("id, org_id, organizations(name, slug)")
    .eq("user_id", user.id);

  const memIds = (memberships ?? []).map((m) => m.id);
  const orgMeta = new Map(
    (memberships ?? []).map((m) => {
      const o = m.organizations as { name?: string; slug?: string } | null;
      return [m.id, { name: o?.name ?? "Organization", slug: o?.slug ?? "" }];
    })
  );

  const { data: entries } =
    memIds.length > 0
      ? await supabase
          .from("contributions")
          .select("id, membership_id, title, summary, hours_contributed, occurred_on, public_verify_token")
          .in("membership_id", memIds)
          .eq("verification_status", "verified")
          .order("occurred_on", { ascending: false })
      : { data: [] };

  const totalHours = (entries ?? []).reduce((sum, e) => sum + (e.hours_contributed ?? 0), 0);

  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      <Link href="/onboarding" className="text-xs font-medium text-blue-700 hover:underline">
        ← Back to Workspaces
      </Link>

      <header className="mt-4 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-blue-700">
            <Award className="h-4 w-4" aria-hidden="true" />
            Portable Personal Record
          </p>
          <h1 className="mt-1 text-3xl font-bold text-slate-900">
            Cross-Org Contribution Transcript
          </h1>
          <p className="mt-1 text-sm text-slate-600">{user.email}</p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-right">
          <p className="text-xs text-emerald-700">Verified entries</p>
          <p className="text-xl font-bold text-emerald-900">
            {(entries ?? []).length} · {totalHours}h
          </p>
        </div>
      </header>

      <section className="mt-6 space-y-3">
        {(entries ?? []).length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            No verified contributions yet across your organizations.
          </div>
        ) : (
          (entries ?? []).map((entry) => {
            const org = orgMeta.get(entry.membership_id);
            return (
              <article key={entry.id} className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-blue-700">{org?.name}</p>
                    <h2 className="mt-0.5 text-base font-semibold text-slate-900">{entry.title}</h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {entry.occurred_on}
                      {entry.hours_contributed !== null ? ` · ${entry.hours_contributed}h` : ""}
                    </p>
                    {entry.summary ? (
                      <p className="mt-2 text-sm text-slate-700">{entry.summary}</p>
                    ) : null}
                  </div>
                  {entry.public_verify_token ? (
                    <Link
                      href={`/verify/${entry.public_verify_token}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-800 hover:bg-blue-100"
                    >
                      Verify link
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  ) : null}
                </div>
              </article>
            );
          })
        )}
      </section>
    </main>
  );
}
