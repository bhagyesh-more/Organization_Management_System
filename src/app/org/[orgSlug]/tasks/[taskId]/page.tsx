import Link from "next/link";
import { notFound } from "next/navigation";
import { loadOrgWorkspace } from "@/modules/organizations/context";
import { computeDeadlineHealth, type LifecycleCategory, type TaskPriority } from "@/modules/tasks/lifecycle";
import {
  DeadlineHealthBadge,
  PriorityBadge,
  TaskStatusBadge,
} from "@/components/oms/task-badges";
import {
  AddCommentForm,
  AddSubtaskForm,
  AssignMemberForm,
  LinkDependencyForm,
} from "@/components/oms/task-detail-client";
import { TaskAttachmentUploader } from "@/components/oms/task-attachments";
import {
  removeTaskDependencyAction,
  toggleSubtaskAction,
  unassignTaskMemberAction,
} from "@/modules/work/detail-actions";
import { CheckSquare, Download, Square, X } from "lucide-react";

export default async function TaskDetailPage({
  params,
}: {
  params: Promise<{ orgSlug: string; taskId: string }>;
}) {
  const { orgSlug, taskId } = await params;
  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) notFound();

  const [
    { data: task },
    { data: subtasks },
    { data: comments },
    { data: history },
    { data: attachments },
    { data: assignees },
    { data: memberships },
    { data: deps },
    { data: allTasks },
  ] = await Promise.all([
      ctx.supabase
        .from("tasks")
        .select("*")
        .eq("org_id", ctx.org.id)
        .eq("id", taskId)
        .maybeSingle(),
      ctx.supabase
        .from("task_subtasks")
        .select("*")
        .eq("org_id", ctx.org.id)
        .eq("task_id", taskId)
        .order("sort_order", { ascending: true }),
      ctx.supabase
        .from("task_comments")
        .select("id, body, created_at")
        .eq("org_id", ctx.org.id)
        .eq("task_id", taskId)
        .order("created_at", { ascending: true }),
      ctx.supabase
        .from("task_status_history")
        .select("id, to_status_id, reason, evidence_url, created_at")
        .eq("org_id", ctx.org.id)
        .eq("task_id", taskId)
        .order("created_at", { ascending: false }),
      ctx.supabase
        .from("task_attachments")
        .select("id, file_name, storage_path, size_bytes, created_at")
        .eq("org_id", ctx.org.id)
        .eq("task_id", taskId)
        .order("created_at", { ascending: false }),
      ctx.supabase
        .from("task_assignees")
        .select("membership_id")
        .eq("org_id", ctx.org.id)
        .eq("task_id", taskId),
      ctx.supabase
        .from("org_memberships")
        .select("id, user_id, title")
        .eq("org_id", ctx.org.id)
        .eq("status", "active"),
      ctx.supabase
        .from("task_dependencies")
        .select("depends_on_task_id")
        .eq("org_id", ctx.org.id)
        .eq("task_id", taskId),
      ctx.supabase
        .from("tasks")
        .select("id, title")
        .eq("org_id", ctx.org.id)
        .neq("id", taskId)
        .order("title", { ascending: true }),
    ]);

  if (!task) notFound();

  const memberUserIds = (memberships ?? []).map((m) => m.user_id);
  const { data: profiles } =
    memberUserIds.length > 0
      ? await ctx.supabase
          .from("profiles")
          .select("id, full_name, email")
          .in("id", memberUserIds)
      : { data: [] };

  const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));
  const memberOptions = (memberships ?? []).map((m) => {
    const p = profileMap.get(m.user_id);
    return {
      id: m.id,
      label: p?.full_name || p?.email || m.title || "Member",
    };
  });
  const memberLabelMap = new Map(memberOptions.map((m) => [m.id, m.label]));
  const assignedIds = new Set((assignees ?? []).map((a) => a.membership_id));
  const taskTitleMap = new Map((allTasks ?? []).map((t) => [t.id, t.title]));
  const linkedDepIds = new Set((deps ?? []).map((d) => d.depends_on_task_id));

  const signedAttachments = await Promise.all(
    (attachments ?? []).map(async (att) => {
      const { data } = await ctx.supabase.storage
        .from("oms-attachments")
        .createSignedUrl(att.storage_path, 300);
      return { ...att, downloadUrl: data?.signedUrl ?? null };
    })
  );

  const statusMap = new Map(ctx.statuses.map((s) => [s.id, s]));
  const status = statusMap.get(task.status_id);
  const lifecycle = (status?.lifecycle ?? "backlog") as LifecycleCategory;

  return (
    <div className="space-y-6">
      <Link
        href={`/org/${ctx.org.slug}/tasks`}
        className="text-xs font-medium text-blue-700 hover:underline"
      >
        ← Back to Tasks
      </Link>

      <article className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center gap-2">
          <TaskStatusBadge
            label={status?.label ?? "Status"}
            colorHex={status?.color_hex ?? "#64748b"}
          />
          <PriorityBadge priority={task.priority as TaskPriority} />
          <DeadlineHealthBadge
            health={computeDeadlineHealth({
              lifecycle,
              dueAt: task.due_at,
              completedAt: task.completed_at,
            })}
          />
          {task.due_at ? (
            <span className="text-xs text-slate-500">Due {task.due_at.slice(0, 10)}</span>
          ) : null}
        </div>
        <h1 className="mt-3 text-2xl font-bold text-slate-900">{task.title}</h1>
        {task.description ? (
          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">
            {task.description}
          </p>
        ) : null}
        {task.evidence_summary ? (
          <p className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
            <strong>Completion evidence:</strong> {task.evidence_summary}
          </p>
        ) : null}
      </article>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">
            Assigned {ctx.terminology.memberPlural}
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {(assignees ?? []).length === 0 ? (
              <span className="text-xs text-slate-500">Unassigned</span>
            ) : (
              (assignees ?? []).map((a) => (
                <form
                  key={a.membership_id}
                  action={unassignTaskMemberAction}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800"
                >
                  <input type="hidden" name="orgSlug" value={ctx.org.slug} />
                  <input type="hidden" name="taskId" value={task.id} />
                  <input type="hidden" name="membershipId" value={a.membership_id} />
                  {memberLabelMap.get(a.membership_id) ?? "Member"}
                  <button
                    type="submit"
                    aria-label="Remove assignee"
                    className="text-slate-400 hover:text-red-600"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </form>
              ))
            )}
          </div>
          <AssignMemberForm
            orgSlug={ctx.org.slug}
            taskId={task.id}
            members={memberOptions.filter((m) => !assignedIds.has(m.id))}
          />
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Task Dependencies</h2>
          <ul className="mt-3 space-y-2 text-xs">
            {(deps ?? []).length === 0 ? (
              <li className="text-slate-500">No blocking dependencies linked.</li>
            ) : (
              (deps ?? []).map((d) => (
                <li
                  key={d.depends_on_task_id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5"
                >
                  <Link
                    href={`/org/${ctx.org.slug}/tasks/${d.depends_on_task_id}`}
                    className="font-medium text-slate-800 hover:text-blue-700 hover:underline"
                  >
                    Depends on: {taskTitleMap.get(d.depends_on_task_id) ?? "Task"}
                  </Link>
                  <form action={removeTaskDependencyAction}>
                    <input type="hidden" name="orgSlug" value={ctx.org.slug} />
                    <input type="hidden" name="taskId" value={task.id} />
                    <input type="hidden" name="dependsOnTaskId" value={d.depends_on_task_id} />
                    <button
                      type="submit"
                      aria-label="Remove dependency"
                      className="text-slate-400 hover:text-red-600"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </form>
                </li>
              ))
            )}
          </ul>
          <LinkDependencyForm
            orgSlug={ctx.org.slug}
            taskId={task.id}
            candidates={(allTasks ?? []).filter((t) => !linkedDepIds.has(t.id))}
          />
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Subtasks</h2>
          <ul className="mt-3 space-y-2">
            {(subtasks ?? []).length === 0 ? (
              <li className="text-xs text-slate-500">No subtasks yet.</li>
            ) : (
              (subtasks ?? []).map((st) => (
                <li key={st.id}>
                  <form action={toggleSubtaskAction} className="flex items-center gap-2">
                    <input type="hidden" name="orgSlug" value={ctx.org.slug} />
                    <input type="hidden" name="taskId" value={task.id} />
                    <input type="hidden" name="subtaskId" value={st.id} />
                    <input type="hidden" name="nextDone" value={st.is_done ? "false" : "true"} />
                    <button
                      type="submit"
                      className="flex items-center gap-2 text-left text-sm text-slate-800 hover:text-blue-700"
                    >
                      {st.is_done ? (
                        <CheckSquare className="h-4 w-4 shrink-0 text-emerald-600" />
                      ) : (
                        <Square className="h-4 w-4 shrink-0 text-slate-400" />
                      )}
                      <span className={st.is_done ? "line-through text-slate-400" : ""}>
                        {st.title}
                      </span>
                    </button>
                  </form>
                </li>
              ))
            )}
          </ul>
          <AddSubtaskForm orgSlug={ctx.org.slug} taskId={task.id} />
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Status History</h2>
          <ul className="mt-3 divide-y divide-slate-100 text-xs">
            {(history ?? []).map((entry) => {
              const st = statusMap.get(entry.to_status_id);
              return (
                <li key={entry.id} className="py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">
                      {st?.label ?? "Status updated"}
                    </span>
                    <span className="text-slate-400">
                      {new Date(entry.created_at).toLocaleString()}
                    </span>
                  </div>
                  {entry.reason ? <p className="mt-0.5 text-slate-600">{entry.reason}</p> : null}
                  {entry.evidence_url ? (
                    <a
                      href={entry.evidence_url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-0.5 inline-block text-blue-700 hover:underline"
                    >
                      View evidence link
                    </a>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-slate-900">
          Attachments (private storage, 5-min signed links)
        </h2>
        <ul className="mt-3 divide-y divide-slate-100 text-xs">
          {signedAttachments.length === 0 ? (
            <li className="py-1 text-slate-500">No files attached yet.</li>
          ) : (
            signedAttachments.map((att) => (
              <li key={att.id} className="flex items-center justify-between gap-2 py-2">
                <span className="truncate font-medium text-slate-800">{att.file_name}</span>
                {att.downloadUrl ? (
                  <a
                    href={att.downloadUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 text-blue-700 hover:underline"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Download
                  </a>
                ) : null}
              </li>
            ))
          )}
        </ul>
        <TaskAttachmentUploader orgSlug={ctx.org.slug} taskId={task.id} />
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-slate-900">Comments &amp; Updates</h2>
        <ul className="mt-3 space-y-3">
          {(comments ?? []).length === 0 ? (
            <li className="text-xs text-slate-500">No comments yet.</li>
          ) : (
            (comments ?? []).map((c) => (
              <li key={c.id} className="rounded-lg bg-slate-50 p-3 text-sm text-slate-800">
                <p className="whitespace-pre-wrap">{c.body}</p>
                <p className="mt-1 text-[11px] text-slate-400">
                  {new Date(c.created_at).toLocaleString()}
                </p>
              </li>
            ))
          )}
        </ul>
        <AddCommentForm orgSlug={ctx.org.slug} taskId={task.id} />
      </section>
    </div>
  );
}
