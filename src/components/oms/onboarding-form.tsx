"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ORG_TEMPLATE_PACKS, type OrgTemplatePack } from "@/modules/templates/packs";
import { createOrganizationAction, type ActionResult } from "@/modules/organizations/actions";
import { cn } from "@/lib/utils";
import { AlertCircle, ArrowRight, Check, CheckCircle2, Copy, Loader2 } from "lucide-react";

const INITIAL_STATE: ActionResult = {};

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 62);
}

export function OnboardingForm() {
  const [state, formAction, pending] = useActionState(createOrganizationAction, INITIAL_STATE);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [templateKey, setTemplateKey] = useState<OrgTemplatePack["key"]>("student_branch");
  const [brandColor, setBrandColor] = useState("#1d4ed8");
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  if (state.createdOrgSlug && state.inviteLinks) {
    return (
      <div className="space-y-4">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <p className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {state.success}
          </p>
          {state.skippedSelfEmail ? (
            <p className="mt-1 text-xs text-emerald-800">
              Your own email was skipped because you already have Organization Manager access as the
              creator.
            </p>
          ) : null}
        </div>

        <ul className="space-y-2.5">
          {state.inviteLinks.map((item) => {
            const fullUrl =
              typeof window !== "undefined"
                ? `${window.location.origin}${item.invitePath}`
                : item.invitePath;
            return (
              <li
                key={item.invitePath}
                className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900">{item.email}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        item.deliveryStatus === "sent"
                          ? "bg-emerald-100 text-emerald-800"
                          : item.deliveryStatus === "failed"
                            ? "bg-red-100 text-red-800"
                            : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {item.deliveryStatus === "sent"
                        ? "Email sent"
                        : item.deliveryStatus === "failed"
                          ? "Email failed — share link"
                          : "Share link manually"}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(fullUrl);
                      setCopiedPath(item.invitePath);
                    }}
                    className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <Copy className="h-3 w-3" aria-hidden="true" />
                    {copiedPath === item.invitePath ? "Copied" : "Copy link"}
                  </button>
                </div>
                {item.deliveryError ? (
                  <p className="mt-1 text-[11px] text-red-700">{item.deliveryError}</p>
                ) : null}
                <code className="mt-1.5 block select-all break-all rounded bg-white px-2.5 py-1.5 font-mono text-[11px] text-slate-800">
                  {fullUrl}
                </code>
              </li>
            );
          })}
        </ul>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Link
            href={`/org/${state.createdOrgSlug}/dashboard`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Open {state.createdOrgName ?? "workspace"}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href={`/org/${state.createdOrgSlug}/members`}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Manage members &amp; managers
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-6">
      <input type="hidden" name="templateKey" value={templateKey} />

      {state.error ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{state.error}</span>
        </div>
      ) : null}

      <div>
        <p className="text-sm font-medium text-slate-900">1. Choose a starter template</p>
        <p className="mt-0.5 text-xs text-slate-500">
          Seeds terminology, roles, workflow statuses, and contribution categories — all editable later.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {ORG_TEMPLATE_PACKS.map((pack) => {
            const selected = pack.key === templateKey;
            return (
              <button
                key={pack.key}
                type="button"
                onClick={() => setTemplateKey(pack.key)}
                className={cn(
                  "relative rounded-xl border p-4 text-left transition",
                  selected
                    ? "border-blue-600 bg-blue-50/70 ring-1 ring-blue-600"
                    : "border-slate-200 bg-white hover:border-slate-300"
                )}
              >
                {selected ? (
                  <span className="absolute right-3 top-3 inline-flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-white">
                    <Check className="h-3 w-3" aria-hidden="true" />
                  </span>
                ) : null}
                <p className="text-sm font-semibold text-slate-900">{pack.name}</p>
                <p className="mt-1 text-xs leading-5 text-slate-600">{pack.description}</p>
                <p className="mt-2 text-[11px] font-medium text-slate-500">
                  {pack.terminology.unitPlural} · {pack.statuses.length} workflow stages
                </p>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="org-name" className="block text-sm font-medium text-slate-700">
            2. Organization name
          </label>
          <input
            id="org-name"
            name="name"
            type="text"
            required
            minLength={2}
            value={name}
            onChange={(e) => {
              const nextName = e.target.value;
              setName(nextName);
              if (!slugTouched) setSlug(slugify(nextName));
            }}
            placeholder="MMIT IEEE Student Branch"
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <div>
          <label htmlFor="org-slug" className="block text-sm font-medium text-slate-700">
            Workspace URL slug
          </label>
          <input
            id="org-slug"
            name="slug"
            type="text"
            required
            value={slug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(slugify(e.target.value));
            }}
            placeholder="mmit-ieee"
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
        <div>
          <label htmlFor="org-description" className="block text-sm font-medium text-slate-700">
            Short description <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <input
            id="org-description"
            name="description"
            type="text"
            placeholder="Private operational workspace for our teams and records."
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <div>
          <label htmlFor="brand-color" className="block text-sm font-medium text-slate-700">
            Accent color
          </label>
          <div className="mt-1 flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5">
            <input
              id="brand-color"
              name="brandColor"
              type="color"
              value={brandColor}
              onChange={(e) => setBrandColor(e.target.value)}
              className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
            />
            <span className="font-mono text-xs text-slate-700">{brandColor}</span>
          </div>
        </div>
      </div>

      <div>
        <label htmlFor="manager-emails" className="block text-sm font-medium text-slate-700">
          3. Initial Organization Manager email(s){" "}
          <span className="font-normal text-slate-400">(optional)</span>
        </label>
        <p className="mt-0.5 text-xs text-slate-500">
          Supports one or multiple comma-separated emails. Each receives a hashed, single-use
          7-day invite link with full Organization Manager access (no temporary passwords). You can
          also co-manage or transfer ownership later from Members.
        </p>
        <textarea
          id="manager-emails"
          name="managerEmails"
          rows={2}
          placeholder="chair@college.edu, co-manager@college.edu"
          className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
        />
      </div>

      <button
        type="submit"
        disabled={pending}
        className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-60"
      >
        {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
        Create workspace
      </button>
    </form>
  );
}
