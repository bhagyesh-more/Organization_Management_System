import { notFound } from "next/navigation";
import { loadOrgWorkspace } from "@/modules/organizations/context";
import { computeDeadlineHealth, type LifecycleCategory, type TaskPriority } from "@/modules/tasks/lifecycle";
import {
  DeadlineHealthBadge,
  PriorityBadge,
  TaskStatusBadge,
} from "@/components/oms/task-badges";
import { AvailabilityForm } from "@/components/oms/member-controls";

export default async function MyWorkPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) notFound();

  const [{ data: assignments }, { data: myContribs }] = await Promise.all([
    ctx.supabase
      .from("task_assignees")
      .select("task_id")
      .eq("org_id", ctx.org.id)
      .eq("membership_id", ctx.membership.id),
    ctx.supabase
      .from("contributions")
      .select("id, title, verification_status, occurred_on")
      .eq("org_id", ctx.org.id)
      .eq("membership_id", ctx.membership.id)
      .order("created_at", { ascending: false })
      .limit(10),
  ]);

  const taskIds = (assignments ?? []).map((a) => a.task_id);
  const { data: tasks } =
    taskIds.length > 0
      ? await ctx.supabase
          .from("tasks")
          .select("id, title, status_id, priority, due_at, completed_at")
          .eq("org_id", ctx.org.id)
          .in("id", taskIds)
      : { data: [] };

  const statusMap = new Map(ctx.statuses.map((s) => [s.id, s]));

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
          Personal Focus
        </p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">My Work</h1>
        <p className="mt-1 text-sm text-slate-600">
          Your assigned tasks and recent {ctx.terminology.contributionLabel.toLowerCase()} entries.
        </p>
      </header>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-slate-900">My availability (non-punitive)</h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Let your {ctx.terminology.leadTitle.toLowerCase()} know your current bandwidth so work is shared fairly.
        </p>
        <div className="mt-3">
          <AvailabilityForm
            orgSlug={ctx.org.slug}
            currentAvailability={ctx.membership.availability}
            currentNote={ctx.membership.availability_note}
          />
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-slate-900">Assigned to me</h2>
        {(tasks ?? []).length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No tasks are directly assigned to you yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100">
            {(tasks ?? []).map((t) => {
              const status = statusMap.get(t.status_id);
              const lifecycle = (status?.lifecycle ?? "backlog") as LifecycleCategory;
              return (
                <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <span className="text-sm font-medium text-slate-900">{t.title}</span>
                  <div className="flex flex-wrap gap-1.5">
                    <TaskStatusBadge
                      label={status?.label ?? "Status"}
                      colorHex={status?.color_hex ?? "#64748b"}
                    />
                    <PriorityBadge priority={t.priority as TaskPriority} />
                    <DeadlineHealthBadge
                      health={computeDeadlineHealth({
                        lifecycle,
                        dueAt: t.due_at,
                        completedAt: t.completed_at,
                      })}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-slate-900">My recent contributions</h2>
        {(myContribs ?? []).length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No entries submitted yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {(myContribs ?? []).map((c) => (
              <li key={c.id} className="flex items-center justify-between py-2.5">
                <div>
                  <p className="font-medium text-slate-900">{c.title}</p>
                  <p className="text-xs text-slate-500">{c.occurred_on}</p>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium capitalize text-slate-700">
                  {c.verification_status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
