import { notFound } from "next/navigation";
import { loadOrgWorkspace } from "@/modules/organizations/context";
import { computeDeadlineHealth, type LifecycleCategory, type TaskPriority } from "@/modules/tasks/lifecycle";
import { TaskBoardClient } from "@/components/oms/task-board-client";

export default async function TasksPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) notFound();

  const [{ data: tasks }, { data: projects }] = await Promise.all([
    ctx.supabase
      .from("tasks")
      .select("id, title, description, status_id, priority, due_at, completed_at, unit_id, project_id")
      .eq("org_id", ctx.org.id)
      .order("created_at", { ascending: false }),
    ctx.supabase
      .from("projects")
      .select("id, title")
      .eq("org_id", ctx.org.id)
      .order("title", { ascending: true }),
  ]);

  const statusMap = new Map(ctx.statuses.map((s) => [s.id, s]));
  const unitMap = new Map(ctx.units.map((u) => [u.id, u.name]));
  const projectMap = new Map((projects ?? []).map((p) => [p.id, p.title]));

  const items = (tasks ?? []).map((task) => {
    const status = statusMap.get(task.status_id);
    const lifecycle = (status?.lifecycle ?? "backlog") as LifecycleCategory;
    return {
      id: task.id,
      title: task.title,
      description: task.description,
      statusId: task.status_id,
      statusLabel: status?.label ?? "Unknown",
      statusColor: status?.color_hex ?? "#64748b",
      priority: task.priority as TaskPriority,
      deadlineHealth: computeDeadlineHealth({
        lifecycle,
        dueAt: task.due_at,
        completedAt: task.completed_at,
      }),
      dueAt: task.due_at,
      unitName: task.unit_id ? (unitMap.get(task.unit_id) ?? null) : null,
      projectTitle: task.project_id ? (projectMap.get(task.project_id) ?? null) : null,
    };
  });

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
          Work Distribution
        </p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Tasks</h1>
        <p className="mt-1 text-sm text-slate-600">
          Status, priority, and deadline health are tracked independently on every task.
        </p>
      </header>

      <TaskBoardClient
        orgSlug={ctx.org.slug}
        unitLabel={ctx.terminology.unitSingular}
        projectLabel={ctx.terminology.projectSingular}
        tasks={items}
        statuses={ctx.statuses.map((s) => ({
          id: s.id,
          label: s.label,
          colorHex: s.color_hex,
          requiresReason: s.requires_reason,
          requiresEvidence: s.requires_evidence,
        }))}
        units={ctx.units.map((u) => ({ id: u.id, name: u.name }))}
        projects={(projects ?? []).map((p) => ({ id: p.id, title: p.title }))}
      />
    </div>
  );
}
