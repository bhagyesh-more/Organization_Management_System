"use client";

import { useActionState } from "react";
import {
  convertActionItemToTaskAction,
  type MemoryActionState,
} from "@/modules/memory/actions";
import type { DraftActionItem } from "@/modules/memory/action-items";
import { CheckCircle2, Loader2, PlusCircle } from "lucide-react";

const EMPTY: MemoryActionState = {};

export function ActionItemApproveButton({
  orgSlug,
  sourceDocId,
  unitId,
  item,
}: {
  orgSlug: string;
  sourceDocId: string;
  unitId: string | null;
  item: DraftActionItem;
}) {
  const [state, action, pending] = useActionState(convertActionItemToTaskAction, EMPTY);

  if (state.success) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
        Task created
      </span>
    );
  }

  return (
    <form action={action} className="flex flex-col items-end gap-1">
      <input type="hidden" name="orgSlug" value={orgSlug} />
      <input type="hidden" name="sourceDocId" value={sourceDocId} />
      <input type="hidden" name="unitId" value={unitId ?? ""} />
      <input type="hidden" name="title" value={item.title} />
      <input type="hidden" name="dueDate" value={item.dueDate ?? ""} />
      <button
        type="submit"
        disabled={pending}
        className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-800 hover:bg-blue-100 disabled:opacity-60"
      >
        {pending ? (
          <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
        ) : (
          <PlusCircle className="h-3 w-3" aria-hidden="true" />
        )}
        Approve as task
      </button>
      {state.error ? <span className="text-[11px] text-red-700">{state.error}</span> : null}
    </form>
  );
}
