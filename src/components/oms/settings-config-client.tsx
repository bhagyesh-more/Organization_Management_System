"use client";

import { useActionState } from "react";
import {
  addContributionCategoryAction,
  addWorkflowStatusAction,
  type ConfigActionState,
} from "@/modules/work/config-actions";
import { Loader2 } from "lucide-react";

const EMPTY: ConfigActionState = {};

export function AddWorkflowStatusForm({ orgSlug }: { orgSlug: string }) {
  const [state, action, pending] = useActionState(addWorkflowStatusAction, EMPTY);

  return (
    <form action={action} className="mt-4 flex flex-wrap items-end gap-2 border-t border-slate-100 pt-4">
      <input type="hidden" name="orgSlug" value={orgSlug} />
      <div>
        <label className="block text-[11px] text-slate-500">Status label</label>
        <input
          name="label"
          required
          placeholder="e.g. Field Work"
          className="mt-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
        />
      </div>
      <div>
        <label className="block text-[11px] text-slate-500">Internal lifecycle</label>
        <select
          name="lifecycle"
          defaultValue="in_progress"
          className="mt-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
        >
          <option value="backlog">backlog</option>
          <option value="assigned">assigned</option>
          <option value="accepted">accepted</option>
          <option value="in_progress">in_progress</option>
          <option value="blocked">blocked</option>
          <option value="under_review">under_review</option>
          <option value="revision_required">revision_required</option>
          <option value="completed">completed</option>
          <option value="cancelled">cancelled</option>
        </select>
      </div>
      <div>
        <label className="block text-[11px] text-slate-500">Color</label>
        <input
          name="colorHex"
          type="color"
          defaultValue="#2563eb"
          className="mt-1 h-7 w-9 cursor-pointer rounded border border-slate-300 p-0.5"
        />
      </div>
      <label className="inline-flex items-center gap-1 pb-1.5 text-xs text-slate-600">
        <input type="checkbox" name="requiresReason" />
        Reason
      </label>
      <label className="inline-flex items-center gap-1 pb-1.5 text-xs text-slate-600">
        <input type="checkbox" name="requiresEvidence" />
        Evidence
      </label>
      <button
        type="submit"
        disabled={pending}
        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
      >
        {pending ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
        Add status
      </button>
      {state.error ? <span className="w-full text-xs text-red-700">{state.error}</span> : null}
      {state.success ? <span className="w-full text-xs text-emerald-700">{state.success}</span> : null}
    </form>
  );
}

export function AddContributionCategoryForm({ orgSlug }: { orgSlug: string }) {
  const [state, action, pending] = useActionState(addContributionCategoryAction, EMPTY);

  return (
    <form action={action} className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
      <input type="hidden" name="orgSlug" value={orgSlug} />
      <input
        name="name"
        required
        minLength={2}
        placeholder="New category (e.g. Publication)"
        className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
      />
      <label className="inline-flex items-center gap-1 text-xs text-slate-600">
        <input type="checkbox" name="requiresEvidence" defaultChecked />
        Require evidence
      </label>
      <button
        type="submit"
        disabled={pending}
        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
      >
        {pending ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
        Add
      </button>
      {state.error ? <span className="w-full text-xs text-red-700">{state.error}</span> : null}
      {state.success ? <span className="w-full text-xs text-emerald-700">{state.success}</span> : null}
    </form>
  );
}
