"use client";

import { useActionState } from "react";
import {
  createEventAction,
  registerEventAttendeeAction,
  submitEventFeedbackAction,
  type EventActionState,
} from "@/modules/events/actions";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";

const EMPTY: EventActionState = {};

export function EventCreateForm({
  orgSlug,
  unitLabel,
  units,
  projects,
}: {
  orgSlug: string;
  unitLabel: string;
  units: Array<{ id: string; name: string }>;
  projects: Array<{ id: string; title: string }>;
}) {
  const [state, action, pending] = useActionState(createEventAction, EMPTY);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="text-sm font-semibold text-slate-900">Plan a new event</h2>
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
          placeholder="Event title"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600 lg:col-span-2"
        />
        <input
          name="startsAt"
          type="datetime-local"
          required
          aria-label="Start date and time"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <input
          name="location"
          placeholder="Venue / Online link"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <select
          name="unitId"
          defaultValue=""
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All / No {unitLabel.toLowerCase()}</option>
          {units.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>
        <select
          name="projectId"
          defaultValue=""
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">No linked project</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>
        <input
          name="capacity"
          type="number"
          min="1"
          placeholder="Capacity (optional)"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Create event
        </button>
        <textarea
          name="description"
          rows={2}
          placeholder="Public-safe summary or agenda"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2 lg:col-span-4"
        />
      </form>
    </section>
  );
}

export function EventRegisterForm({ orgSlug, eventId }: { orgSlug: string; eventId: string }) {
  const [state, action, pending] = useActionState(registerEventAttendeeAction, EMPTY);

  return (
    <form action={action} className="mt-3 flex flex-wrap gap-2">
      <input type="hidden" name="orgSlug" value={orgSlug} />
      <input type="hidden" name="eventId" value={eventId} />
      <input
        name="attendeeName"
        required
        placeholder="Attendee name"
        className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
      />
      <input
        name="attendeeEmail"
        type="email"
        required
        placeholder="attendee@example.org"
        className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
      />
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
      >
        {pending ? "Adding..." : "Register"}
      </button>
      {state.error ? <span className="w-full text-xs text-red-700">{state.error}</span> : null}
      {state.success ? <span className="w-full text-xs text-emerald-700">{state.success}</span> : null}
    </form>
  );
}

export function EventFeedbackForm({ orgSlug, eventId }: { orgSlug: string; eventId: string }) {
  const [state, action, pending] = useActionState(submitEventFeedbackAction, EMPTY);

  return (
    <form action={action} className="mt-3 space-y-2">
      <input type="hidden" name="orgSlug" value={orgSlug} />
      <input type="hidden" name="eventId" value={eventId} />
      <div className="flex items-center gap-2">
        <label className="text-xs font-medium text-slate-600">Rating</label>
        <select
          name="rating"
          defaultValue="5"
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
        >
          <option value="5">5 — Excellent</option>
          <option value="4">4 — Good</option>
          <option value="3">3 — Okay</option>
          <option value="2">2 — Needs work</option>
          <option value="1">1 — Poor</option>
        </select>
      </div>
      <textarea
        name="comments"
        rows={2}
        placeholder="What went well? What should improve next time?"
        className="block w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
      />
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60"
      >
        Submit feedback
      </button>
      {state.error ? <span className="ml-2 text-xs text-red-700">{state.error}</span> : null}
      {state.success ? <span className="ml-2 text-xs text-emerald-700">{state.success}</span> : null}
    </form>
  );
}
