"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import {
  createTaskAction,
  transitionTaskStatusAction,
  type WorkActionState,
} from "@/modules/work/actions";
import {
  DeadlineHealthBadge,
  PriorityBadge,
  TaskStatusBadge,
} from "@/components/oms/task-badges";
import type { DeadlineHealth, TaskPriority } from "@/modules/tasks/lifecycle";
import { AlertCircle, CalendarDays, CheckCircle2, Columns3, List, Loader2 } from "lucide-react";

export interface TaskListItem {
  id: string;
  title: string;
  description: string | null;
  statusId: string;
  statusLabel: string;
  statusColor: string;
  priority: TaskPriority;
  deadlineHealth: DeadlineHealth;
  dueAt: string | null;
  unitName: string | null;
  projectTitle: string | null;
  assigneeNames?: string[];
}

interface StatusOption {
  id: string;
  label: string;
  colorHex: string;
  requiresReason: boolean;
  requiresEvidence: boolean;
}

const EMPTY_STATE: WorkActionState = {};

export function TaskBoardClient({
  orgSlug,
  unitLabel,
  projectLabel,
  tasks,
  statuses,
  units,
  projects,
  members = [],
}: {
  orgSlug: string;
  unitLabel: string;
  projectLabel: string;
  tasks: TaskListItem[];
  statuses: StatusOption[];
  units: Array<{ id: string; name: string }>;
  projects: Array<{ id: string; title: string }>;
  members?: Array<{ id: string; label: string }>;
}) {
  const [createState, createAction, creating] = useActionState(createTaskAction, EMPTY_STATE);
  const [transState, transAction, transitioning] = useActionState(
    transitionTaskStatusAction,
    EMPTY_STATE
  );
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [targetStatusId, setTargetStatusId] = useState<string>(statuses[0]?.id ?? "");
  const [viewMode, setViewMode] = useState<"list" | "kanban" | "calendar">("list");

  const selectedStatus = statuses.find((s) => s.id === targetStatusId);
  const defaultStatusId = statuses[0]?.id ?? "";

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-slate-900">Create a task</h2>
        {createState.error ? (
          <p className="mt-2 flex items-center gap-1.5 text-sm text-red-700" role="alert">
            <AlertCircle className="h-4 w-4" aria-hidden="true" />
            {createState.error}
          </p>
        ) : null}
        {createState.success ? (
          <p className="mt-2 flex items-center gap-1.5 text-sm text-emerald-700" role="status">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            {createState.success}
          </p>
        ) : null}

        <form action={createAction} className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <input type="hidden" name="orgSlug" value={orgSlug} />
          <input
            name="title"
            required
            minLength={2}
            placeholder="Task title"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 lg:col-span-2"
          />
          <select
            name="statusId"
            defaultValue={defaultStatusId}
            aria-label="Initial status"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-600"
          >
            {statuses.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
          <select
            name="priority"
            defaultValue="medium"
            aria-label="Priority"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-600"
          >
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <input
            name="dueAt"
            type="date"
            aria-label="Due date"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-600"
          />
          <select
            name="unitId"
            defaultValue=""
            aria-label={unitLabel}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-600"
          >
            <option value="">No {unitLabel.toLowerCase()}</option>
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
          <select
            name="projectId"
            defaultValue=""
            aria-label={projectLabel}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-600"
          >
            <option value="">No {projectLabel.toLowerCase()}</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
          {members.length > 0 ? (
            <select
              name="assigneeMembershipId"
              defaultValue=""
              aria-label="Assign to member"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-600"
            >
              <option value="">Unassigned</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  Assign: {m.label}
                </option>
              ))}
            </select>
          ) : null}
          <button
            type="submit"
            disabled={creating || statuses.length === 0}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60 ${members.length > 0 ? "lg:col-span-2" : "lg:col-span-3"}`}
          >
            {creating ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            Add task
          </button>
        </form>
      </section>

      {transState.error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">
          {transState.error}
        </div>
      ) : null}
      {transState.success ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800" role="status">
          {transState.success}
        </div>
      ) : null}

      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          {tasks.length} task{tasks.length === 1 ? "" : "s"}
        </p>
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
          <button
            type="button"
            onClick={() => setViewMode("list")}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
              viewMode === "list" ? "bg-slate-900 text-white" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <List className="h-3.5 w-3.5" aria-hidden="true" />
            List
          </button>
          <button
            type="button"
            onClick={() => setViewMode("kanban")}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
              viewMode === "kanban" ? "bg-slate-900 text-white" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Columns3 className="h-3.5 w-3.5" aria-hidden="true" />
            Kanban
          </button>
          <button
            type="button"
            onClick={() => setViewMode("calendar")}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
              viewMode === "calendar" ? "bg-slate-900 text-white" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
            Calendar
          </button>
        </div>
      </div>

      {viewMode === "calendar" ? (
        <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5" aria-label="Task deadline schedule">
          <h2 className="text-sm font-semibold text-slate-900">Upcoming &amp; Overdue by Date</h2>
          {(() => {
            const grouped = new Map<string, TaskListItem[]>();
            for (const task of tasks) {
              const key = task.dueAt ? task.dueAt.slice(0, 10) : "No deadline";
              const list = grouped.get(key) ?? [];
              list.push(task);
              grouped.set(key, list);
            }
            const sortedKeys = Array.from(grouped.keys()).sort((a, b) => {
              if (a === "No deadline") return 1;
              if (b === "No deadline") return -1;
              return a.localeCompare(b);
            });
            if (sortedKeys.length === 0) {
              return <p className="text-sm text-slate-500">No scheduled tasks yet.</p>;
            }
            return sortedKeys.map((dateKey) => (
              <div key={dateKey} className="border-t border-slate-100 pt-3">
                <p className="font-mono text-xs font-semibold text-slate-600">{dateKey}</p>
                <div className="mt-2 space-y-2">
                  {(grouped.get(dateKey) ?? []).map((task) => (
                    <Link
                      key={task.id}
                      href={`/org/${orgSlug}/tasks/${task.id}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 hover:border-blue-400"
                    >
                      <span className="text-sm font-medium text-slate-900">{task.title}</span>
                      <div className="flex flex-wrap gap-1">
                        <TaskStatusBadge label={task.statusLabel} colorHex={task.statusColor} />
                        <PriorityBadge priority={task.priority} />
                        <DeadlineHealthBadge health={task.deadlineHealth} />
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            ));
          })()}
        </section>
      ) : viewMode === "kanban" ? (
        <section
          className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 sm:gap-4"
          aria-label="Kanban board"
        >
          {statuses.map((column) => {
            const columnTasks = tasks.filter((t) => t.statusId === column.id);
            return (
              <div
                key={column.id}
                className="w-[82vw] max-w-72 shrink-0 snap-start rounded-xl border border-slate-200 bg-slate-100/70 p-3 sm:w-72"
              >
                <div className="mb-3 flex items-center justify-between">
                  <TaskStatusBadge label={column.label} colorHex={column.colorHex} />
                  <span className="text-xs font-medium text-slate-500">{columnTasks.length}</span>
                </div>
                <div className="space-y-2.5">
                  {columnTasks.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-slate-300 p-3 text-center text-xs text-slate-400">
                      Empty
                    </p>
                  ) : (
                    columnTasks.map((task) => (
                      <Link
                        key={task.id}
                        href={`/org/${orgSlug}/tasks/${task.id}`}
                        className="block rounded-lg border border-slate-200 bg-white p-3 shadow-xs transition hover:border-blue-400"
                      >
                        <p className="text-sm font-medium text-slate-900">{task.title}</p>
                        {task.projectTitle || task.unitName ? (
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {[task.projectTitle, task.unitName].filter(Boolean).join(" · ")}
                          </p>
                        ) : null}
                        <div className="mt-2 flex flex-wrap gap-1">
                          <PriorityBadge priority={task.priority} />
                          <DeadlineHealthBadge health={task.deadlineHealth} />
                        </div>
                        {task.assigneeNames && task.assigneeNames.length > 0 ? (
                          <p className="mt-2 truncate text-[11px] text-slate-500">
                            Assigned: {task.assigneeNames.join(", ")}
                          </p>
                        ) : null}
                      </Link>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </section>
      ) : (
      <section className="space-y-3" aria-label="Task list">
        {tasks.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            No tasks yet. Create your first task above.
          </div>
        ) : (
          tasks.map((task) => {
            const expanded = activeTaskId === task.id;
            return (
              <div
                key={task.id}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Link
                      href={`/org/${orgSlug}/tasks/${task.id}`}
                      className="text-sm font-semibold text-slate-900 hover:text-blue-700 hover:underline"
                    >
                      {task.title}
                    </Link>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {[
                        task.projectTitle,
                        task.unitName,
                        task.dueAt ? `Due ${task.dueAt.slice(0, 10)}` : null,
                        task.assigneeNames && task.assigneeNames.length > 0
                          ? `Assigned: ${task.assigneeNames.join(", ")}`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(" · ") || "General operation"}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <TaskStatusBadge label={task.statusLabel} colorHex={task.statusColor} />
                    <PriorityBadge priority={task.priority} />
                    <DeadlineHealthBadge health={task.deadlineHealth} />
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTaskId(expanded ? null : task.id);
                        setTargetStatusId(task.statusId);
                      }}
                      className="ml-2 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      {expanded ? "Close" : "Update status"}
                    </button>
                  </div>
                </div>

                {expanded ? (
                  <form
                    action={transAction}
                    className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2"
                  >
                    <input type="hidden" name="orgSlug" value={orgSlug} />
                    <input type="hidden" name="taskId" value={task.id} />
                    <div>
                      <label className="block text-xs font-medium text-slate-600">
                        New status
                      </label>
                      <select
                        name="toStatusId"
                        value={targetStatusId}
                        onChange={(e) => setTargetStatusId(e.target.value)}
                        className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                      >
                        {statuses.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600">
                        Reason {selectedStatus?.requiresReason ? "(required)" : "(optional)"}
                      </label>
                      <input
                        name="reason"
                        placeholder="Why is status changing?"
                        className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600">
                        Evidence link {selectedStatus?.requiresEvidence ? "(required if no summary)" : "(optional)"}
                      </label>
                      <input
                        name="evidenceUrl"
                        type="url"
                        placeholder="https://..."
                        className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600">
                        Evidence summary
                      </label>
                      <input
                        name="evidenceSummary"
                        placeholder="Short proof note"
                        className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <button
                        type="submit"
                        disabled={transitioning}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
                      >
                        {transitioning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                        Save transition
                      </button>
                    </div>
                  </form>
                ) : null}
              </div>
            );
          })
        )}
      </section>
      )}
    </div>
  );
}
