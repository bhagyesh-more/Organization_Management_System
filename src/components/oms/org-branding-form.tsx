"use client";

import { useActionState, useState } from "react";
import {
  updateOrgBrandingAction,
  type BrandingActionState,
} from "@/modules/organizations/actions";
import { AlertCircle, CheckCircle2, Loader2, Trash2, Upload } from "lucide-react";

const EMPTY: BrandingActionState = {};

export function OrgBrandingForm({
  orgSlug,
  orgName,
  currentLogoUrl,
  currentBrandColor,
}: {
  orgSlug: string;
  orgName: string;
  currentLogoUrl: string | null;
  currentBrandColor: string;
}) {
  const [state, action, pending] = useActionState(updateOrgBrandingAction, EMPTY);
  const [brandColor, setBrandColor] = useState(currentBrandColor);
  const [logoUrl, setLogoUrl] = useState(currentLogoUrl ?? "");
  const [previewUrl, setPreviewUrl] = useState<string | null>(currentLogoUrl);

  const initials = orgName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <form action={action} className="mt-4 space-y-4">
      <input type="hidden" name="orgSlug" value={orgSlug} />

      <div className="flex flex-wrap items-center gap-4">
        <div
          className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 text-lg font-bold text-white"
          style={{ backgroundColor: brandColor }}
        >
          {previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewUrl}
              alt={`${orgName} logo preview`}
              className="h-full w-full object-cover"
            />
          ) : (
            initials || "OG"
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Upload logo image (PNG, JPEG, WebP, SVG · max 2 MB)</span>
            <input
              type="file"
              name="logoFile"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  setPreviewUrl(URL.createObjectURL(file));
                }
              }}
            />
          </label>
          <p className="text-[11px] text-slate-500">
            Or paste a public HTTPS logo URL below.
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
        <div>
          <label htmlFor="logo-url" className="block text-xs font-medium text-slate-700">
            Logo URL (optional)
          </label>
          <input
            id="logo-url"
            name="logoUrl"
            type="url"
            value={logoUrl}
            onChange={(e) => {
              setLogoUrl(e.target.value);
              if (e.target.value.trim()) setPreviewUrl(e.target.value.trim());
            }}
            placeholder="https://example.org/logo.png"
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-xs outline-none focus:border-blue-600"
          />
        </div>

        <div>
          <label htmlFor="settings-brand-color" className="block text-xs font-medium text-slate-700">
            Accent color
          </label>
          <div className="mt-1 flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5">
            <input
              id="settings-brand-color"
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

      {state.error ? (
        <p className="flex items-center gap-1.5 text-xs text-red-700" role="alert">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {state.error}
        </p>
      ) : null}
      {state.success ? (
        <p className="flex items-center gap-1.5 text-xs text-emerald-700" role="status">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {state.success}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
          Save branding
        </button>

        {currentLogoUrl ? (
          <button
            type="submit"
            name="removeLogo"
            value="true"
            disabled={pending}
            onClick={() => {
              setPreviewUrl(null);
              setLogoUrl("");
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-60"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Remove logo
          </button>
        ) : null}
      </div>
    </form>
  );
}
