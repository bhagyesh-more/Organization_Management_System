"use client";

import { useActionState } from "react";
import { createUnitAction, type WorkActionState } from "@/modules/work/actions";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";

const EMPTY: WorkActionState = {};

export function UnitCreateForm({
  orgSlug,
  unitLabel,
}: {
  orgSlug: string;
  unitLabel: string;
}) {
  const [state, action, pending] = useActionState(createUnitAction, EMPTY);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="text-sm font-semibold text-slate-900">
        Add {unitLabel.toLowerCase()}
      </h2>
      {state.error ? (
        <p className="mt-2 flex items-center gap-1.5 text-sm text-red-700" role="alert">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
          {state.error}
        </p>
      ) : null}
      {state.success ? (
        <p className="mt-2 flex items-center gap-1.5 text-sm text-emerald-700" role="status">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          {state.success}
        </p>
      ) : null}
      <form action={action} className="mt-3 grid gap-3 sm:grid-cols-4">
        <input type="hidden" name="orgSlug" value={orgSlug} />
        <input
          name="name"
          required
          minLength={2}
          placeholder={`e.g. Technical ${unitLabel}`}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
        />
        <input
          name="unitType"
          defaultValue={unitLabel.toLowerCase()}
          placeholder="Type"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
        />
        <input
          name="description"
          placeholder="Purpose (optional)"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
        />
        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Add
        </button>
      </form>
    </section>
  );
}
