"use client";

import { useActionState, useEffect, useState } from "react";
import {
  acceptInvitationAction,
  assignMemberRoleAction,
  createInvitationAction,
  removeMemberAction,
  removeMemberRoleAction,
  resendInvitationAction,
  revokeInvitationAction,
  transferOrgManagerAction,
  updateMemberStatusAction,
  updateMyAvailabilityAction,
  type MemberActionState,
} from "@/modules/members/actions";
import { AlertCircle, CheckCircle2, Loader2, ShieldCheck, Trash2, X } from "lucide-react";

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
        Emails a single-use 7-day invitation (via SMTP or Resend, with a copy-paste backup link).
        Recipients must sign in or create an account using the exact invited email address.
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
          <option value="">All / Org-wide</option>
          {units.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name} ({unitLabel.toLowerCase()})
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

export function AssignRoleForm({
  orgSlug,
  unitLabel,
  members,
  roles,
  units,
}: {
  orgSlug: string;
  unitLabel: string;
  members: Array<{ membershipId: string; label: string }>;
  roles: Array<{ id: string; name: string }>;
  units: Array<{ id: string; name: string }>;
}) {
  const [state, action, pending] = useActionState(assignMemberRoleAction, EMPTY);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="text-sm font-semibold text-slate-900">Assign role to existing member</h2>
      <p className="mt-0.5 text-xs text-slate-500">
        Members can hold multiple roles across different {unitLabel.toLowerCase()}s (for example,
        Organization Manager + Executive Committee).
      </p>
      {state.error ? (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-red-700" role="alert">
          <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
          {state.error}
        </p>
      ) : null}
      {state.success ? (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-emerald-700" role="status">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          {state.success}
        </p>
      ) : null}

      <form action={action} className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <input type="hidden" name="orgSlug" value={orgSlug} />
        <select
          name="membershipId"
          required
          aria-label="Member"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          {members.map((m) => (
            <option key={m.membershipId} value={m.membershipId}>
              {m.label}
            </option>
          ))}
        </select>
        <select
          name="roleId"
          required
          aria-label="Role"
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
          aria-label="Unit scope"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All / Org-wide</option>
          {units.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={pending || members.length === 0 || roles.length === 0}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
        >
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Assign role
        </button>
      </form>
    </section>
  );
}

export function RemoveRoleButton({
  orgSlug,
  assignmentId,
  label,
  disabled,
  disabledReason,
}: {
  orgSlug: string;
  assignmentId: string;
  label: string;
  disabled?: boolean;
  disabledReason?: string;
}) {
  const [state, action, pending] = useActionState(removeMemberRoleAction, EMPTY);

  return (
    <form action={action} className="inline-flex items-center gap-1">
      <input type="hidden" name="orgSlug" value={orgSlug} />
      <input type="hidden" name="assignmentId" value={assignmentId} />
      <button
        type="submit"
        disabled={pending || disabled}
        title={disabled ? disabledReason : `Remove ${label}`}
        aria-label={`Remove ${label}`}
        className="ml-0.5 inline-flex h-4 w-4 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-200 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-35"
      >
        {pending ? <Loader2 className="h-2.5 w-2.5 animate-spin" /> : <X className="h-3 w-3" />}
      </button>
      {state.error ? (
        <span className="text-[10px] text-red-700" role="alert">
          {state.error}
        </span>
      ) : null}
    </form>
  );
}

export function TransferManagerForm({
  orgSlug,
  candidates,
}: {
  orgSlug: string;
  candidates: Array<{ membershipId: string; label: string }>;
}) {
  const [state, action, pending] = useActionState(transferOrgManagerAction, EMPTY);

  return (
    <section className="rounded-xl border border-amber-200 bg-amber-50/60 p-5">
      <div className="flex items-center gap-2">
        <ShieldCheck className="h-4 w-4 text-amber-700" aria-hidden="true" />
        <h2 className="text-sm font-semibold text-slate-900">
          Add co-manager or transfer Organization Manager
        </h2>
      </div>
      <p className="mt-1 text-xs text-slate-600">
        Promotes the selected active member to Organization Manager first so the organization is
        never left without a manager. If you step down, your other roles (such as Executive
        Committee) remain intact.
      </p>
      {state.error ? (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-red-700" role="alert">
          <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
          {state.error}
        </p>
      ) : null}
      {state.success ? (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-emerald-700" role="status">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          {state.success}
        </p>
      ) : null}

      <form action={action} className="mt-3 grid gap-3 sm:grid-cols-3">
        <input type="hidden" name="orgSlug" value={orgSlug} />
        <select
          name="successorMembershipId"
          required
          aria-label="Successor member"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          {candidates.map((c) => (
            <option key={c.membershipId} value={c.membershipId}>
              {c.label}
            </option>
          ))}
        </select>
        <select
          name="stepDown"
          defaultValue="false"
          aria-label="Transfer mode"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="false">Keep me as co-manager</option>
          <option value="true">Step down as manager after transfer</option>
        </select>
        <button
          type="submit"
          disabled={pending || candidates.length === 0}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-700 px-4 py-2 text-sm font-medium text-white hover:bg-amber-800 disabled:opacity-60"
        >
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Confirm manager update
        </button>
      </form>
    </section>
  );
}

export function ResendInviteButton({
  orgSlug,
  invitationId,
  email,
}: {
  orgSlug: string;
  invitationId: string;
  email: string;
}) {
  const [state, action, pending] = useActionState(resendInvitationAction, EMPTY);

  return (
    <div className="inline-flex flex-col items-end gap-1">
      <form action={action} className="inline-flex items-center gap-2">
        <input type="hidden" name="orgSlug" value={orgSlug} />
        <input type="hidden" name="invitationId" value={invitationId} />
        <button
          type="submit"
          disabled={pending}
          aria-label={`Resend invitation for ${email}`}
          className="rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100 disabled:opacity-50"
        >
          {pending ? "Sending..." : "Resend"}
        </button>
      </form>
      {state.error ? <span className="text-[11px] text-red-700">{state.error}</span> : null}
      {state.success ? (
        <span className="max-w-64 text-right text-[11px] text-emerald-700">{state.success}</span>
      ) : null}
      {state.invitePath && state.deliveryStatus !== "sent" ? (
        <code className="max-w-64 select-all truncate rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-700">
          {typeof window !== "undefined"
            ? `${window.location.origin}${state.invitePath}`
            : state.invitePath}
        </code>
      ) : null}
    </div>
  );
}

export function RevokeInviteButton({
  orgSlug,
  invitationId,
  email,
}: {
  orgSlug: string;
  invitationId: string;
  email: string;
}) {
  const [state, action, pending] = useActionState(revokeInvitationAction, EMPTY);

  return (
    <form action={action} className="inline-flex items-center gap-2">
      <input type="hidden" name="orgSlug" value={orgSlug} />
      <input type="hidden" name="invitationId" value={invitationId} />
      <button
        type="submit"
        disabled={pending}
        aria-label={`Revoke invitation for ${email}`}
        className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
      >
        {pending ? "Revoking..." : "Revoke"}
      </button>
      {state.error ? <span className="text-xs text-red-700">{state.error}</span> : null}
    </form>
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
        className="w-full flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm sm:min-w-60"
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

export function MemberStatusSelect({
  orgSlug,
  membershipId,
  currentStatus,
  memberName,
  disabled,
  disabledReason,
}: {
  orgSlug: string;
  membershipId: string;
  currentStatus: "active" | "alumni" | "suspended" | "invited";
  memberName: string;
  disabled?: boolean;
  disabledReason?: string;
}) {
  const [state, action, pending] = useActionState(updateMemberStatusAction, EMPTY);

  return (
    <div className="inline-flex flex-col gap-1">
      <form action={action} className="inline-flex items-center gap-1.5">
        <input type="hidden" name="orgSlug" value={orgSlug} />
        <input type="hidden" name="membershipId" value={membershipId} />
        <select
          name="status"
          defaultValue={currentStatus === "invited" ? "active" : currentStatus}
          disabled={pending || disabled}
          title={disabled ? disabledReason : `Update status for ${memberName}`}
          aria-label={`Status for ${memberName}`}
          onChange={(e) => e.currentTarget.form?.requestSubmit()}
          className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium capitalize text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <option value="active">Active</option>
          <option value="alumni">Alumni</option>
          <option value="suspended">Suspended</option>
        </select>
        {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" /> : null}
      </form>
      {state.error ? (
        <span className="max-w-44 text-[10px] text-red-700" role="alert">
          {state.error}
        </span>
      ) : null}
    </div>
  );
}

export function RemoveMemberButton({
  orgSlug,
  orgName,
  membershipId,
  memberName,
  disabled,
  disabledReason,
}: {
  orgSlug: string;
  orgName: string;
  membershipId: string;
  memberName: string;
  disabled?: boolean;
  disabledReason?: string;
}) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [state, action, pending] = useActionState(removeMemberAction, EMPTY);

  useEffect(() => {
    if (state.success) setConfirmOpen(false);
  }, [state.success]);

  useEffect(() => {
    if (!confirmOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setConfirmOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmOpen]);

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setConfirmOpen(true)}
        title={disabled ? disabledReason : `Remove ${memberName} from ${orgName}`}
        aria-label={`Remove ${memberName}`}
        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Remove</span>
      </button>

      {confirmOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setConfirmOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Remove {memberName}?
                </h3>
                <p className="mt-1 text-xs text-slate-600">
                  <strong>{memberName}</strong> will be immediately removed from{" "}
                  <strong>{orgName}</strong> and lose access to tasks, documents, and chat
                  channels. Their role assignments and group chat memberships will be cleared;
                  historical tasks, contributions, and audit logs remain preserved.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                aria-label="Close confirmation"
                className="rounded-lg border border-slate-200 p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {state.error ? (
              <p
                role="alert"
                className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
              >
                {state.error}
              </p>
            ) : null}

            <form action={action} className="mt-4 flex justify-end gap-2">
              <input type="hidden" name="orgSlug" value={orgSlug} />
              <input type="hidden" name="membershipId" value={membershipId} />
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={pending}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-60"
              >
                {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                Yes, remove member
              </button>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
