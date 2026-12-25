"use client";

import { useActionState, useState } from "react";
import {
  createDecisionAction,
  createDocumentAction,
  type MemoryActionState,
} from "@/modules/memory/actions";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";

const EMPTY: MemoryActionState = {};

export function MemoryCreateForms({
  orgSlug,
  unitLabel,
  units,
  projects,
  existingDecisions,
}: {
  orgSlug: string;
  unitLabel: string;
  units: Array<{ id: string; name: string }>;
  projects: Array<{ id: string; title: string }>;
  existingDecisions: Array<{ id: string; title: string; status: string }>;
}) {
  const [tab, setTab] = useState<"document" | "decision">("document");
  const [docState, docAction, savingDoc] = useActionState(createDocumentAction, EMPTY);
  const [decState, decAction, savingDec] = useActionState(createDecisionAction, EMPTY);

  const activeState = tab === "document" ? docState : decState;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2" role="tablist" aria-label="Create record">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "document"}
            onClick={() => setTab("document")}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
              tab === "document"
                ? "bg-blue-600 text-white"
                : "border border-slate-200 bg-slate-50 text-slate-700"
            }`}
          >
            New document / minutes
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "decision"}
            onClick={() => setTab("decision")}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
              tab === "decision"
                ? "bg-blue-600 text-white"
                : "border border-slate-200 bg-slate-50 text-slate-700"
            }`}
          >
            Record decision (ADR)
          </button>
        </div>
      </div>

      {activeState.error ? (
        <p className="mt-3 flex items-center gap-1.5 text-sm text-red-700" role="alert">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
          {activeState.error}
        </p>
      ) : null}
      {activeState.success ? (
        <p className="mt-3 flex items-center gap-1.5 text-sm text-emerald-700" role="status">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          {activeState.success}
        </p>
      ) : null}

      {tab === "document" ? (
        <form action={docAction} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input type="hidden" name="orgSlug" value={orgSlug} />
          <input
            name="title"
            required
            minLength={2}
            placeholder="Document or meeting title"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600 lg:col-span-2"
          />
          <select
            name="docType"
            defaultValue="minutes"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="minutes">Meeting minutes</option>
            <option value="policy">Policy</option>
            <option value="report">Report</option>
            <option value="runbook">Runbook / SOP</option>
            <option value="event_doc">Event record</option>
            <option value="handover_note">Handover note</option>
            <option value="note">General note</option>
          </select>
          <select
            name="visibility"
            defaultValue="org_members"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="org_members">All org members</option>
            <option value="unit_members">{unitLabel} members only</option>
            <option value="restricted_roles">Restricted roles only</option>
            <option value="public_publishable">Public publishable</option>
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
          <textarea
            name="bodyMarkdown"
            rows={4}
            placeholder="Markdown notes. Tip: write `- ACTION: @name - task title (due: YYYY-MM-DD)` to surface reviewable draft tasks."
            className="rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs outline-none focus:border-blue-600 sm:col-span-2 lg:col-span-4"
          />
          <button
            type="submit"
            disabled={savingDoc}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {savingDoc ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Save document
          </button>
        </form>
      ) : (
        <form action={decAction} className="mt-4 grid gap-3 sm:grid-cols-2">
          <input type="hidden" name="orgSlug" value={orgSlug} />
          <input
            name="title"
            required
            minLength={2}
            placeholder="Decision title"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
          />
          <select
            name="visibility"
            defaultValue="org_members"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="org_members">All org members</option>
            <option value="unit_members">{unitLabel} members only</option>
            <option value="restricted_roles">Restricted roles only</option>
          </select>
          <select
            name="unitId"
            defaultValue=""
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Organization-wide</option>
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
          <select
            name="supersedesDecisionId"
            defaultValue=""
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Does not supersede a prior decision</option>
            {existingDecisions
              .filter((d) => d.status === "approved")
              .map((d) => (
                <option key={d.id} value={d.id}>
                  Supersedes: {d.title}
                </option>
              ))}
          </select>
          <textarea
            name="context"
            required
            rows={2}
            placeholder="Context / why this decision was needed"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600 sm:col-span-2"
          />
          <textarea
            name="decisionText"
            required
            rows={2}
            placeholder="Decision made and expected outcome"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600 sm:col-span-2"
          />
          <div>
            <button
              type="submit"
              disabled={savingDec}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {savingDec ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Approve & record decision
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
