"use client";

import { useActionState } from "react";
import { createUnitAction, type WorkActionState } from "@/modules/work/actions";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";

const EMPTY: WorkActionState = {};

export function UnitCreateForm({
  orgSlug,
  unitLabel,
  unitTypes,
  parentUnits,
}: {
  orgSlug: string;
  unitLabel: string;
  unitTypes: string[];
  parentUnits: Array<{ id: string; name: string }>;
}) {
  const [state, action, pending] = useActionState(createUnitAction, EMPTY);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="text-sm font-semibold text-slate-900">
        Add {unitLabel.toLowerCase()} / chapter / team
      </h2>
      <p className="mt-0.5 text-xs text-slate-500">
        Optionally nest a chapter or sub-team under an existing parent group (e.g., Executive →
        CS Chapter → Web Team).
      </p>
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
      <form action={action} className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <input type="hidden" name="orgSlug" value={orgSlug} />
        <input
          name="name"
          required
          minLength={2}
          placeholder={`e.g. CS Chapter or Media ${unitLabel}`}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
        />
        <input
          name="unitType"
          list="unit-type-options"
          defaultValue={unitTypes[0] ?? unitLabel.toLowerCase()}
          placeholder="Type (e.g. chapter)"
          aria-label="Group type"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
        />
        <datalist id="unit-type-options">
          {unitTypes.map((type) => (
            <option key={type} value={type} />
          ))}
        </datalist>
        <select
          name="parentUnitId"
          defaultValue=""
          aria-label="Parent group"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">Top-level (no parent)</option>
          {parentUnits.map((u) => (
            <option key={u.id} value={u.id}>
              Under {u.name}
            </option>
          ))}
        </select>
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
