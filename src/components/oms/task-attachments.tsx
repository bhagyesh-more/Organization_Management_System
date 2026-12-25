"use client";

import { useActionState } from "react";
import {
  uploadTaskAttachmentAction,
  type AttachmentActionState,
} from "@/modules/work/attachment-actions";
import { Loader2, Paperclip } from "lucide-react";

const EMPTY: AttachmentActionState = {};

export function TaskAttachmentUploader({
  orgSlug,
  taskId,
}: {
  orgSlug: string;
  taskId: string;
}) {
  const [state, action, pending] = useActionState(uploadTaskAttachmentAction, EMPTY);

  return (
    <form action={action} className="mt-3 flex flex-wrap items-center gap-2">
      <input type="hidden" name="orgSlug" value={orgSlug} />
      <input type="hidden" name="taskId" value={taskId} />
      <input
        name="file"
        type="file"
        required
        className="text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-slate-800 hover:file:bg-slate-200"
      />
      <button
        type="submit"
        disabled={pending}
        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
      >
        {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Paperclip className="h-3.5 w-3.5" />}
        Upload
      </button>
      {state.error ? <span className="w-full text-xs text-red-700">{state.error}</span> : null}
      {state.success ? <span className="w-full text-xs text-emerald-700">{state.success}</span> : null}
    </form>
  );
}
