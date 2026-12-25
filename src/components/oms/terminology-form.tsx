"use client";

import { useActionState } from "react";
import { updateTerminologyAction, type MemberActionState } from "@/modules/members/actions";
import type { OrgTerminology } from "@/modules/templates/packs";
import { CheckCircle2, Loader2 } from "lucide-react";

const EMPTY: MemberActionState = {};

export function TerminologySettingsForm({
  orgSlug,
  terminology,
}: {
  orgSlug: string;
  terminology: OrgTerminology;
}) {
  const [state, action, pending] = useActionState(updateTerminologyAction, EMPTY);

  const fields: Array<{ name: keyof OrgTerminology; label: string }> = [
    { name: "unitSingular", label: "Unit (singular)" },
    { name: "unitPlural", label: "Unit (plural)" },
    { name: "memberSingular", label: "Member (singular)" },
    { name: "memberPlural", label: "Member (plural)" },
    { name: "leadTitle", label: "Lead title" },
    { name: "projectSingular", label: "Work container" },
    { name: "contributionLabel", label: "Contribution label" },
  ];

  return (
    <form action={action} className="mt-3 space-y-3">
      <input type="hidden" name="orgSlug" value={orgSlug} />
      <div className="grid gap-3 sm:grid-cols-2">
        {fields.map((f) => (
          <div key={f.name}>
            <label className="block text-[11px] font-medium text-slate-500">{f.label}</label>
            <input
              name={f.name}
              required
              defaultValue={terminology[f.name]}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm outline-none focus:border-blue-600"
            />
          </div>
        ))}
      </div>
      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
        >
          {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
          Save terminology
        </button>
        {state.error ? <span className="text-xs text-red-700">{state.error}</span> : null}
        {state.success ? (
          <span className="inline-flex items-center gap-1 text-xs text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {state.success}
          </span>
        ) : null}
      </div>
    </form>
  );
}
