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

  const [
    { data: tasks },
    { data: projects },
    { data: assignees },
    { data: memberships },
    { data: canAssign },
  ] = await Promise.all([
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
    ctx.supabase
      .from("task_assignees")
      .select("task_id, membership_id")
      .eq("org_id", ctx.org.id),
    ctx.supabase
      .from("org_memberships")
      .select("id, user_id, title")
      .eq("org_id", ctx.org.id)
      .eq("status", "active"),
    ctx.supabase.rpc("has_org_permission", {
      target_org_id: ctx.org.id,
      perm_key: "task.assign",
    }),
  ]);

  const userIds = (memberships ?? []).map((m) => m.user_id);
  const { data: profiles } =
    userIds.length > 0
      ? await ctx.supabase.from("profiles").select("id, full_name, email").in("id", userIds)
      : { data: [] as Array<{ id: string; full_name: string; email: string }> };

  const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));
  const memberOptions = (memberships ?? []).map((m) => {
    const p = profileMap.get(m.user_id);
    return {
      id: m.id,
      label: p?.full_name || p?.email || m.title || "Member",
    };
  });
  const memberLabelMap = new Map(memberOptions.map((m) => [m.id, m.label]));

  const assigneesByTask = new Map<string, string[]>();
  for (const row of assignees ?? []) {
    const list = assigneesByTask.get(row.task_id) ?? [];
    const label = memberLabelMap.get(row.membership_id);
    if (label) list.push(label);
    assigneesByTask.set(row.task_id, list);
  }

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
      assigneeNames: assigneesByTask.get(task.id) ?? [],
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
        members={canAssign ? memberOptions : []}
      />
    </div>
  );
}
