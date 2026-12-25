"use client";

import { useState } from "react";
import { ORG_TEMPLATE_PACKS, type OrgTemplatePack } from "@/modules/templates/packs";
import {
  DeadlineHealthBadge,
  PriorityBadge,
  TaskStatusBadge,
} from "@/components/oms/task-badges";
import { cn } from "@/lib/utils";
import { CheckCircle2, FileCheck2, Layers3, ShieldCheck } from "lucide-react";

export function WorkspacePreview() {
  const [selectedKey, setSelectedKey] =
    useState<OrgTemplatePack["key"]>("student_branch");

  const activePack =
    ORG_TEMPLATE_PACKS.find((pack) => pack.key === selectedKey) ?? ORG_TEMPLATE_PACKS[0]!;

  const inProgressStatus =
    activePack.statuses.find((s) => s.lifecycle === "in_progress") ?? activePack.statuses[0]!;
  const reviewStatus =
    activePack.statuses.find((s) => s.lifecycle === "under_review") ?? activePack.statuses[0]!;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
              Live Configurability Preview
            </p>
            <h2 className="mt-1 text-lg font-semibold text-slate-900">
              One platform, zero hardcoded structure
            </h2>
          </div>
          <div
            className="flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:pb-0"
            role="tablist"
            aria-label="Organization templates"
          >
            {ORG_TEMPLATE_PACKS.map((pack) => (
              <button
                key={pack.key}
                type="button"
                role="tab"
                aria-selected={pack.key === selectedKey}
                onClick={() => setSelectedKey(pack.key)}
                className={cn(
                  "shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                  pack.key === selectedKey
                    ? "border-blue-600 bg-blue-600 text-white"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                )}
              >
                {pack.name}
              </button>
            ))}
          </div>
        </div>
        <p className="mt-3 text-sm text-slate-600">{activePack.description}</p>
      </div>

      <div className="grid gap-6 p-5 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Layers3 className="h-4 w-4 text-blue-700" aria-hidden="true" />
            Configured Terminology
          </div>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Unit label</dt>
              <dd className="font-medium text-slate-900">{activePack.terminology.unitPlural}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">People label</dt>
              <dd className="font-medium text-slate-900">{activePack.terminology.memberPlural}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Lead role</dt>
              <dd className="font-medium text-slate-900">{activePack.terminology.leadTitle}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Work container</dt>
              <dd className="font-medium text-slate-900">{activePack.terminology.projectSingular}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Recognition</dt>
              <dd className="font-medium text-slate-900">
                {activePack.terminology.contributionLabel}
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <ShieldCheck className="h-4 w-4 text-blue-700" aria-hidden="true" />
            Workflow Status Mapping
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {activePack.statuses.map((status) => (
              <div key={status.key} className="flex flex-col gap-1">
                <TaskStatusBadge label={status.label} colorHex={status.colorHex} />
                {status.requiresEvidence ? (
                  <span className="inline-flex items-center gap-1 pl-1 text-[10px] font-medium text-slate-500">
                    <FileCheck2 className="h-3 w-3" aria-hidden="true" />
                    Evidence gate
                  </span>
                ) : null}
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <CheckCircle2 className="h-4 w-4 text-blue-700" aria-hidden="true" />
            3-Dimension Task Example
          </div>
          <div className="mt-3 space-y-3">
            <div className="rounded-lg border border-slate-200 bg-white p-3">
              <p className="text-xs font-medium text-slate-500">
                {activePack.terminology.projectSingular} · {activePack.terminology.unitSingular}
              </p>
              <p className="mt-1 text-sm font-medium text-slate-900">
                Finalize term handover checklist
              </p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                <TaskStatusBadge
                  label={inProgressStatus.label}
                  colorHex={inProgressStatus.colorHex}
                />
                <PriorityBadge priority="high" />
                <DeadlineHealthBadge health="overdue" />
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-3">
              <p className="text-xs font-medium text-slate-500">
                Assigned to {activePack.terminology.memberSingular}
              </p>
              <p className="mt-1 text-sm font-medium text-slate-900">
                Submit post-activity summary
              </p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                <TaskStatusBadge label={reviewStatus.label} colorHex={reviewStatus.colorHex} />
                <PriorityBadge priority="medium" />
                <DeadlineHealthBadge health="upcoming" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
