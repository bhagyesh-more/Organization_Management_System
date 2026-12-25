"use client";

import { useActionState } from "react";
import {
  createRoleAction,
  deleteRoleAction,
  type ConfigActionState,
} from "@/modules/work/config-actions";
import { Loader2, Trash2 } from "lucide-react";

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

export function DeleteRoleButton({
  orgSlug,
  roleId,
  roleName,
  disabled,
  disabledReason,
}: {
  orgSlug: string;
  roleId: string;
  roleName: string;
  disabled?: boolean;
  disabledReason?: string;
}) {
  const [state, action, pending] = useActionState(deleteRoleAction, EMPTY);

  return (
    <form action={action} className="inline-flex items-center gap-1.5">
      <input type="hidden" name="orgSlug" value={orgSlug} />
      <input type="hidden" name="roleId" value={roleId} />
      <button
        type="submit"
        disabled={pending || disabled}
        title={disabled ? disabledReason : `Delete role ${roleName}`}
        aria-label={`Delete role ${roleName}`}
        className="inline-flex items-center justify-center rounded-md border border-slate-200 p-1 text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
      </button>
      {state.error ? <span className="text-[11px] text-red-700">{state.error}</span> : null}
    </form>
  );
}
