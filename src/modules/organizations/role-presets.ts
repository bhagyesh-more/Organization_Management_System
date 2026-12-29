import type { PermissionKey, PermissionScope } from "@/modules/rbac/permissions";

export interface RolePresetDefinition {
  key: string;
  name: string;
  description: string;
  permissions: Array<{ key: PermissionKey; scope: PermissionScope }>;
}

export const ROLE_PRESETS: readonly RolePresetDefinition[] = [
  {
    key: "executive_committee",
    name: "Executive Committee",
    description: "Can assign tasks across all chapters/teams, review deliverables, and manage projects.",
    permissions: [
      { key: "member.read", scope: "org" },
      { key: "project.read", scope: "org" },
      { key: "project.manage", scope: "unit" },
      { key: "task.create", scope: "org" },
      { key: "task.assign", scope: "org" },
      { key: "task.update_own", scope: "org" },
      { key: "task.review", scope: "org" },
      { key: "doc.read", scope: "org" },
      { key: "doc.write", scope: "org" },
      { key: "contribution.submit", scope: "org" },
      { key: "contribution.verify", scope: "org" },
      { key: "handover.manage", scope: "org" },
      { key: "report.read", scope: "org" },
      { key: "chat.read", scope: "org" },
      { key: "chat.send", scope: "org" },
      { key: "chat.create_group", scope: "org" },
      { key: "chat.moderate", scope: "org" },
    ],
  },
  {
    key: "chapter_lead",
    name: "Chapter / Team Lead",
    description: "Manages projects, tasks, reviews, and handovers inside their assigned chapter/team only.",
    permissions: [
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
      { key: "chat.read", scope: "org" },
      { key: "chat.send", scope: "org" },
      { key: "chat.create_group", scope: "org" },
      { key: "chat.moderate", scope: "unit" },
    ],
  },
  {
    key: "secretary",
    name: "Secretary / Records",
    description: "Maintains meeting minutes, decisions, announcements, and annual handover packets.",
    permissions: [
      { key: "member.read", scope: "org" },
      { key: "project.read", scope: "org" },
      { key: "task.update_own", scope: "org" },
      { key: "doc.read", scope: "org" },
      { key: "doc.write", scope: "org" },
      { key: "decision.approve", scope: "org" },
      { key: "handover.manage", scope: "org" },
      { key: "handover.signoff", scope: "org" },
      { key: "contribution.submit", scope: "org" },
      { key: "report.read", scope: "org" },
      { key: "chat.read", scope: "org" },
      { key: "chat.send", scope: "org" },
      { key: "chat.create_group", scope: "org" },
      { key: "chat.moderate", scope: "org" },
    ],
  },
  {
    key: "event_coordinator",
    name: "Event Coordinator",
    description: "Plans events, manages unit tasks, submits impact evidence, and prepares public items.",
    permissions: [
      { key: "member.read", scope: "org" },
      { key: "project.read", scope: "org" },
      { key: "project.manage", scope: "unit" },
      { key: "task.create", scope: "unit" },
      { key: "task.assign", scope: "unit" },
      { key: "task.update_own", scope: "org" },
      { key: "doc.read", scope: "org" },
      { key: "doc.write", scope: "unit" },
      { key: "contribution.submit", scope: "org" },
      { key: "publish.approve", scope: "unit" },
      { key: "report.read", scope: "unit" },
      { key: "chat.read", scope: "org" },
      { key: "chat.send", scope: "org" },
      { key: "chat.create_group", scope: "org" },
    ],
  },
  {
    key: "member",
    name: "Member / Volunteer",
    description: "Standard active member — updates own tasks, reads shared memory, submits contributions.",
    permissions: [
      { key: "member.read", scope: "org" },
      { key: "project.read", scope: "org" },
      { key: "task.update_own", scope: "org" },
      { key: "doc.read", scope: "org" },
      { key: "contribution.submit", scope: "org" },
      { key: "chat.read", scope: "org" },
      { key: "chat.send", scope: "org" },
      { key: "chat.create_group", scope: "org" },
    ],
  },
  {
    key: "auditor",
    name: "Auditor / Viewer",
    description: "Read-only oversight access across projects, docs, reports, and the audit log.",
    permissions: [
      { key: "member.read", scope: "org" },
      { key: "project.read", scope: "org" },
      { key: "doc.read", scope: "org" },
      { key: "report.read", scope: "org" },
      { key: "audit.read", scope: "org" },
      { key: "chat.read", scope: "org" },
    ],
  },
];

export function getRolePreset(key: string): RolePresetDefinition | undefined {
  return ROLE_PRESETS.find((preset) => preset.key === key);
}
