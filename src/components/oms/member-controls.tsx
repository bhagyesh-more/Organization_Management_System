"use client";

import { useActionState } from "react";
import {
  acceptInvitationAction,
  createInvitationAction,
  updateMyAvailabilityAction,
  type MemberActionState,
} from "@/modules/members/actions";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";

const EMPTY: MemberActionState = {};

export function InviteMemberForm({
  orgSlug,
  unitLabel,
  roles,
  units,
}: {
  orgSlug: string;
  unitLabel: string;
  roles: Array<{ id: string; name: string }>;
  units: Array<{ id: string; name: string }>;
}) {
  const [state, action, pending] = useActionState(createInvitationAction, EMPTY);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="text-sm font-semibold text-slate-900">Invite a member</h2>
      <p className="mt-0.5 text-xs text-slate-500">
        Generates a hashed single-use invite link valid for 7 days (plaintext token is shown once).
      </p>
      {state.error ? (
        <p className="mt-2 flex items-center gap-1.5 text-sm text-red-700" role="alert">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
          {state.error}
        </p>
      ) : null}
      {state.success ? (
        <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
          <p className="flex items-center gap-1.5 font-medium">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            {state.success}
          </p>
          {state.invitePath ? (
            <code className="mt-1.5 block select-all rounded bg-white px-2.5 py-1.5 font-mono text-[11px] text-slate-800">
              {typeof window !== "undefined"
                ? `${window.location.origin}${state.invitePath}`
                : state.invitePath}
            </code>
          ) : null}
        </div>
      ) : null}

      <form action={action} className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <input type="hidden" name="orgSlug" value={orgSlug} />
        <input
          name="email"
          type="email"
          required
          placeholder="member@organization.org"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
        />
        <select
          name="roleId"
          required
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          {roles.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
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
        <button
          type="submit"
          disabled={pending || roles.length === 0}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Generate invite
        </button>
      </form>
    </section>
  );
}

export function AcceptInviteForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(acceptInvitationAction, EMPTY);

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      {state.error ? (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
          {state.error}
        </div>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
      >
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        Accept invitation &amp; open workspace
      </button>
    </form>
  );
}

export function AvailabilityForm({
  orgSlug,
  currentAvailability,
  currentNote,
}: {
  orgSlug: string;
  currentAvailability: string;
  currentNote: string | null;
}) {
  const [state, action, pending] = useActionState(updateMyAvailabilityAction, EMPTY);

  return (
    <form action={action} className="flex flex-wrap items-center gap-3">
      <input type="hidden" name="orgSlug" value={orgSlug} />
      <select
        name="availability"
        defaultValue={currentAvailability}
        aria-label="Current availability"
        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
      >
        <option value="available">Available</option>
        <option value="balanced">Balanced</option>
        <option value="stretched">Stretched</option>
        <option value="unavailable">Unavailable (e.g., exams/leave)</option>
      </select>
      <input
        name="availabilityNote"
        defaultValue={currentNote ?? ""}
        placeholder="Optional context (e.g., 'Finals until May 10')"
        className="min-w-60 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
      />
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
      >
        {pending ? "Saving..." : "Update"}
      </button>
      {state.error ? <span className="w-full text-xs text-red-700">{state.error}</span> : null}
      {state.success ? <span className="w-full text-xs text-emerald-700">{state.success}</span> : null}
    </form>
  );
}
