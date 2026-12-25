import Link from "next/link";
import { notFound } from "next/navigation";
import { loadOrgWorkspace } from "@/modules/organizations/context";
import { MemoryCreateForms } from "@/components/oms/memory-client";
import { Search } from "lucide-react";

const VISIBILITY_LABEL: Record<string, string> = {
  public_publishable: "Public publishable",
  org_members: "Org members",
  unit_members: "Unit only",
  restricted_roles: "Restricted",
};

export default async function MemoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ orgSlug: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const { orgSlug } = await params;
  const { q } = await searchParams;
  const query = q?.trim() ?? "";

  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) notFound();

  const [docsRes, decisionsRes, projectsRes] = await Promise.all([
    query
      ? ctx.supabase.rpc("search_authorized_documents", {
          target_org_id: ctx.org.id,
          search_query: query,
          max_results: 25,
        })
      : ctx.supabase
          .from("documents")
          .select("id, title, doc_type, visibility, unit_id, updated_at")
          .eq("org_id", ctx.org.id)
          .order("updated_at", { ascending: false })
          .limit(30),
    ctx.supabase
      .from("decisions")
      .select("id, title, context, decision_text, status, visibility, supersedes_decision_id, created_at")
      .eq("org_id", ctx.org.id)
      .order("created_at", { ascending: false })
      .limit(20),
    ctx.supabase
      .from("projects")
      .select("id, title")
      .eq("org_id", ctx.org.id)
      .order("title", { ascending: true }),
  ]);

  const docs = docsRes.data ?? [];
  const decisions = decisionsRes.data ?? [];
  const unitMap = new Map(ctx.units.map((u) => [u.id, u.name]));

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
            Institutional Continuity
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">Organization Memory</h1>
          <p className="mt-1 text-sm text-slate-600">
            Search respects document visibility and RLS permissions automatically.
          </p>
        </div>

        <form method="GET" className="flex items-center gap-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              name="q"
              defaultValue={query}
              placeholder="Search authorized docs..."
              className="w-60 rounded-lg border border-slate-300 bg-white py-2 pl-8 pr-3 text-sm outline-none focus:border-blue-600"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Search
          </button>
        </form>
      </header>

      <MemoryCreateForms
        orgSlug={ctx.org.slug}
        unitLabel={ctx.terminology.unitSingular}
        units={ctx.units.map((u) => ({ id: u.id, name: u.name }))}
        projects={(projectsRes.data ?? []).map((p) => ({ id: p.id, title: p.title }))}
        existingDecisions={decisions.map((d) => ({ id: d.id, title: d.title, status: d.status }))}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">
            {query ? `Search results for "${query}"` : "Documents & Meeting Minutes"}
          </h2>
          {docs.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">
              {query ? "No authorized documents matched your search." : "No documents recorded yet."}
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100">
              {docs.map((doc) => (
                <li key={doc.id} className="py-3">
                  <Link
                    href={`/org/${ctx.org.slug}/memory/${doc.id}`}
                    className="group flex items-start justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-900 group-hover:text-blue-700">
                        {doc.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {doc.doc_type.replace("_", " ")}
                        {doc.unit_id ? ` · ${unitMap.get(doc.unit_id) ?? ctx.terminology.unitSingular}` : ""}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                      {VISIBILITY_LABEL[doc.visibility] ?? doc.visibility}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Decision Log (ADR Chain)</h2>
          {decisions.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No recorded decisions yet.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {decisions.map((decision) => (
                <li
                  key={decision.id}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900">{decision.title}</p>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ${
                        decision.status === "superseded"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {decision.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{decision.decision_text}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
