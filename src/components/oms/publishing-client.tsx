"use client";

import { useActionState } from "react";
import {
  createApiTokenAction,
  createPublishItemAction,
  type PublishActionState,
} from "@/modules/publishing/actions";
import { AlertCircle, CheckCircle2, KeyRound, Loader2 } from "lucide-react";

const EMPTY: PublishActionState = {};

export function PublishItemForm({ orgSlug }: { orgSlug: string }) {
  const [state, action, pending] = useActionState(createPublishItemAction, EMPTY);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="text-sm font-semibold text-slate-900">Stage an item for public website</h2>
      <p className="mt-0.5 text-xs text-slate-500">
        Items start as <code>draft</code> and are invisible to the public API until explicitly published.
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

      <form action={action} className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <input type="hidden" name="orgSlug" value={orgSlug} />
        <input
          name="title"
          required
          minLength={2}
          placeholder="Public title"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600 lg:col-span-2"
        />
        <select
          name="resourceType"
          defaultValue="announcement"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="announcement">Announcement</option>
          <option value="event">Event</option>
          <option value="achievement">Achievement</option>
        </select>
        <input
          name="eventDate"
          type="date"
          aria-label="Event date (optional)"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <input
          name="summary"
          placeholder="Sanitized public summary (never include private member data)"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2 lg:col-span-3"
        />
        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Add draft
        </button>
      </form>
    </section>
  );
}

export function ApiTokenCreateForm({ orgSlug }: { orgSlug: string }) {
  const [state, action, pending] = useActionState(createApiTokenAction, EMPTY);

  return (
    <div className="space-y-3">
      <form action={action} className="flex flex-wrap gap-2">
        <input type="hidden" name="orgSlug" value={orgSlug} />
        <input
          name="name"
          required
          minLength={2}
          placeholder="Token label (e.g. MMIT IEEE Public Website)"
          className="w-full flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm outline-none focus:border-blue-600 sm:min-w-60"
        />
        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
        >
          {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5" />}
          Create token
        </button>
      </form>
      {state.error ? <p className="text-xs text-red-700">{state.error}</p> : null}
      {state.rawToken ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
          <p className="font-medium">{state.success}</p>
          <code className="mt-1.5 block select-all rounded bg-white px-2.5 py-1.5 font-mono text-[11px] text-slate-900">
            {state.rawToken}
          </code>
        </div>
      ) : null}
    </div>
  );
}
