export const PERMISSION_KEYS = [
  "org.manage",
  "org.export",
  "unit.manage",
  "member.read",
  "member.invite",
  "member.manage",
  "role.manage",
  "workflow.manage",
  "project.read",
  "project.manage",
  "task.create",
  "task.assign",
  "task.update_own",
  "task.review",
  "doc.read",
  "doc.write",
  "doc.read_restricted",
  "decision.approve",
  "contribution.submit",
  "contribution.verify",
  "handover.manage",
  "handover.signoff",
  "report.read",
  "publish.approve",
  "audit.read",
] as const;

export type PermissionKey = (typeof PERMISSION_KEYS)[number];
export type PermissionScope = "org" | "unit";

export interface RoleGrant {
  roleId: string;
  isAdmin: boolean;
  unitId: string | null;
  permissions: Array<{
    key: PermissionKey;
    scope: PermissionScope;
  }>;
}

export interface MembershipAuthContext {
  orgId: string;
  status: "invited" | "active" | "alumni" | "suspended";
  grants: RoleGrant[];
}

/**
 * Mirrors PostgreSQL `has_org_permission(target_org_id, perm_key, target_unit_id)`.
 * Only active memberships receive permissions; alumni/suspended keep zero write access.
 */
export function hasPermission(
  context: MembershipAuthContext,
  requiredOrgId: string,
  permissionKey: PermissionKey,
  targetUnitId: string | null = null
): boolean {
  if (context.orgId !== requiredOrgId || context.status !== "active") {
    return false;
  }

  return context.grants.some((grant) => {
    if (grant.isAdmin) return true;

    return grant.permissions.some((perm) => {
      if (perm.key !== permissionKey) return false;
      if (perm.scope === "org") return true;
      if (!targetUnitId) return false;
      return grant.unitId === null || grant.unitId === targetUnitId;
    });
  });
}
