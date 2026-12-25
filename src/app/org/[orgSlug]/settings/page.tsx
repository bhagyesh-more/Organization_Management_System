import { notFound } from "next/navigation";
import { loadOrgWorkspace } from "@/modules/organizations/context";
import { TaskStatusBadge } from "@/components/oms/task-badges";
import { TerminologySettingsForm } from "@/components/oms/terminology-form";
import {
  AddContributionCategoryForm,
  AddWorkflowStatusForm,
} from "@/components/oms/settings-config-client";
import { CreateRoleForm } from "@/components/oms/role-matrix-client";
import { toggleRolePermissionAction } from "@/modules/work/config-actions";
import { PERMISSION_KEYS } from "@/modules/rbac/permissions";

export default async function SettingsPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) notFound();

  const [{ data: roles }, { data: rolePerms }, { data: audits }, { data: categories }] = await Promise.all([
    ctx.supabase
      .from("roles")
      .select("id, key, name, is_admin")
      .eq("org_id", ctx.org.id)
      .order("name", { ascending: true }),
    ctx.supabase
      .from("role_permissions")
      .select("role_id, permission_key, scope")
      .eq("org_id", ctx.org.id),
    ctx.supabase
      .from("audit_logs")
      .select("id, action, entity_type, created_at, metadata")
      .eq("org_id", ctx.org.id)
      .order("created_at", { ascending: false })
      .limit(20),
    ctx.supabase
      .from("contribution_categories")
      .select("id, name, requires_evidence")
      .eq("org_id", ctx.org.id)
      .order("sort_order", { ascending: true }),
  ]);

  const grantSet = new Set(
    (rolePerms ?? []).map((rp) => `${rp.role_id}:${rp.permission_key}`)
  );
  const editableRoles = (roles ?? []).filter((r) => !r.is_admin);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
            Workspace Configuration
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">Settings</h1>
        </div>
        {ctx.isAdmin ? (
          <a
            href={`/api/orgs/${ctx.org.slug}/export`}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            Export org snapshot (JSON)
          </a>
        ) : null}
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Configured Terminology</h2>
          {ctx.isAdmin ? (
            <TerminologySettingsForm orgSlug={ctx.org.slug} terminology={ctx.terminology} />
          ) : (
            <dl className="mt-3 space-y-2 text-sm">
              {Object.entries(ctx.terminology).map(([key, value]) => (
                <div key={key} className="flex justify-between gap-2 border-b border-slate-100 pb-1.5">
                  <dt className="font-mono text-xs text-slate-500">{key}</dt>
                  <dd className="font-medium text-slate-900">{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Configured Roles</h2>
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {(roles ?? []).map((role) => (
              <li key={role.id} className="flex items-center justify-between py-2">
                <span className="font-medium text-slate-900">{role.name}</span>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-xs text-slate-600">
                  {role.is_admin ? "admin (all permissions)" : role.key}
                </span>
              </li>
            ))}
          </ul>
          {ctx.isAdmin ? <CreateRoleForm orgSlug={ctx.org.slug} /> : null}
        </section>
      </div>

      {ctx.isAdmin && editableRoles.length > 0 ? (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Role Permission Matrix</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Click any cell to grant or revoke a permission (changes are logged in the audit trail).
          </p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2 pr-4 font-medium">Permission</th>
                  {editableRoles.map((role) => (
                    <th key={role.id} className="px-2 py-2 text-center font-medium">
                      {role.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {PERMISSION_KEYS.map((perm) => (
                  <tr key={perm}>
                    <td className="py-1.5 pr-4 font-mono text-slate-700">{perm}</td>
                    {editableRoles.map((role) => {
                      const granted = grantSet.has(`${role.id}:${perm}`);
                      return (
                        <td key={role.id} className="px-2 py-1.5 text-center">
                          <form action={toggleRolePermissionAction}>
                            <input type="hidden" name="orgSlug" value={ctx.org.slug} />
                            <input type="hidden" name="roleId" value={role.id} />
                            <input type="hidden" name="permissionKey" value={perm} />
                            <input
                              type="hidden"
                              name="nextEnabled"
                              value={granted ? "false" : "true"}
                            />
                            <input type="hidden" name="scope" value="org" />
                            <button
                              type="submit"
                              className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition ${
                                granted
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                                  : "border-slate-200 bg-white text-slate-400 hover:bg-slate-50"
                              }`}
                            >
                              {granted ? "✓" : "—"}
                            </button>
                          </form>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-slate-900">Workflow Statuses & Gates</h2>
        <div className="mt-3 flex flex-wrap gap-3">
          {ctx.statuses.map((status) => (
            <div key={status.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <TaskStatusBadge label={status.label} colorHex={status.color_hex} />
              <p className="mt-2 font-mono text-[11px] text-slate-500">
                lifecycle: {status.lifecycle}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-600">
                {[
                  status.requires_reason ? "reason required" : null,
                  status.requires_evidence ? "evidence required" : null,
                ]
                  .filter(Boolean)
                  .join(" · ") || "no transition gate"}
              </p>
            </div>
          ))}
        </div>
        {ctx.isAdmin ? <AddWorkflowStatusForm orgSlug={ctx.org.slug} /> : null}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-slate-900">
          {ctx.terminology.contributionLabel} Categories
        </h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {(categories ?? []).map((cat) => (
            <span
              key={cat.id}
              className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700"
            >
              {cat.name}
              {cat.requires_evidence ? " · evidence" : ""}
            </span>
          ))}
        </div>
        {ctx.isAdmin ? <AddContributionCategoryForm orgSlug={ctx.org.slug} /> : null}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-slate-900">Audit Log (latest 20)</h2>
        {(audits ?? []).length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No audit records visible for your role.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2 pr-3 font-medium">Action</th>
                  <th className="py-2 pr-3 font-medium">Entity</th>
                  <th className="py-2 font-medium">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(audits ?? []).map((entry) => (
                  <tr key={entry.id}>
                    <td className="py-2 pr-3 font-mono text-slate-900">{entry.action}</td>
                    <td className="py-2 pr-3 text-slate-600">{entry.entity_type}</td>
                    <td className="py-2 text-slate-500">
                      {new Date(entry.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
