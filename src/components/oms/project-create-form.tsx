"use client";

import { useActionState } from "react";
import { createProjectAction, type WorkActionState } from "@/modules/work/actions";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";

const EMPTY: WorkActionState = {};

export function ProjectCreateForm({
  orgSlug,
  projectLabel,
  unitLabel,
  units,
}: {
  orgSlug: string;
  projectLabel: string;
  unitLabel: string;
  units: Array<{ id: string; name: string }>;
}) {
  const [state, action, pending] = useActionState(createProjectAction, EMPTY);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="text-sm font-semibold text-slate-900">
        New {projectLabel.toLowerCase()}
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
      <form action={action} className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <input type="hidden" name="orgSlug" value={orgSlug} />
        <input
          name="title"
          required
          minLength={2}
          placeholder={`${projectLabel} title`}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
        />
        <select
          name="unitId"
          defaultValue=""
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600"
        >
          <option value="">All / No {unitLabel.toLowerCase()}</option>
          {units.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>
        <input
          name="targetEndAt"
          type="date"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
        />
        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Create
        </button>
        <input
          name="summary"
          placeholder="Short summary (optional)"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600 sm:col-span-2 lg:col-span-4"
        />
      </form>
    </section>
  );
}
