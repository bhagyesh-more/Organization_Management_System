"use client";

import { useActionState } from "react";
import {
  reviewContributionAction,
  submitContributionAction,
  type ContributionActionState,
} from "@/modules/contributions/actions";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";

const EMPTY: ContributionActionState = {};

export function ContributionSubmitForm({
  orgSlug,
  unitLabel,
  categories,
  units,
}: {
  orgSlug: string;
  unitLabel: string;
  categories: Array<{ id: string; name: string }>;
  units: Array<{ id: string; name: string }>;
}) {
  const [state, action, pending] = useActionState(submitContributionAction, EMPTY);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="text-sm font-semibold text-slate-900">Log a contribution</h2>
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
          placeholder="Contribution title"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600 lg:col-span-2"
        />
        <select
          name="categoryId"
          required
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <input
          name="occurredOn"
          type="date"
          required
          defaultValue={today}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <select
          name="unitId"
          defaultValue=""
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">No {unitLabel.toLowerCase()}</option>
          {units.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>
        <input
          name="hoursContributed"
          type="number"
          step="0.5"
          min="0"
          max="1000"
          placeholder="Hours (optional)"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <input
          name="evidenceUrl"
          type="url"
          placeholder="Evidence URL (optional)"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm lg:col-span-2"
        />
        <input
          name="summary"
          placeholder="Short description of impact/deliverable"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2 lg:col-span-3"
        />
        <button
          type="submit"
          disabled={pending || categories.length === 0}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Submit claim
        </button>
      </form>
    </section>
  );
}

export function ContributionReviewForm({
  orgSlug,
  contributionId,
}: {
  orgSlug: string;
  contributionId: string;
}) {
  const [state, action, pending] = useActionState(reviewContributionAction, EMPTY);

  return (
    <form action={action} className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
      <input type="hidden" name="orgSlug" value={orgSlug} />
      <input type="hidden" name="contributionId" value={contributionId} />
      <input
        name="reviewerNote"
        placeholder="Optional reviewer note"
        className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
      />
      <label className="inline-flex items-center gap-1 text-xs text-slate-600">
        <input type="checkbox" name="generatePublicProof" defaultChecked />
        Public proof link
      </label>
      <button
        type="submit"
        name="decision"
        value="verified"
        disabled={pending}
        className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
      >
        Verify
      </button>
      <button
        type="submit"
        name="decision"
        value="rejected"
        disabled={pending}
        className="rounded-lg border border-red-200 bg-red-50 px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-60"
      >
        Reject
      </button>
      {state.error ? <p className="w-full text-xs text-red-700">{state.error}</p> : null}
      {state.success ? <p className="w-full text-xs text-emerald-700">{state.success}</p> : null}
    </form>
  );
}
