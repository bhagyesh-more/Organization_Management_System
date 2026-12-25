import type { PermissionKey, PermissionScope } from "@/modules/rbac/permissions";
import type { LifecycleCategory } from "@/modules/tasks/lifecycle";

export interface OrgTerminology {
  unitSingular: string;
  unitPlural: string;
  memberSingular: string;
  memberPlural: string;
  leadTitle: string;
  projectSingular: string;
  contributionLabel: string;
}

export interface TemplateRolePreset {
  key: string;
  name: string;
  isAdmin: boolean;
  permissions: Array<{ key: PermissionKey; scope: PermissionScope }>;
}

export interface TemplateStatusPreset {
  key: string;
  label: string;
  lifecycle: LifecycleCategory;
  colorHex: string;
  requiresReason: boolean;
  requiresEvidence: boolean;
  isDefault: boolean;
  isTerminal: boolean;
}

export interface OrgTemplatePack {
  key: "student_branch" | "ngo_field_team" | "research_lab" | "startup_team";
  name: string;
  description: string;
  terminology: OrgTerminology;
  defaultUnitTypes: string[];
  roles: TemplateRolePreset[];
  statuses: TemplateStatusPreset[];
  contributionCategories: Array<{ key: string; name: string; requiresEvidence: boolean }>;
}

const DEFAULT_LEAD_PERMS: Array<{ key: PermissionKey; scope: PermissionScope }> = [
  { key: "member.read", scope: "org" },
  { key: "project.read", scope: "org" },
  { key: "project.manage", scope: "unit" },
  { key: "task.create", scope: "unit" },
  { key: "task.assign", scope: "unit" },
  { key: "task.update_own", scope: "org" },
  { key: "task.review", scope: "unit" },
  { key: "doc.read", scope: "org" },
  { key: "doc.write", scope: "unit" },
  { key: "contribution.submit", scope: "org" },
  { key: "contribution.verify", scope: "unit" },
  { key: "handover.manage", scope: "unit" },
  { key: "report.read", scope: "unit" },
];

const DEFAULT_MEMBER_PERMS: Array<{ key: PermissionKey; scope: PermissionScope }> = [
  { key: "member.read", scope: "org" },
  { key: "project.read", scope: "org" },
  { key: "task.update_own", scope: "org" },
  { key: "doc.read", scope: "org" },
  { key: "contribution.submit", scope: "org" },
];

const STUDENT_EXCOM_PERMS: Array<{ key: PermissionKey; scope: PermissionScope }> =
  DEFAULT_LEAD_PERMS.map((perm) =>
    perm.key === "task.assign" ? { key: perm.key, scope: "org" } : perm
  );

export const ORG_TEMPLATE_PACKS: readonly OrgTemplatePack[] = [
  {
    key: "student_branch",
    name: "Student Branch / Club",
    description:
      "For college societies, technical chapters, and student committees managing events, projects, and annual handovers.",
    terminology: {
      unitSingular: "Committee",
      unitPlural: "Committees",
      memberSingular: "Member",
      memberPlural: "Members",
      leadTitle: "Executive Committee",
      projectSingular: "Initiative",
      contributionLabel: "Contribution Passport",
    },
    defaultUnitTypes: ["executive", "committee", "chapter"],
    roles: [
      { key: "org_manager", name: "Organization Manager", isAdmin: true, permissions: [] },
      {
        key: "executive_committee",
        name: "Executive Committee",
        isAdmin: false,
        permissions: STUDENT_EXCOM_PERMS,
      },
      { key: "member", name: "Member", isAdmin: false, permissions: DEFAULT_MEMBER_PERMS },
    ],
    statuses: [
      { key: "todo", label: "To Do", lifecycle: "backlog", colorHex: "#64748b", requiresReason: false, requiresEvidence: false, isDefault: true, isTerminal: false },
      { key: "assigned", label: "Assigned", lifecycle: "assigned", colorHex: "#0284c7", requiresReason: false, requiresEvidence: false, isDefault: false, isTerminal: false },
      { key: "in_progress", label: "In Progress", lifecycle: "in_progress", colorHex: "#2563eb", requiresReason: false, requiresEvidence: false, isDefault: false, isTerminal: false },
      { key: "on_hold", label: "On Hold", lifecycle: "blocked", colorHex: "#d97706", requiresReason: true, requiresEvidence: false, isDefault: false, isTerminal: false },
      { key: "under_review", label: "Under Review", lifecycle: "under_review", colorHex: "#7c3aed", requiresReason: false, requiresEvidence: true, isDefault: false, isTerminal: false },
      { key: "revision_required", label: "Revision Required", lifecycle: "revision_required", colorHex: "#ea580c", requiresReason: true, requiresEvidence: false, isDefault: false, isTerminal: false },
      { key: "completed", label: "Completed", lifecycle: "completed", colorHex: "#059669", requiresReason: false, requiresEvidence: true, isDefault: false, isTerminal: true },
      { key: "cancelled", label: "Cancelled", lifecycle: "cancelled", colorHex: "#475569", requiresReason: true, requiresEvidence: false, isDefault: false, isTerminal: true },
    ],
    contributionCategories: [
      { key: "event_org", name: "Event Organized", requiresEvidence: true },
      { key: "volunteer_hours", name: "Volunteer Hours", requiresEvidence: true },
      { key: "leadership", name: "Leadership Role", requiresEvidence: false },
      { key: "project_work", name: "Project Deliverable", requiresEvidence: true },
    ],
  },
  {
    key: "ngo_field_team",
    name: "NGO / Community Group",
    description:
      "For nonprofits coordinating volunteers, field drives, impact documentation, and verified donor/community reports.",
    terminology: {
      unitSingular: "Chapter",
      unitPlural: "Chapters",
      memberSingular: "Volunteer",
      memberPlural: "Volunteers",
      leadTitle: "Coordinator",
      projectSingular: "Campaign",
      contributionLabel: "Impact Record",
    },
    defaultUnitTypes: ["program", "chapter", "field_unit"],
    roles: [
      { key: "director", name: "Program Director", isAdmin: true, permissions: [] },
      { key: "coordinator", name: "Coordinator", isAdmin: false, permissions: DEFAULT_LEAD_PERMS },
      { key: "volunteer", name: "Volunteer", isAdmin: false, permissions: DEFAULT_MEMBER_PERMS },
    ],
    statuses: [
      { key: "planned", label: "Planned", lifecycle: "backlog", colorHex: "#64748b", requiresReason: false, requiresEvidence: false, isDefault: true, isTerminal: false },
      { key: "assigned", label: "Assigned", lifecycle: "assigned", colorHex: "#0284c7", requiresReason: false, requiresEvidence: false, isDefault: false, isTerminal: false },
      { key: "field_work", label: "Field Work", lifecycle: "in_progress", colorHex: "#2563eb", requiresReason: false, requiresEvidence: false, isDefault: false, isTerminal: false },
      { key: "report_submitted", label: "Report Submitted", lifecycle: "under_review", colorHex: "#7c3aed", requiresReason: false, requiresEvidence: true, isDefault: false, isTerminal: false },
      { key: "verified", label: "Verified", lifecycle: "completed", colorHex: "#059669", requiresReason: false, requiresEvidence: true, isDefault: false, isTerminal: true },
    ],
    contributionCategories: [
      { key: "field_drive", name: "Field Drive", requiresEvidence: true },
      { key: "beneficiary_support", name: "Community Support", requiresEvidence: true },
      { key: "impact_report", name: "Impact Report", requiresEvidence: true },
    ],
  },
  {
    key: "research_lab",
    name: "Research Group / Lab",
    description:
      "For academic labs tracking research milestones, reading groups, publications, datasets, and thesis handovers.",
    terminology: {
      unitSingular: "Working Group",
      unitPlural: "Working Groups",
      memberSingular: "Researcher",
      memberPlural: "Researchers",
      leadTitle: "Group Lead",
      projectSingular: "Study",
      contributionLabel: "Research Record",
    },
    defaultUnitTypes: ["lab", "track", "working_group"],
    roles: [
      { key: "pi", name: "Principal Investigator", isAdmin: true, permissions: [] },
      { key: "group_lead", name: "Working Group Lead", isAdmin: false, permissions: DEFAULT_LEAD_PERMS },
      { key: "researcher", name: "Researcher", isAdmin: false, permissions: DEFAULT_MEMBER_PERMS },
    ],
    statuses: [
      { key: "scoped", label: "Scoped", lifecycle: "backlog", colorHex: "#64748b", requiresReason: false, requiresEvidence: false, isDefault: true, isTerminal: false },
      { key: "active", label: "Active", lifecycle: "in_progress", colorHex: "#2563eb", requiresReason: false, requiresEvidence: false, isDefault: false, isTerminal: false },
      { key: "peer_review", label: "Peer Review", lifecycle: "under_review", colorHex: "#7c3aed", requiresReason: false, requiresEvidence: true, isDefault: false, isTerminal: false },
      { key: "published", label: "Published / Done", lifecycle: "completed", colorHex: "#059669", requiresReason: false, requiresEvidence: true, isDefault: false, isTerminal: true },
    ],
    contributionCategories: [
      { key: "publication", name: "Publication / Preprint", requiresEvidence: true },
      { key: "experiment", name: "Experiment / Benchmark", requiresEvidence: true },
      { key: "mentorship", name: "Lab Mentorship", requiresEvidence: false },
    ],
  },
  {
    key: "startup_team",
    name: "Startup / Small Team",
    description:
      "For lean teams aligning internal initiatives, documentation, decisions, and cross-functional handoffs.",
    terminology: {
      unitSingular: "Team",
      unitPlural: "Teams",
      memberSingular: "Teammate",
      memberPlural: "Teammates",
      leadTitle: "Team Lead",
      projectSingular: "Project",
      contributionLabel: "Work Log",
    },
    defaultUnitTypes: ["department", "team", "squad"],
    roles: [
      { key: "owner", name: "Founder / Admin", isAdmin: true, permissions: [] },
      { key: "team_lead", name: "Team Lead", isAdmin: false, permissions: DEFAULT_LEAD_PERMS },
      { key: "teammate", name: "Teammate", isAdmin: false, permissions: DEFAULT_MEMBER_PERMS },
    ],
    statuses: [
      { key: "backlog", label: "Backlog", lifecycle: "backlog", colorHex: "#64748b", requiresReason: false, requiresEvidence: false, isDefault: true, isTerminal: false },
      { key: "in_progress", label: "In Progress", lifecycle: "in_progress", colorHex: "#2563eb", requiresReason: false, requiresEvidence: false, isDefault: false, isTerminal: false },
      { key: "blocked", label: "Blocked", lifecycle: "blocked", colorHex: "#d97706", requiresReason: true, requiresEvidence: false, isDefault: false, isTerminal: false },
      { key: "review", label: "In Review", lifecycle: "under_review", colorHex: "#7c3aed", requiresReason: false, requiresEvidence: false, isDefault: false, isTerminal: false },
      { key: "shipped", label: "Done", lifecycle: "completed", colorHex: "#059669", requiresReason: false, requiresEvidence: false, isDefault: false, isTerminal: true },
    ],
    contributionCategories: [
      { key: "delivery", name: "Feature / Delivery", requiresEvidence: true },
      { key: "ops", name: "Operations & Support", requiresEvidence: false },
      { key: "documentation", name: "Documentation", requiresEvidence: true },
    ],
  },
];

export function getTemplatePack(key: OrgTemplatePack["key"]): OrgTemplatePack | undefined {
  return ORG_TEMPLATE_PACKS.find((pack) => pack.key === key);
}
