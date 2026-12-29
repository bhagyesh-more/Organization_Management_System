"use client";

import { useActionState, useEffect, useState } from "react";
import {
  applyRolePresetAction,
  createRoleAction,
  deleteRoleAction,
  renameRoleAction,
  setRolePermissionAction,
  type ConfigActionState,
} from "@/modules/work/config-actions";
import { ROLE_PRESETS } from "@/modules/organizations/role-presets";
import {
  PERMISSION_KEYS,
  PERMISSION_META,
  type PermissionKey,
  type PermissionMeta,
} from "@/modules/rbac/permissions";
import { AlertCircle, CheckCircle2, Loader2, Pencil, Plus, Trash2 } from "lucide-react";

const EMPTY: ConfigActionState = {};
type ScopeValue = "off" | "unit" | "org";

const CATEGORY_ORDER: PermissionMeta["category"][] = [
  "Organization",
  "Members & Roles",
  "Work & Tasks",
  "Memory & Decisions",
  "Contributions & Handovers",
  "Reports, Publishing & Audit",
  "Communication & Chat",
];

export function CreateRoleForm({ orgSlug }: { orgSlug: string }) {
  const [state, action, pending] = useActionState(createRoleAction, EMPTY);

  return (
    <form action={action} className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
      <input type="hidden" name="orgSlug" value={orgSlug} />
      <input
        name="name"
        required
        minLength={2}
        placeholder="New role (e.g. Secretary, WebMaster)"
        className="w-full flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs sm:min-w-48"
      />
      <button
        type="submit"
        disabled={pending}
        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
      >
        {pending ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
        Add role
      </button>
      {state.error ? <span className="w-full text-xs text-red-700">{state.error}</span> : null}
      {state.success ? <span className="w-full text-xs text-emerald-700">{state.success}</span> : null}
    </form>
  );
}

export function RolePresetsPanel({ orgSlug }: { orgSlug: string }) {
  const [state, action, pending] = useActionState(applyRolePresetAction, EMPTY);

  return (
    <div className="mt-4 border-t border-slate-100 pt-4">
      <p className="text-xs font-semibold text-slate-800">Quick-add role presets</p>
      <p className="mt-0.5 text-[11px] text-slate-500">
        Adds a pre-configured role you can freely rename and tweak later. Organization Manager is
        locked and cannot be renamed or deleted.
      </p>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {ROLE_PRESETS.map((preset) => (
          <form key={preset.key} action={action}>
            <input type="hidden" name="orgSlug" value={orgSlug} />
            <input type="hidden" name="presetKey" value={preset.key} />
            <button
              type="submit"
              disabled={pending}
              title={preset.description}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-medium text-slate-800 transition hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50"
            >
              <Plus className="h-3 w-3" aria-hidden="true" />
              {preset.name}
            </button>
          </form>
        ))}
      </div>
      {state.error ? <p className="mt-2 text-xs text-red-700">{state.error}</p> : null}
      {state.success ? <p className="mt-2 text-xs text-emerald-700">{state.success}</p> : null}
    </div>
  );
}

export function RenameRoleButton({
  orgSlug,
  roleId,
  currentName,
}: {
  orgSlug: string;
  roleId: string;
  currentName: string;
}) {
  const [editing, setEditing] = useState(false);
  const [state, action, pending] = useActionState(renameRoleAction, EMPTY);

  useEffect(() => {
    if (state.success) setEditing(false);
  }, [state.success]);

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        title={`Rename ${currentName}`}
        aria-label={`Rename ${currentName}`}
        className="inline-flex items-center justify-center rounded-md border border-slate-200 p-1 text-slate-500 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
      >
        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    );
  }

  return (
    <form action={action} className="inline-flex flex-wrap items-center gap-1.5">
      <input type="hidden" name="orgSlug" value={orgSlug} />
      <input type="hidden" name="roleId" value={roleId} />
      <input
        name="name"
        defaultValue={currentName}
        required
        minLength={2}
        maxLength={80}
        className="w-32 rounded-md border border-slate-300 px-2 py-0.5 text-xs outline-none focus:border-blue-600"
      />
      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-blue-600 px-2 py-0.5 text-[11px] font-medium text-white hover:bg-blue-700 disabled:opacity-50"
      >
        Save
      </button>
      <button
        type="button"
        onClick={() => setEditing(false)}
        className="text-[11px] text-slate-500 hover:text-slate-800"
      >
        Cancel
      </button>
      {state.error ? <span className="text-[10px] text-red-700">{state.error}</span> : null}
    </form>
  );
}

export function DeleteRoleButton({
  orgSlug,
  roleId,
  roleName,
  disabled,
  disabledReason,
}: {
  orgSlug: string;
  roleId: string;
  roleName: string;
  disabled?: boolean;
  disabledReason?: string;
}) {
  const [state, action, pending] = useActionState(deleteRoleAction, EMPTY);

  return (
    <form action={action} className="inline-flex items-center gap-1.5">
      <input type="hidden" name="orgSlug" value={orgSlug} />
      <input type="hidden" name="roleId" value={roleId} />
      <button
        type="submit"
        disabled={pending || disabled}
        title={disabled ? disabledReason : `Delete role ${roleName}`}
        aria-label={`Delete role ${roleName}`}
        className="inline-flex items-center justify-center rounded-md border border-slate-200 p-1 text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
      </button>
      {state.error ? <span className="text-[11px] text-red-700">{state.error}</span> : null}
    </form>
  );
}

export function RolePermissionsEditor({
  orgSlug,
  roles,
  initialGrants,
}: {
  orgSlug: string;
  roles: Array<{ id: string; name: string; key: string }>;
  initialGrants: Record<string, "unit" | "org">;
}) {
  const [selectedRoleId, setSelectedRoleId] = useState<string>(roles[0]?.id ?? "");
  const [grants, setGrants] = useState<Record<string, "unit" | "org">>(initialGrants);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "error" | "success"; message: string } | null>(
    null
  );

  const activeRole = roles.find((r) => r.id === selectedRoleId) ?? roles[0];
  if (!activeRole) return null;

  function countForRole(roleId: string): number {
    return PERMISSION_KEYS.filter((perm) => Boolean(grants[`${roleId}:${perm}`])).length;
  }

  async function handleScopeChange(permissionKey: PermissionKey, nextScope: ScopeValue) {
    if (!activeRole) return;
    const role = activeRole;
    const cellKey = `${role.id}:${permissionKey}`;
    const currentScope: ScopeValue = grants[cellKey] ?? "off";
    if (currentScope === nextScope || savingKey === cellKey) return;

    const prevValue = grants[cellKey];
    setFeedback(null);
    setSavingKey(cellKey);

    // Optimistic update so the UI responds instantaneously and cannot double-submit stale state.
    setGrants((prev) => {
      const next = { ...prev };
      if (nextScope === "off") {
        delete next[cellKey];
      } else {
        next[cellKey] = nextScope;
      }
      return next;
    });

    const result = await setRolePermissionAction({
      orgSlug,
      roleId: role.id,
      permissionKey,
      scope: nextScope,
    });

    setSavingKey(null);

    if (!result.ok) {
      // Roll back optimistic state on server error.
      setGrants((prev) => {
        const next = { ...prev };
        if (prevValue) {
          next[cellKey] = prevValue;
        } else {
          delete next[cellKey];
        }
        return next;
      });
      setFeedback({
        type: "error",
        message: result.error ?? "Could not update permission.",
      });
      return;
    }

    const label = PERMISSION_META[permissionKey].label;
    setFeedback({
      type: "success",
      message:
        nextScope === "off"
          ? `Revoked "${label}" from ${role.name}.`
          : `Set "${label}" to ${nextScope === "org" ? "All chapters (Org)" : "Own chapter (Unit)"} for ${role.name}.`,
    });
  }

  return (
    <section
      id="role-permissions"
      className="rounded-xl border border-slate-200 bg-white p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Edit Role Permissions</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Select a role below, then choose <strong>Off</strong>,{" "}
            <strong className="text-blue-700">Unit</strong> (assigned chapter/team only), or{" "}
            <strong className="text-emerald-700">Org</strong> (all chapters/teams). Admin/manager
            roles always hold all {PERMISSION_KEYS.length} permissions automatically.
          </p>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
          {countForRole(activeRole.id)} / {PERMISSION_KEYS.length} enabled
        </span>
      </div>

      {/* Role selector tabs */}
      <div
        role="tablist"
        aria-label="Choose role to edit"
        className="mt-4 flex flex-wrap gap-2 border-b border-slate-200 pb-3"
      >
        {roles.map((role) => {
          const selected = role.id === activeRole.id;
          return (
            <button
              key={role.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => {
                setSelectedRoleId(role.id);
                setFeedback(null);
              }}
              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                selected
                  ? "border-blue-600 bg-blue-600 text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
              }`}
            >
              <span>{role.name}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                  selected ? "bg-blue-500 text-white" : "bg-slate-100 text-slate-600"
                }`}
              >
                {countForRole(role.id)}
              </span>
            </button>
          );
        })}
      </div>

      {feedback ? (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={`mt-3 flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
            feedback.type === "error"
              ? "border-red-200 bg-red-50 text-red-800"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          {feedback.type === "error" ? (
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{feedback.message}</span>
        </div>
      ) : null}

      <div className="mt-4 space-y-5">
        {CATEGORY_ORDER.map((category) => {
          const keys = PERMISSION_KEYS.filter(
            (key) => PERMISSION_META[key].category === category
          );
          if (keys.length === 0) return null;

          return (
            <div key={category}>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {category}
              </h3>
              <ul className="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200">
                {keys.map((perm) => {
                  const meta = PERMISSION_META[perm];
                  const cellKey = `${activeRole.id}:${perm}`;
                  const currentScope: ScopeValue = grants[cellKey] ?? "off";
                  const isSaving = savingKey === cellKey;

                  return (
                    <li
                      key={perm}
                      className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5"
                    >
                      <div className="min-w-0 w-full flex-1 sm:w-auto sm:min-w-56">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-slate-900">{meta.label}</span>
                          <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
                            {perm}
                          </code>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">{meta.description}</p>
                      </div>

                      <div className="flex items-center gap-2">
                        {isSaving ? (
                          <Loader2
                            className="h-3.5 w-3.5 animate-spin text-slate-400"
                            aria-label="Saving"
                          />
                        ) : null}
                        <div
                          role="group"
                          aria-label={`${meta.label} scope`}
                          className="inline-flex overflow-hidden rounded-lg border border-slate-200 bg-slate-50 p-0.5"
                        >
                          {(
                            [
                              { value: "off", label: "Off" },
                              { value: "unit", label: "Unit" },
                              { value: "org", label: "Org" },
                            ] as const
                          ).map((option) => {
                            const selected = currentScope === option.value;
                            const activeStyle =
                              option.value === "org"
                                ? "bg-emerald-600 text-white shadow-xs"
                                : option.value === "unit"
                                  ? "bg-blue-600 text-white shadow-xs"
                                  : "bg-slate-800 text-white shadow-xs";

                            return (
                              <button
                                key={option.value}
                                type="button"
                                disabled={isSaving}
                                aria-pressed={selected}
                                onClick={() => void handleScopeChange(perm, option.value)}
                                className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition disabled:opacity-60 ${
                                  selected
                                    ? activeStyle
                                    : "text-slate-600 hover:bg-white hover:text-slate-900"
                                }`}
                              >
                                {option.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}
