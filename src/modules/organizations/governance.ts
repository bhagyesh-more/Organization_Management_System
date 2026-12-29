const SIMPLE_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function parseEmailList(raw: string): {
  emails: string[];
  invalid: string[];
} {
  const tokens = raw
    .split(/[\s,;]+/)
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);

  const seen = new Set<string>();
  const emails: string[] = [];
  const invalid: string[] = [];

  for (const token of tokens) {
    if (seen.has(token)) continue;
    seen.add(token);
    if (SIMPLE_EMAIL_RE.test(token)) {
      emails.push(token);
    } else {
      invalid.push(token);
    }
  }

  return { emails, invalid };
}

/**
 * Optional platform-level gate for creating new organizations.
 * Blank / unset allowlist keeps org creation open during dev/pilot.
 */
export function canCreateOrganization(
  userEmail: string | null | undefined,
  allowlistEnv: string | undefined = process.env.PLATFORM_ADMIN_EMAILS
): boolean {
  const raw = (allowlistEnv ?? "").trim();
  if (!raw) return true;

  if (!userEmail) return false;
  const normalizedUser = userEmail.trim().toLowerCase();
  const allowed = raw
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);

  if (allowed.length === 0) return true;
  return allowed.includes(normalizedUser);
}

export function canRemoveAdminAssignment(params: {
  totalActiveAdminAssignments: number;
  assignmentIsAdmin: boolean;
}): { allowed: boolean; reason?: string } {
  if (params.assignmentIsAdmin && params.totalActiveAdminAssignments <= 1) {
    return {
      allowed: false,
      reason:
        "Cannot remove the last active Organization Manager assignment. Assign another manager first.",
    };
  }
  return { allowed: true };
}

export function canDeleteRole(params: {
  isSystem: boolean;
  isAdmin: boolean;
  assignmentCount: number;
  totalAdminRoles: number;
}): { allowed: boolean; reason?: string } {
  if (params.isSystem) {
    return { allowed: false, reason: "System roles cannot be deleted." };
  }
  if (params.isAdmin) {
    return {
      allowed: false,
      reason:
        params.totalAdminRoles <= 1
          ? "Cannot delete the last admin/manager role."
          : "Admin/manager roles cannot be deleted from this screen.",
    };
  }
  if (params.assignmentCount > 0) {
    return {
      allowed: false,
      reason: `Role is still assigned to ${params.assignmentCount} member assignment${params.assignmentCount === 1 ? "" : "s"}. Remove those assignments first.`,
    };
  }
  return { allowed: true };
}

export function canRemoveMember(params: {
  isSelf: boolean;
  targetIsActiveAdmin: boolean;
  totalActiveAdminMembers: number;
}): { allowed: boolean; reason?: string } {
  if (params.isSelf) {
    return {
      allowed: false,
      reason:
        "You cannot remove or deactivate yourself. Use Transfer Organization Manager to step down instead.",
    };
  }
  if (params.targetIsActiveAdmin && params.totalActiveAdminMembers <= 1) {
    return {
      allowed: false,
      reason:
        "Cannot remove or deactivate the last active Organization Manager. Promote another manager first.",
    };
  }
  return { allowed: true };
}
