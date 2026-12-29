import { notFound } from "next/navigation";
import { loadOrgWorkspace } from "@/modules/organizations/context";
import { canRemoveAdminAssignment, canRemoveMember } from "@/modules/organizations/governance";
import {
  AssignRoleForm,
  InviteMemberForm,
  MemberStatusSelect,
  RemoveMemberButton,
  RemoveRoleButton,
  ResendInviteButton,
  RevokeInviteButton,
  TransferManagerForm,
} from "@/components/oms/member-controls";

const AVAILABILITY_BADGE: Record<string, string> = {
  available: "bg-emerald-50 text-emerald-800 border-emerald-200",
  balanced: "bg-sky-50 text-sky-800 border-sky-200",
  stretched: "bg-amber-50 text-amber-800 border-amber-200",
  unavailable: "bg-slate-100 text-slate-700 border-slate-200",
};

export default async function MembersPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) notFound();

  const [
    { data: memberships },
    { data: roles },
    { data: assignments },
    { data: canInvite },
    { data: canManage },
  ] = await Promise.all([
    ctx.supabase
      .from("org_memberships")
      .select("id, user_id, title, status, availability, joined_at")
      .eq("org_id", ctx.org.id)
      .order("joined_at", { ascending: true }),
    ctx.supabase
      .from("roles")
      .select("id, name, is_admin")
      .eq("org_id", ctx.org.id)
      .order("name", { ascending: true }),
    ctx.supabase
      .from("member_role_assignments")
      .select("id, membership_id, role_id, unit_id")
      .eq("org_id", ctx.org.id),
    ctx.supabase.rpc("has_org_permission", {
      target_org_id: ctx.org.id,
      perm_key: "member.invite",
    }),
    ctx.supabase.rpc("has_org_permission", {
      target_org_id: ctx.org.id,
      perm_key: "member.manage",
    }),
  ]);

  const [{ data: profiles }, { data: pendingInvites }] = await Promise.all([
    (memberships ?? []).length > 0
      ? ctx.supabase
          .from("profiles")
          .select("id, full_name, email")
          .in(
            "id",
            (memberships ?? []).map((m) => m.user_id)
          )
      : Promise.resolve({ data: [] as Array<{ id: string; full_name: string; email: string }> }),
    canInvite
      ? ctx.supabase
          .from("org_invitations")
          .select("id, email, role_id, unit_id, expires_at, delivery_status, last_sent_at")
          .eq("org_id", ctx.org.id)
          .is("accepted_at", null)
          .is("revoked_at", null)
          .order("created_at", { ascending: false })
      : Promise.resolve({
          data: [] as Array<{
            id: string;
            email: string;
            role_id: string;
            unit_id: string | null;
            expires_at: string;
            delivery_status: string;
            last_sent_at: string | null;
          }>,
        }),
  ]);

  const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));
  const roleMap = new Map((roles ?? []).map((r) => [r.id, r]));
  const unitMap = new Map(ctx.units.map((u) => [u.id, u]));
  const activeMembershipIds = new Set(
    (memberships ?? []).filter((m) => m.status === "active").map((m) => m.id)
  );

  const assignmentsByMember = new Map<
    string,
    Array<{ id: string; role_id: string; unit_id: string | null }>
  >();
  let totalActiveAdminAssignments = 0;
  const activeAdminMemberIds = new Set<string>();

  for (const row of assignments ?? []) {
    const list = assignmentsByMember.get(row.membership_id) ?? [];
    list.push(row);
    assignmentsByMember.set(row.membership_id, list);

    const role = roleMap.get(row.role_id);
    if (role?.is_admin && activeMembershipIds.has(row.membership_id)) {
      totalActiveAdminAssignments += 1;
      activeAdminMemberIds.add(row.membership_id);
    }
  }

  const activeMemberOptions = (memberships ?? [])
    .filter((m) => m.status === "active")
    .map((m) => {
      const profile = profileMap.get(m.user_id);
      return {
        membershipId: m.id,
        label: profile?.full_name
          ? `${profile.full_name} (${profile.email})`
          : (profile?.email ?? "Member"),
      };
    });

  const transferCandidates = activeMemberOptions.filter(
    (opt) => opt.membershipId !== ctx.membership.id
  );

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
          People Directory
        </p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">
          {ctx.terminology.memberPlural}
        </h1>
      </header>

      {canInvite ? (
        <InviteMemberForm
          orgSlug={ctx.org.slug}
          unitLabel={ctx.terminology.unitSingular}
          roles={(roles ?? []).map((r) => ({ id: r.id, name: r.name }))}
          units={ctx.units.map((u) => ({ id: u.id, name: u.name }))}
        />
      ) : null}

      {canManage ? (
        <AssignRoleForm
          orgSlug={ctx.org.slug}
          unitLabel={ctx.terminology.unitSingular}
          members={activeMemberOptions}
          roles={(roles ?? []).map((r) => ({ id: r.id, name: r.name }))}
          units={ctx.units.map((u) => ({ id: u.id, name: u.name }))}
        />
      ) : null}

      {ctx.isAdmin && transferCandidates.length > 0 ? (
        <TransferManagerForm orgSlug={ctx.org.slug} candidates={transferCandidates} />
      ) : null}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">{ctx.terminology.memberSingular}</th>
              <th className="px-4 py-3 font-medium">Roles &amp; scope</th>
              <th className="px-4 py-3 font-medium">Lifecycle</th>
              <th className="px-4 py-3 font-medium">Availability</th>
              <th className="px-4 py-3 font-medium">Joined</th>
              {canManage ? <th className="px-4 py-3 text-right font-medium">Actions</th> : null}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(memberships ?? []).map((m) => {
              const profile = profileMap.get(m.user_id);
              const badge = AVAILABILITY_BADGE[m.availability] ?? AVAILABILITY_BADGE.balanced;
              const memberRoles = assignmentsByMember.get(m.id) ?? [];
              const displayName = profile?.full_name || profile?.email || "Member";
              const memberRemoveGuard = canRemoveMember({
                isSelf: m.user_id === ctx.user.id,
                targetIsActiveAdmin: m.status === "active" && activeAdminMemberIds.has(m.id),
                totalActiveAdminMembers: activeAdminMemberIds.size,
              });
              return (
                <tr key={m.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">
                      {profile?.full_name || "Member"}
                    </p>
                    <p className="text-xs text-slate-500">{profile?.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    {memberRoles.length === 0 ? (
                      <span className="text-xs text-slate-400">No role assigned</span>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {memberRoles.map((assignment) => {
                          const role = roleMap.get(assignment.role_id);
                          const unit = assignment.unit_id
                            ? unitMap.get(assignment.unit_id)
                            : null;
                          const label = `${role?.name ?? "Role"} · ${unit?.name ?? "All / Org-wide"}`;
                          const removeGuard = canRemoveAdminAssignment({
                            assignmentIsAdmin: Boolean(role?.is_admin),
                            totalActiveAdminAssignments,
                          });
                          return (
                            <span
                              key={assignment.id}
                              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                                role?.is_admin
                                  ? "border-amber-200 bg-amber-50 text-amber-900"
                                  : "border-slate-200 bg-slate-50 text-slate-700"
                              }`}
                            >
                              {label}
                              {canManage ? (
                                <RemoveRoleButton
                                  orgSlug={ctx.org.slug}
                                  assignmentId={assignment.id}
                                  label={label}
                                  disabled={!removeGuard.allowed}
                                  disabledReason={removeGuard.reason}
                                />
                              ) : null}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 capitalize text-slate-700">
                    {canManage ? (
                      <MemberStatusSelect
                        orgSlug={ctx.org.slug}
                        membershipId={m.id}
                        currentStatus={m.status}
                        memberName={displayName}
                        disabled={!memberRemoveGuard.allowed && m.status === "active"}
                        disabledReason={memberRemoveGuard.reason}
                      />
                    ) : (
                      m.status
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${badge}`}
                    >
                      {m.availability}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {m.joined_at.slice(0, 10)}
                  </td>
                  {canManage ? (
                    <td className="px-4 py-3 text-right">
                      <RemoveMemberButton
                        orgSlug={ctx.org.slug}
                        orgName={ctx.org.name}
                        membershipId={m.id}
                        memberName={displayName}
                        disabled={!memberRemoveGuard.allowed}
                        disabledReason={memberRemoveGuard.reason}
                      />
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {canInvite && (pendingInvites ?? []).length > 0 ? (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Pending Invitations</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2 pr-3 font-medium">Email</th>
                  <th className="py-2 pr-3 font-medium">Role</th>
                  <th className="py-2 pr-3 font-medium">Scope</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 pr-3 font-medium">Expires</th>
                  <th className="py-2 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(pendingInvites ?? []).map((inv) => {
                  const role = roleMap.get(inv.role_id);
                  const unit = inv.unit_id ? unitMap.get(inv.unit_id) : null;
                  const isExpired = new Date(inv.expires_at).getTime() <= Date.now();
                  return (
                    <tr key={inv.id}>
                      <td className="py-2 pr-3 font-medium text-slate-900">{inv.email}</td>
                      <td className="py-2 pr-3 text-slate-700">{role?.name ?? "Role"}</td>
                      <td className="py-2 pr-3 text-slate-600">
                        {unit?.name ?? "All / Org-wide"}
                      </td>
                      <td className="py-2 pr-3">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-medium ${
                            isExpired
                              ? "bg-red-50 text-red-700"
                              : inv.delivery_status === "sent"
                                ? "bg-emerald-50 text-emerald-700"
                                : inv.delivery_status === "failed"
                                  ? "bg-red-50 text-red-700"
                                  : "bg-amber-50 text-amber-800"
                          }`}
                        >
                          {isExpired
                            ? "Expired"
                            : inv.delivery_status === "sent"
                              ? "Email sent"
                              : inv.delivery_status === "failed"
                                ? "Email failed"
                                : "Manual share"}
                        </span>
                      </td>
                      <td className="py-2 pr-3 text-slate-500">{inv.expires_at.slice(0, 10)}</td>
                      <td className="py-2 text-right">
                        <div className="inline-flex items-start justify-end gap-2">
                          <ResendInviteButton
                            orgSlug={ctx.org.slug}
                            invitationId={inv.id}
                            email={inv.email}
                          />
                          <RevokeInviteButton
                            orgSlug={ctx.org.slug}
                            invitationId={inv.id}
                            email={inv.email}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
