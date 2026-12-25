"use client";

import { useActionState } from "react";
import {
  createHandoverAction,
  signOffHandoverAction,
  type HandoverActionState,
} from "@/modules/handover/actions";
import { AlertCircle, CheckCircle2, Loader2, ShieldAlert } from "lucide-react";

const EMPTY: HandoverActionState = {};

export function HandoverCreateForm({
  orgSlug,
  unitLabel,
  units,
}: {
  orgSlug: string;
  unitLabel: string;
  units: Array<{ id: string; name: string }>;
}) {
  const [state, action, pending] = useActionState(createHandoverAction, EMPTY);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="mb-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>
          <strong>Never paste passwords, API keys, or tokens here.</strong> Record only where
          credentials are managed (e.g., team password manager or faculty office contact).
        </span>
      </div>

      {state.error ? (
        <p className="mb-2 flex items-center gap-1.5 text-sm text-red-700" role="alert">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
          {state.error}
        </p>
      ) : null}
      {state.success ? (
        <p className="mb-2 flex items-center gap-1.5 text-sm text-emerald-700" role="status">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          {state.success}
        </p>
      ) : null}

      <form action={action} className="grid gap-3 sm:grid-cols-3">
        <input type="hidden" name="orgSlug" value={orgSlug} />
        <input
          name="roleTitle"
          required
          minLength={2}
          placeholder="Role being handed over"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
        />
        <input
          name="termLabel"
          required
          minLength={2}
          placeholder="Term (e.g. 2026–2027)"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
        />
        <select
          name="unitId"
          defaultValue=""
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">Organization-wide</option>
          {units.map((u) => (
            <option key={u.id} value={u.id}>
              {unitLabel}: {u.name}
            </option>
          ))}
        </select>
        <textarea
          name="lessonsLearned"
          rows={2}
          placeholder="Lessons learned, key risks, and next steps"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600 sm:col-span-3"
        />
        <textarea
          name="credentialPointerGuidance"
          rows={2}
          placeholder="Credential-handling pointer (NO passwords — e.g. 'Managed in org vault by Chair & Advisor')"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600 sm:col-span-3"
        />
        <div>
          <button
            type="submit"
            disabled={pending}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Create handover
          </button>
        </div>
      </form>
    </section>
  );
}

export function HandoverSignOffButton({
  orgSlug,
  handoverId,
}: {
  orgSlug: string;
  handoverId: string;
}) {
  const [state, action, pending] = useActionState(signOffHandoverAction, EMPTY);

  return (
    <form action={action} className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
      <input type="hidden" name="orgSlug" value={orgSlug} />
      <input type="hidden" name="handoverId" value={handoverId} />
      <select
        name="signerRole"
        defaultValue="reviewer"
        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
      >
        <option value="outgoing">Outgoing lead</option>
        <option value="incoming">Incoming lead</option>
        <option value="reviewer">Reviewer / Admin</option>
      </select>
      <input
        name="note"
        placeholder="Optional sign-off note"
        className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
      />
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-slate-900 px-3 py-1 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
      >
        Sign off
      </button>
      {state.error ? <p className="w-full text-xs text-red-700">{state.error}</p> : null}
      {state.success ? <p className="w-full text-xs text-emerald-700">{state.success}</p> : null}
    </form>
  );
}
