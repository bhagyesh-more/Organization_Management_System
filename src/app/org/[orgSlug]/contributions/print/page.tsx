import Link from "next/link";
import { notFound } from "next/navigation";
import { loadOrgWorkspace } from "@/modules/organizations/context";
import { PrintButton } from "@/components/oms/print-button";

export default async function PrintablePassportPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) notFound();

  const [{ data: profile }, { data: entries }, { data: categories }] = await Promise.all([
    ctx.supabase.from("profiles").select("full_name, email").eq("id", ctx.user.id).maybeSingle(),
    ctx.supabase
      .from("contributions")
      .select("id, title, category_id, occurred_on, hours_contributed, summary, verified_at, public_verify_token")
      .eq("org_id", ctx.org.id)
      .eq("membership_id", ctx.membership.id)
      .eq("verification_status", "verified")
      .order("occurred_on", { ascending: false }),
    ctx.supabase
      .from("contribution_categories")
      .select("id, name")
      .eq("org_id", ctx.org.id),
  ]);

  const catMap = new Map((categories ?? []).map((c) => [c.id, c.name]));
  const totalHours = (entries ?? []).reduce((sum, e) => sum + (e.hours_contributed ?? 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between print:hidden">
        <Link href={`/org/${ctx.org.slug}/contributions`} className="text-xs font-medium text-blue-700 hover:underline">
          ← Back to {ctx.terminology.contributionLabel}
        </Link>
        <PrintButton />
      </div>

      <article className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-10 shadow-sm print:border-0 print:shadow-none">
        <header className="border-b-2 border-slate-900 pb-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-blue-700">
            {ctx.org.name} · Official Verified Record
          </p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">
            {ctx.terminology.contributionLabel}
          </h1>
          <div className="mt-3 flex flex-wrap justify-between gap-2 text-sm text-slate-700">
            <span>
              <strong>Member:</strong> {profile?.full_name || profile?.email}
            </span>
            <span>
              <strong>Verified Total:</strong> {(entries ?? []).length} entries · {totalHours} hours
            </span>
          </div>
        </header>

        <section className="mt-6 space-y-4">
          {(entries ?? []).length === 0 ? (
            <p className="text-sm text-slate-500">No verified entries recorded yet.</p>
          ) : (
            (entries ?? []).map((e) => (
              <div key={e.id} className="border-b border-slate-100 pb-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">{e.title}</h2>
                    <p className="text-xs text-slate-500">
                      {catMap.get(e.category_id) ?? "Category"} · {e.occurred_on}
                      {e.hours_contributed !== null ? ` · ${e.hours_contributed}h` : ""}
                    </p>
                  </div>
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800">
                    Verified
                  </span>
                </div>
                {e.summary ? <p className="mt-1.5 text-sm text-slate-700">{e.summary}</p> : null}
                {e.public_verify_token ? (
                  <p className="mt-1 font-mono text-[10px] text-slate-400">
                    Proof path: /verify/{e.public_verify_token}
                  </p>
                ) : null}
              </div>
            ))
          )}
        </section>

        <footer className="mt-8 border-t border-slate-200 pt-4 text-xs text-slate-500">
          Issued via Organization Management System on {new Date().toLocaleDateString()}.
        </footer>
      </article>
    </div>
  );
}
