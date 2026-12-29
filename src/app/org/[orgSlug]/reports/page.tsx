import { notFound } from "next/navigation";
import { loadOrgWorkspace } from "@/modules/organizations/context";
import { PrintButton } from "@/components/oms/print-button";
import { summarizeWorkloadByUnit } from "@/modules/intelligence/workload";
import { computeDeadlineHealth, type LifecycleCategory } from "@/modules/tasks/lifecycle";
import { SopRunnerForm } from "@/components/oms/comms-client";

export default async function ReportsPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) notFound();

  const [{ data: tasks }, { data: events }, { data: contribs }, { data: docs }] =
    await Promise.all([
      ctx.supabase
        .from("tasks")
        .select("id, unit_id, status_id, due_at, completed_at")
        .eq("org_id", ctx.org.id),
      ctx.supabase.from("events").select("id, state").eq("org_id", ctx.org.id),
      ctx.supabase
        .from("contributions")
        .select("id, verification_status, hours_contributed")
        .eq("org_id", ctx.org.id),
      ctx.supabase.from("documents").select("id, doc_type").eq("org_id", ctx.org.id),
    ]);

  const statusMap = new Map(ctx.statuses.map((s) => [s.id, s]));
  const unitMap = new Map(ctx.units.map((u) => [u.id, u.name]));

  const statusCounts = new Map<string, number>();
  const normalized = (tasks ?? []).map((t) => {
    const status = statusMap.get(t.status_id);
    const label = status?.label ?? "Unknown";
    statusCounts.set(label, (statusCounts.get(label) ?? 0) + 1);
    return {
      id: t.id,
      unitId: t.unit_id,
      lifecycle: (status?.lifecycle ?? "backlog") as LifecycleCategory,
      dueAt: t.due_at,
      completedAt: t.completed_at,
    };
  });

  const totalTasks = normalized.length || 1;
  const workload = summarizeWorkloadByUnit(normalized);
  const verifiedContribs = (contribs ?? []).filter((c) => c.verification_status === "verified");
  const totalVerifiedHours = verifiedContribs.reduce(
    (sum, c) => sum + (c.hours_contributed ?? 0),
    0
  );
  const overdueTotal = normalized.filter((t) => computeDeadlineHealth(t) === "overdue").length;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
            Module 5.11 · Non-Punitive Intelligence
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">Reports &amp; Operations</h1>
          <p className="mt-1 text-sm text-slate-600">
            Operational visibility across work, events, knowledge, and verified impact — never member rankings.
          </p>
        </div>
        <PrintButton />
      </header>

      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Total tasks</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{normalized.length}</p>
          <p className="text-xs text-red-700">{overdueTotal} overdue</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Events recorded</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{(events ?? []).length}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Verified contributions</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">{verifiedContribs.length}</p>
          <p className="text-xs text-slate-500">{totalVerifiedHours} verified hours</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Memory records</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{(docs ?? []).length}</p>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Task Status Distribution</h2>
          <div className="mt-4 space-y-3">
            {Array.from(statusCounts.entries()).length === 0 ? (
              <p className="text-sm text-slate-500">No tasks recorded yet.</p>
            ) : (
              Array.from(statusCounts.entries()).map(([label, count]) => {
                const pct = Math.round((count / totalTasks) * 100);
                return (
                  <div key={label}>
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-800">{label}</span>
                      <span className="text-slate-500">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-blue-600"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">
            Load Balance by {ctx.terminology.unitSingular}
          </h2>
          <div className="mt-4 space-y-3">
            {workload.length === 0 ? (
              <p className="text-sm text-slate-500">No active workload yet.</p>
            ) : (
              workload.map((row) => (
                <div key={row.unitId ?? "__none__"} className="rounded-lg bg-slate-50 p-3 text-xs">
                  <div className="flex justify-between font-medium text-slate-900">
                    <span>{row.unitId ? unitMap.get(row.unitId) ?? "Unit" : "Unassigned"}</span>
                    <span>
                      {row.activeCount} active · {row.overdueCount} overdue · {row.blockedCount} blocked
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      <SopRunnerForm
        orgSlug={ctx.org.slug}
        unitLabel={ctx.terminology.unitSingular}
        units={ctx.units.map((u) => ({ id: u.id, name: u.name }))}
      />
    </div>
  );
}
