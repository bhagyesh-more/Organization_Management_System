import Link from "next/link";
import { notFound } from "next/navigation";
import { loadOrgWorkspace } from "@/modules/organizations/context";
import {
  ContributionReviewForm,
  ContributionSubmitForm,
} from "@/components/oms/contributions-client";
import { ExternalLink } from "lucide-react";

const STATUS_STYLE: Record<string, string> = {
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  verified: "bg-emerald-50 text-emerald-800 border-emerald-200",
  rejected: "bg-red-50 text-red-800 border-red-200",
  draft: "bg-slate-100 text-slate-700 border-slate-200",
};

export default async function ContributionsPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) notFound();

  const [{ data: categories }, { data: entries }, { data: canVerifyOrg }] = await Promise.all([
    ctx.supabase
      .from("contribution_categories")
      .select("id, name")
      .eq("org_id", ctx.org.id)
      .order("sort_order", { ascending: true }),
    ctx.supabase
      .from("contributions")
      .select("id, title, summary, category_id, unit_id, hours_contributed, occurred_on, evidence_url, verification_status, public_verify_token, reviewer_note")
      .eq("org_id", ctx.org.id)
      .order("created_at", { ascending: false }),
    ctx.supabase.rpc("has_org_permission", {
      target_org_id: ctx.org.id,
      perm_key: "contribution.verify",
    }),
  ]);

  const verifierUnitIds = new Set<string>();
  const pendingUnitIds = Array.from(
    new Set(
      (entries ?? [])
        .filter((e) => e.verification_status === "pending" && e.unit_id)
        .map((e) => e.unit_id as string)
    )
  );
  if (!canVerifyOrg && pendingUnitIds.length > 0) {
    const unitChecks = await Promise.all(
      pendingUnitIds.map(async (uid) => {
        const { data } = await ctx.supabase.rpc("has_org_permission", {
          target_org_id: ctx.org.id,
          perm_key: "contribution.verify",
          target_unit_id: uid,
        });
        return data ? uid : null;
      })
    );
    unitChecks.forEach((uid) => {
      if (uid) verifierUnitIds.add(uid);
    });
  }

  const catMap = new Map((categories ?? []).map((c) => [c.id, c.name]));

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
            Verified Recognition
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            {ctx.terminology.contributionLabel}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Submitted entries require authorized verification before issuing an optional public proof link.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={`/org/${ctx.org.slug}/contributions/print`}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            Printable PDF
          </Link>
          <a
            href={`/api/orgs/${ctx.org.slug}/contributions/export`}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            Export CSV
          </a>
        </div>
      </header>

      <ContributionSubmitForm
        orgSlug={ctx.org.slug}
        unitLabel={ctx.terminology.unitSingular}
        categories={categories ?? []}
        units={ctx.units.map((u) => ({ id: u.id, name: u.name }))}
      />

      <section className="space-y-3">
        {(entries ?? []).length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            No contribution entries yet.
          </div>
        ) : (
          (entries ?? []).map((entry) => (
            <article key={entry.id} className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{entry.title}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {catMap.get(entry.category_id) ?? "Category"} · {entry.occurred_on}
                    {entry.hours_contributed !== null ? ` · ${entry.hours_contributed}h` : ""}
                  </p>
                  {entry.summary ? (
                    <p className="mt-1.5 text-sm text-slate-700">{entry.summary}</p>
                  ) : null}
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${
                      STATUS_STYLE[entry.verification_status] ?? STATUS_STYLE.draft
                    }`}
                  >
                    {entry.verification_status}
                  </span>
                  {entry.public_verify_token ? (
                    <Link
                      href={`/verify/${entry.public_verify_token}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-800 hover:bg-blue-100"
                    >
                      Proof link
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  ) : null}
                </div>
              </div>

              {entry.verification_status === "pending" &&
              (Boolean(canVerifyOrg) || (entry.unit_id ? verifierUnitIds.has(entry.unit_id) : false)) ? (
                <ContributionReviewForm orgSlug={ctx.org.slug} contributionId={entry.id} />
              ) : null}
            </article>
          ))
        )}
      </section>
    </div>
  );
}
