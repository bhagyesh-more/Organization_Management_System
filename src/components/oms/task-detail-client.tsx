"use client";

import { useActionState } from "react";
import {
  addDocumentTagAction,
  addSubtaskAction,
  addTaskCommentAction,
  addTaskDependencyAction,
  assignTaskMemberAction,
  type DetailActionState,
} from "@/modules/work/detail-actions";
import { Loader2 } from "lucide-react";

const EMPTY: DetailActionState = {};

export function AddSubtaskForm({ orgSlug, taskId }: { orgSlug: string; taskId: string }) {
  const [state, action, pending] = useActionState(addSubtaskAction, EMPTY);

  return (
    <form action={action} className="mt-3 flex gap-2">
      <input type="hidden" name="orgSlug" value={orgSlug} />
      <input type="hidden" name="taskId" value={taskId} />
      <input
        name="title"
        required
        placeholder="Add a subtask..."
        className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm outline-none focus:border-blue-600"
      />
      <button
        type="submit"
        disabled={pending}
        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
      >
        {pending ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
        Add
      </button>
      {state.error ? <span className="text-xs text-red-700">{state.error}</span> : null}
    </form>
  );
}

export function AddCommentForm({ orgSlug, taskId }: { orgSlug: string; taskId: string }) {
  const [state, action, pending] = useActionState(addTaskCommentAction, EMPTY);

  return (
    <form action={action} className="mt-3 space-y-2">
      <input type="hidden" name="orgSlug" value={orgSlug} />
      <input type="hidden" name="taskId" value={taskId} />
      <textarea
        name="body"
        required
        rows={2}
        placeholder="Write an update, blocker, or review note..."
        className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
      />
      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {pending ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
          Post comment
        </button>
        {state.error ? <span className="text-xs text-red-700">{state.error}</span> : null}
        {state.success ? <span className="text-xs text-emerald-700">{state.success}</span> : null}
      </div>
    </form>
  );
}

export function AssignMemberForm({
  orgSlug,
  taskId,
  members,
}: {
  orgSlug: string;
  taskId: string;
  members: Array<{ id: string; label: string }>;
}) {
  const [state, action, pending] = useActionState(assignTaskMemberAction, EMPTY);

  return (
    <form action={action} className="mt-3 flex flex-wrap gap-2">
      <input type="hidden" name="orgSlug" value={orgSlug} />
      <input type="hidden" name="taskId" value={taskId} />
      <select
        name="membershipId"
        required
        defaultValue=""
        className="w-full flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs sm:min-w-48"
      >
        <option value="" disabled>
          Select member to assign...
        </option>
        {members.map((m) => (
          <option key={m.id} value={m.id}>
            {m.label}
          </option>
        ))}
      </select>
      <button
        type="submit"
        disabled={pending || members.length === 0}
        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
      >
        {pending ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
        Assign
      </button>
      {state.error ? <span className="w-full text-xs text-red-700">{state.error}</span> : null}
      {state.success ? <span className="w-full text-xs text-emerald-700">{state.success}</span> : null}
    </form>
  );
}

export function LinkDependencyForm({
  orgSlug,
  taskId,
  candidates,
}: {
  orgSlug: string;
  taskId: string;
  candidates: Array<{ id: string; title: string }>;
}) {
  const [state, action, pending] = useActionState(addTaskDependencyAction, EMPTY);

  return (
    <form action={action} className="mt-3 flex flex-wrap gap-2">
      <input type="hidden" name="orgSlug" value={orgSlug} />
      <input type="hidden" name="taskId" value={taskId} />
      <select
        name="dependsOnTaskId"
        required
        defaultValue=""
        className="w-full flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs sm:min-w-48"
      >
        <option value="" disabled>
          Blocked by task...
        </option>
        {candidates.map((t) => (
          <option key={t.id} value={t.id}>
            {t.title}
          </option>
        ))}
      </select>
      <button
        type="submit"
        disabled={pending || candidates.length === 0}
        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
      >
        {pending ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
        Link
      </button>
      {state.error ? <span className="w-full text-xs text-red-700">{state.error}</span> : null}
      {state.success ? <span className="w-full text-xs text-emerald-700">{state.success}</span> : null}
    </form>
  );
}

export function AddDocumentTagForm({ orgSlug, docId }: { orgSlug: string; docId: string }) {
  const [state, action, pending] = useActionState(addDocumentTagAction, EMPTY);

  return (
    <form action={action} className="mt-3 flex flex-wrap items-center gap-2">
      <input type="hidden" name="orgSlug" value={orgSlug} />
      <input type="hidden" name="docId" value={docId} />
      <input
        name="tagName"
        required
        maxLength={40}
        placeholder="Add tag (e.g. handover, budget)"
        className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs outline-none focus:border-blue-600"
      />
      <button
        type="submit"
        disabled={pending}
        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
      >
        {pending ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
        Add tag
      </button>
      {state.error ? <span className="text-xs text-red-700">{state.error}</span> : null}
    </form>
  );
}
