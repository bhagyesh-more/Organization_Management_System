"use client";

import { useActionState } from "react";
import {
  createAnnouncementAction,
  runSopChecklistAction,
  type CommsActionState,
} from "@/modules/comms/actions";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";

const EMPTY: CommsActionState = {};

export function AnnouncementForm({
  orgSlug,
  unitLabel,
  units,
}: {
  orgSlug: string;
  unitLabel: string;
  units: Array<{ id: string; name: string }>;
}) {
  const [state, action, pending] = useActionState(createAnnouncementAction, EMPTY);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="text-sm font-semibold text-slate-900">Post announcement</h2>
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
      <form action={action} className="mt-3 space-y-3">
        <input type="hidden" name="orgSlug" value={orgSlug} />
        <div className="grid gap-3 sm:grid-cols-3">
          <input
            name="title"
            required
            minLength={2}
            placeholder="Announcement headline"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
          />
          <select
            name="unitId"
            defaultValue=""
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All {unitLabel.toLowerCase()}s</option>
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </div>
        <textarea
          name="body"
          required
          rows={3}
          placeholder="Share updates, deadlines, or policy notes..."
          className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600">
            <input type="checkbox" name="isPinned" />
            Pin to top
          </label>
          <button
            type="submit"
            disabled={pending}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Publish update
          </button>
        </div>
      </form>
    </section>
  );
}

export function SopRunnerForm({
  orgSlug,
  unitLabel,
  units,
}: {
  orgSlug: string;
  unitLabel: string;
  units: Array<{ id: string; name: string }>;
}) {
  const [state, action, pending] = useActionState(runSopChecklistAction, EMPTY);
  const defaultDate = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="text-sm font-semibold text-slate-900">SOP Runbook Task Spawner</h2>
      <p className="mt-0.5 text-xs text-slate-500">
        Generate tasks with relative deadlines from a target date (e.g. <code>T-7: Book venue</code>, <code>T+2: Send report</code>).
      </p>
      {state.error ? <p className="mt-2 text-xs text-red-700">{state.error}</p> : null}
      {state.success ? <p className="mt-2 text-xs text-emerald-700">{state.success}</p> : null}
      <form action={action} className="mt-3 grid gap-3 sm:grid-cols-3">
        <input type="hidden" name="orgSlug" value={orgSlug} />
        <input
          name="templateName"
          required
          placeholder="Runbook prefix (e.g. Workshop Prep)"
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
        />
        <input
          name="targetDate"
          type="date"
          required
          defaultValue={defaultDate}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
        />
        <select
          name="unitId"
          defaultValue=""
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
        >
          <option value="">No {unitLabel.toLowerCase()}</option>
          {units.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>
        <textarea
          name="itemsText"
          rows={4}
          defaultValue={"T-14: Finalize speaker & agenda\nT-7: Open registrations & poster\nT-1: Confirm venue AV setup\nT+2: Publish summary & certificates"}
          className="rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs sm:col-span-3"
        />
        <div>
          <button
            type="submit"
            disabled={pending}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            Spawn tasks
          </button>
        </div>
      </form>
    </section>
  );
}
