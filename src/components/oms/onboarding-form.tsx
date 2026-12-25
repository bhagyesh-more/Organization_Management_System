"use client";

import { useActionState, useState } from "react";
import { ORG_TEMPLATE_PACKS, type OrgTemplatePack } from "@/modules/templates/packs";
import { createOrganizationAction, type ActionResult } from "@/modules/organizations/actions";
import { cn } from "@/lib/utils";
import { AlertCircle, Check, Loader2 } from "lucide-react";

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
