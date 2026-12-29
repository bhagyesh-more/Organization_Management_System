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
  "chat.read",
  "chat.send",
  "chat.create_group",
  "chat.moderate",
] as const;

export type PermissionKey = (typeof PERMISSION_KEYS)[number];
export type PermissionScope = "org" | "unit";

export interface PermissionMeta {
  label: string;
  description: string;
  category:
    | "Organization"
    | "Members & Roles"
    | "Work & Tasks"
    | "Memory & Decisions"
    | "Contributions & Handovers"
    | "Reports, Publishing & Audit"
    | "Communication & Chat";
}

export const PERMISSION_META: Record<PermissionKey, PermissionMeta> = {
  "org.manage": {
    label: "Manage organization",
    description: "Update workspace name, branding, terminology, and core settings.",
    category: "Organization",
  },
  "org.export": {
    label: "Export workspace snapshot",
    description: "Download full organization JSON backups.",
    category: "Organization",
  },
  "unit.manage": {
    label: "Manage chapters & teams",
    description: "Create, organize, and archive chapters, committees, and sub-teams.",
    category: "Organization",
  },
  "workflow.manage": {
    label: "Manage workflow statuses",
    description: "Add or configure task workflow stages and transition gates.",
    category: "Organization",
  },
  "member.read": {
    label: "View member directory",
    description: "See active members, roles, and availability status.",
    category: "Members & Roles",
  },
  "member.invite": {
    label: "Invite members",
    description: "Generate single-use invite links and revoke pending invitations.",
    category: "Members & Roles",
  },
  "member.manage": {
    label: "Assign & remove member roles",
    description: "Change role and chapter assignments for existing members.",
    category: "Members & Roles",
  },
  "role.manage": {
    label: "Manage roles & permissions",
    description: "Create/delete custom roles and edit role permissions.",
    category: "Members & Roles",
  },
  "project.read": {
    label: "View projects / initiatives",
    description: "Browse projects and milestones across the workspace.",
    category: "Work & Tasks",
  },
  "project.manage": {
    label: "Manage projects / initiatives",
    description: "Create and edit projects and project milestones.",
    category: "Work & Tasks",
  },
  "task.create": {
    label: "Create tasks",
    description: "Open new tasks in projects, chapters, or committees.",
    category: "Work & Tasks",
  },
  "task.assign": {
    label: "Assign tasks to members",
    description: "Assign or reassign tasks (use Org for all chapters, Unit for own chapter).",
    category: "Work & Tasks",
  },
  "task.update_own": {
    label: "Update own tasks",
    description: "Move assigned tasks, add comments, and upload work evidence.",
    category: "Work & Tasks",
  },
  "task.review": {
    label: "Review & approve tasks",
    description: "Verify completed work, request revisions, or approve closure.",
    category: "Work & Tasks",
  },
  "doc.read": {
    label: "Read shared memory docs",
    description: "Search and read organization documents and decisions.",
    category: "Memory & Decisions",
  },
  "doc.write": {
    label: "Create & edit docs",
    description: "Publish meeting minutes, guides, SOPs, and decision logs.",
    category: "Memory & Decisions",
  },
  "doc.read_restricted": {
    label: "Read restricted docs",
    description: "Access leadership-only or restricted internal documents.",
    category: "Memory & Decisions",
  },
  "decision.approve": {
    label: "Approve decisions (ADRs)",
    description: "Finalize or supersede official decision records.",
    category: "Memory & Decisions",
  },
  "contribution.submit": {
    label: "Submit contributions",
    description: "Log events, volunteer hours, and deliverables for verification.",
    category: "Contributions & Handovers",
  },
  "contribution.verify": {
    label: "Verify contributions",
    description: "Approve or reject submitted contribution records.",
    category: "Contributions & Handovers",
  },
  "handover.manage": {
    label: "Manage handovers",
    description: "Create handover checklists and assign transition items.",
    category: "Contributions & Handovers",
  },
  "handover.signoff": {
    label: "Sign off handovers",
    description: "Complete formal outgoing/incoming handover sign-off.",
    category: "Contributions & Handovers",
  },
  "report.read": {
    label: "View reports & workload",
    description: "Inspect team workload balance and operational summaries.",
    category: "Reports, Publishing & Audit",
  },
  "publish.approve": {
    label: "Approve public publishing",
    description: "Publish approved announcements, events, and achievements externally.",
    category: "Reports, Publishing & Audit",
  },
  "audit.read": {
    label: "View audit log",
    description: "Read the organization's append-only security and activity trail.",
    category: "Reports, Publishing & Audit",
  },
  "chat.read": {
    label: "Read chat channels",
    description: "View organization, unit, project, group, and direct message channels.",
    category: "Communication & Chat",
  },
  "chat.send": {
    label: "Send chat messages",
    description: "Post messages, replies, reactions, polls, and attachments in allowed channels.",
    category: "Communication & Chat",
  },
  "chat.create_group": {
    label: "Create group chats",
    description: "Start custom private group conversations with organization members.",
    category: "Communication & Chat",
  },
  "chat.moderate": {
    label: "Moderate chat channels",
    description: "Post in read-only notice channels, pin/remove non-DM messages, and manage channel locks.",
    category: "Communication & Chat",
  },
};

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
