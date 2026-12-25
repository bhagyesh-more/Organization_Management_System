"use client";

import { useActionState } from "react";
import { createRoleAction, type ConfigActionState } from "@/modules/work/config-actions";
import { Loader2 } from "lucide-react";

const EMPTY: ConfigActionState = {};

export function CreateRoleForm({ orgSlug }: { orgSlug: string }) {
  const [state, action, pending] = useActionState(createRoleAction, EMPTY);

  return (
    <form action={action} className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
      <input type="hidden" name="orgSlug" value={orgSlug} />
      <input
        name="name"
        required
        minLength={2}
        placeholder="New role (e.g. Secretary, Reviewer)"
        className="min-w-48 flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
      />
      <button
        type="submit"
        disabled={pending}
        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
      >
        {pending ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
        Add role
      </button>
      {state.error ? <span className="w-full text-xs text-red-700">{state.error}</span> : null}
      {state.success ? <span className="w-full text-xs text-emerald-700">{state.success}</span> : null}
    </form>
  );
}
