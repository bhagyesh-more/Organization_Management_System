import Link from "next/link";
import { notFound } from "next/navigation";
import { loadOrgWorkspace } from "@/modules/organizations/context";
import { summarizeWorkloadByUnit } from "@/modules/intelligence/workload";
import { computeDeadlineHealth, type LifecycleCategory } from "@/modules/tasks/lifecycle";

export default async function DashboardPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) notFound();

  const [{ data: tasks }, { data: projects }, { data: members }, { data: audits }] =
    await Promise.all([
      ctx.supabase
        .from("tasks")
        .select("id, unit_id, status_id, due_at, completed_at")
        .eq("org_id", ctx.org.id),
      ctx.supabase
        .from("projects")
        .select("id, state")
        .eq("org_id", ctx.org.id),
      ctx.supabase
        .from("org_memberships")
        .select("id, status")
        .eq("org_id", ctx.org.id),
      ctx.supabase
        .from("audit_logs")
        .select("id, action, entity_type, created_at")
        .eq("org_id", ctx.org.id)
        .order("created_at", { ascending: false })
        .limit(8),
    ]);

  const statusMap = new Map(ctx.statuses.map((s) => [s.id, s]));
  const unitNameMap = new Map(ctx.units.map((u) => [u.id, u.name]));

  const normalizedTasks = (tasks ?? []).map((t) => ({
    id: t.id,
    unitId: t.unit_id,
    lifecycle: (statusMap.get(t.status_id)?.lifecycle ?? "backlog") as LifecycleCategory,
    dueAt: t.due_at,
    completedAt: t.completed_at,
  }));

  const workload = summarizeWorkloadByUnit(normalizedTasks);
  const activeCount = normalizedTasks.filter(
    (t) => t.lifecycle !== "completed" && t.lifecycle !== "cancelled"
  ).length;
  const overdueCount = normalizedTasks.filter(
    (t) => computeDeadlineHealth(t) === "overdue"
  ).length;
  const blockedCount = normalizedTasks.filter((t) => t.lifecycle === "blocked").length;
  const activeMembers = (members ?? []).filter((m) => m.status === "active").length;

  const cards = [
    { label: "Active tasks", value: activeCount, tone: "text-slate-900" },
    { label: "Overdue deadlines", value: overdueCount, tone: overdueCount > 0 ? "text-red-700" : "text-slate-900" },
    { label: "Blocked / On hold", value: blockedCount, tone: blockedCount > 0 ? "text-amber-700" : "text-slate-900" },
    { label: `Active ${ctx.terminology.memberPlural.toLowerCase()}`, value: activeMembers, tone: "text-slate-900" },
    { label: `Active ${ctx.terminology.projectSingular.toLowerCase()}s`, value: (projects ?? []).filter((p) => p.state === "active").length, tone: "text-slate-900" },
  ];

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
            Workspace Overview
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">{ctx.org.name}</h1>
          {ctx.org.description ? (
            <p className="mt-1 text-sm text-slate-600">{ctx.org.description}</p>
          ) : null}
        </div>
        <Link
          href={`/org/${ctx.org.slug}/tasks`}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          Open task board
        </Link>
      </header>

      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5" aria-label="Key metrics">
        {cards.map((card) => (
          <div key={card.label} className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">{card.label}</p>
            <p className={`mt-2 text-2xl font-bold ${card.tone}`}>{card.value}</p>
          </div>
        ))}
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">
            Workload by {ctx.terminology.unitSingular} (non-punitive)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Helps leaders spot overloaded or blocked teams without ranking individuals.
          </p>
          {workload.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No tasks recorded yet.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs text-slate-500">
                  <tr>
                    <th className="py-2 pr-3 font-medium">{ctx.terminology.unitSingular}</th>
                    <th className="py-2 pr-3 font-medium">Active</th>
                    <th className="py-2 pr-3 font-medium">Overdue</th>
                    <th className="py-2 pr-3 font-medium">Blocked</th>
                    <th className="py-2 font-medium">Done</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {workload.map((row) => (
                    <tr key={row.unitId ?? "__unassigned__"}>
                      <td className="py-2.5 pr-3 font-medium text-slate-900">
                        {row.unitId ? (unitNameMap.get(row.unitId) ?? "Unit") : "Unassigned"}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-700">{row.activeCount}</td>
                      <td className="py-2.5 pr-3 text-red-700">{row.overdueCount}</td>
                      <td className="py-2.5 pr-3 text-amber-700">{row.blockedCount}</td>
                      <td className="py-2.5 text-emerald-700">{row.completedCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Recent Audit Activity</h2>
          {(audits ?? []).length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">
              No visible audit records (requires `audit.read` or workspace admin).
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100 text-sm">
              {(audits ?? []).map((entry) => (
                <li key={entry.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-medium text-slate-900">{entry.action}</p>
                    <p className="text-xs text-slate-500">{entry.entity_type}</p>
                  </div>
                  <span className="text-xs text-slate-400">
                    {new Date(entry.created_at).toLocaleDateString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
