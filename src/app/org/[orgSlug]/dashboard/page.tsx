import Link from "next/link";
import { notFound } from "next/navigation";
import { loadOrgWorkspace } from "@/modules/organizations/context";
import { summarizeWorkloadByUnit } from "@/modules/intelligence/workload";
import { computeDeadlineHealth, type LifecycleCategory } from "@/modules/tasks/lifecycle";
import { PrintButton } from "@/components/oms/print-button";
import {
  AlertTriangle,
  CheckCircle2,
  CheckSquare,
  Circle,
  FolderKanban,
  PauseCircle,
  Users,
} from "lucide-react";

export default async function DashboardPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) notFound();

  const [
    { data: tasks },
    { data: projects },
    { data: members },
    { data: audits },
    { count: rolesCount },
    { count: pendingInvitesCount },
  ] = await Promise.all([
    ctx.supabase
      .from("tasks")
      .select("id, unit_id, status_id, due_at, completed_at")
      .eq("org_id", ctx.org.id),
    ctx.supabase.from("projects").select("id, state").eq("org_id", ctx.org.id),
    ctx.supabase.from("org_memberships").select("id, status").eq("org_id", ctx.org.id),
    ctx.supabase
      .from("audit_logs")
      .select("id, action, entity_type, created_at")
      .eq("org_id", ctx.org.id)
      .order("created_at", { ascending: false })
      .limit(8),
    ctx.supabase.from("roles").select("id", { count: "exact", head: true }).eq("org_id", ctx.org.id),
    ctx.supabase
      .from("org_invitations")
      .select("id", { count: "exact", head: true })
      .eq("org_id", ctx.org.id)
      .is("accepted_at", null)
      .is("revoked_at", null),
  ]);

  const statusMap = new Map(ctx.statuses.map((s) => [s.id, s]));
  const unitNameMap = new Map(ctx.units.map((u) => [u.id, u.name]));

  const normalizedTasks = (tasks ?? []).map((t) => ({
    id: t.id,
    unitId: t.unit_id,
    statusId: t.status_id,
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
  const activeProjects = (projects ?? []).filter((p) => p.state === "active").length;

  // Compute SVG donut chart segments by status
  const statusCounts = ctx.statuses
    .map((status) => ({
      id: status.id,
      label: status.label,
      color: status.color_hex,
      count: normalizedTasks.filter((t) => t.statusId === status.id).length,
    }))
    .filter((entry) => entry.count > 0);
  const totalTasks = normalizedTasks.length;
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let runningOffset = 0;

  const setupSteps = [
    {
      label: "Upload organization logo & brand color",
      done: Boolean(ctx.org.logo_url),
      href: `/org/${ctx.org.slug}/settings`,
    },
    {
      label: `Create your first ${ctx.terminology.unitSingular.toLowerCase()} / chapter`,
      done: ctx.units.length > 0,
      href: `/org/${ctx.org.slug}/units`,
    },
    {
      label: "Add roles using quick presets",
      done: (rolesCount ?? 0) > 1,
      href: `/org/${ctx.org.slug}/settings`,
    },
    {
      label: "Invite your first team member",
      done: activeMembers > 1 || (pendingInvitesCount ?? 0) > 0,
      href: `/org/${ctx.org.slug}/members`,
    },
    {
      label: "Create & assign your first task",
      done: totalTasks > 0,
      href: `/org/${ctx.org.slug}/tasks`,
    },
  ];
  const setupCompleted = setupSteps.filter((step) => step.done).length;
  const showChecklist = ctx.isAdmin && setupCompleted < setupSteps.length;

  const cards = [
    {
      label: "Active tasks",
      value: activeCount,
      tone: "text-slate-900",
      accent: "border-t-blue-500",
      icon: CheckSquare,
      iconTone: "text-blue-600",
    },
    {
      label: "Overdue deadlines",
      value: overdueCount,
      tone: overdueCount > 0 ? "text-red-700" : "text-slate-900",
      accent: overdueCount > 0 ? "border-t-red-500" : "border-t-slate-300",
      icon: AlertTriangle,
      iconTone: overdueCount > 0 ? "text-red-600" : "text-slate-400",
    },
    {
      label: "Blocked / On hold",
      value: blockedCount,
      tone: blockedCount > 0 ? "text-amber-700" : "text-slate-900",
      accent: blockedCount > 0 ? "border-t-amber-500" : "border-t-slate-300",
      icon: PauseCircle,
      iconTone: blockedCount > 0 ? "text-amber-600" : "text-slate-400",
    },
    {
      label: `Active ${ctx.terminology.memberPlural.toLowerCase()}`,
      value: activeMembers,
      tone: "text-slate-900",
      accent: "border-t-emerald-500",
      icon: Users,
      iconTone: "text-emerald-600",
    },
    {
      label: `Active ${ctx.terminology.projectSingular.toLowerCase()}s`,
      value: activeProjects,
      tone: "text-slate-900",
      accent: "border-t-violet-500",
      icon: FolderKanban,
      iconTone: "text-violet-600",
    },
  ];

  const maxUnitTotal = Math.max(
    1,
    ...workload.map((w) => w.activeCount + w.completedCount)
  );

  return (
    <div className="space-y-6">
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
        <div className="flex flex-wrap items-center gap-2">
          <PrintButton />
          <Link
            href={`/org/${ctx.org.slug}/tasks`}
            className="print:hidden rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Open task board
          </Link>
        </div>
      </header>

      {showChecklist ? (
        <section className="print:hidden rounded-xl border border-blue-200 bg-blue-50/70 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Getting Started ({setupCompleted}/{setupSteps.length} complete)
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                Quick checklist to set up your fresh workspace.
              </p>
            </div>
            <div className="h-2 w-32 overflow-hidden rounded-full bg-white/80">
              <div
                className="h-full rounded-full bg-blue-600 transition-all"
                style={{ width: `${(setupCompleted / setupSteps.length) * 100}%` }}
              />
            </div>
          </div>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {setupSteps.map((step) => (
              <li key={step.label}>
                <Link
                  href={step.href}
                  className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 transition hover:border-blue-400"
                >
                  {step.done ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <Circle className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  )}
                  <span className={step.done ? "line-through text-slate-500" : ""}>{step.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5" aria-label="Key metrics">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className={`rounded-xl border border-t-4 border-slate-200 bg-white p-4 shadow-xs ${card.accent}`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-slate-500">{card.label}</p>
                <Icon className={`h-4 w-4 shrink-0 ${card.iconTone}`} aria-hidden="true" />
              </div>
              <p className={`mt-2 text-2xl font-bold ${card.tone}`}>{card.value}</p>
            </div>
          );
        })}
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Task Status Breakdown</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Visual snapshot across all workflow stages.
          </p>
          {totalTasks === 0 ? (
            <p className="mt-6 text-sm text-slate-500">
              No tasks yet — create tasks to see status distribution.
            </p>
          ) : (
            <div className="mt-4 flex flex-wrap items-center gap-6">
              <svg
                width="132"
                height="132"
                viewBox="0 0 132 132"
                className="shrink-0 -rotate-90"
                role="img"
                aria-label="Task status donut chart"
              >
                <circle
                  cx="66"
                  cy="66"
                  r={radius}
                  fill="none"
                  stroke="#e2e8f0"
                  strokeWidth="16"
                />
                {statusCounts.map((seg) => {
                  const len = (seg.count / totalTasks) * circumference;
                  const dashOffset = -runningOffset;
                  runningOffset += len;
                  return (
                    <circle
                      key={seg.id}
                      cx="66"
                      cy="66"
                      r={radius}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth="16"
                      strokeDasharray={`${len} ${circumference - len}`}
                      strokeDashoffset={dashOffset}
                    />
                  );
                })}
              </svg>
              <ul className="min-w-40 flex-1 space-y-2 text-xs">
                {statusCounts.map((seg) => (
                  <li key={seg.id} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-slate-700">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: seg.color }}
                      />
                      {seg.label}
                    </span>
                    <span className="font-semibold text-slate-900">{seg.count}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">
            Workload by {ctx.terminology.unitSingular} (non-punitive)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Spot overloaded or blocked teams without ranking individuals.
          </p>
          {workload.length === 0 ? (
            <p className="mt-6 text-sm text-slate-500">No tasks recorded yet.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {workload.map((row) => {
                const name = row.unitId ? (unitNameMap.get(row.unitId) ?? "Unit") : "Unassigned";
                const activePct = (row.activeCount / maxUnitTotal) * 100;
                const donePct = (row.completedCount / maxUnitTotal) * 100;
                return (
                  <div key={row.unitId ?? "__unassigned__"} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-900">{name}</span>
                      <span className="text-slate-500">
                        {row.activeCount} active · {row.completedCount} done
                        {row.overdueCount > 0 ? ` · ${row.overdueCount} overdue` : ""}
                      </span>
                    </div>
                    <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full bg-blue-600"
                        style={{ width: `${activePct}%` }}
                        title={`${row.activeCount} active`}
                      />
                      <div
                        className="h-full bg-emerald-500"
                        style={{ width: `${donePct}%` }}
                        title={`${row.completedCount} done`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-slate-900">Recent Audit Activity</h2>
        {(audits ?? []).length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">
            No visible audit records yet.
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
      </section>
    </div>
  );
}
