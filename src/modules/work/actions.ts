"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { loadOrgWorkspace } from "@/modules/organizations/context";
import { validateStatusTransition, type LifecycleCategory } from "@/modules/tasks/lifecycle";

export interface WorkActionState {
  error?: string;
  success?: string;
}

const createUnitSchema = z.object({
  orgSlug: z.string().min(1),
  name: z.string().trim().min(2).max(100),
  unitType: z.string().trim().min(2).max(40).default("team"),
  parentUnitId: z.string().uuid().optional().or(z.literal("")),
  description: z.string().trim().max(300).optional(),
});

const createProjectSchema = z.object({
  orgSlug: z.string().min(1),
  title: z.string().trim().min(2).max(140),
  summary: z.string().trim().max(500).optional(),
  unitId: z.string().uuid().optional().or(z.literal("")),
  targetEndAt: z.string().optional().or(z.literal("")),
});

const createTaskSchema = z.object({
  orgSlug: z.string().min(1),
  title: z.string().trim().min(2).max(180),
  description: z.string().trim().max(1000).optional(),
  priority: z.enum(["critical", "high", "medium", "low"]).default("medium"),
  statusId: z.string().uuid(),
  projectId: z.string().uuid().optional().or(z.literal("")),
  unitId: z.string().uuid().optional().or(z.literal("")),
  dueAt: z.string().optional().or(z.literal("")),
  assigneeMembershipId: z.string().uuid().optional().or(z.literal("")),
});

const transitionSchema = z.object({
  orgSlug: z.string().min(1),
  taskId: z.string().uuid(),
  toStatusId: z.string().uuid(),
  reason: z.string().trim().optional(),
  evidenceUrl: z.string().trim().optional(),
  evidenceSummary: z.string().trim().optional(),
});

function toSlug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export async function createUnitAction(
  _prev: WorkActionState,
  formData: FormData
): Promise<WorkActionState> {
  const parsed = createUnitSchema.safeParse({
    orgSlug: formData.get("orgSlug"),
    name: formData.get("name"),
    unitType: formData.get("unitType") || "team",
    parentUnitId: formData.get("parentUnitId") || "",
    description: formData.get("description") || undefined,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid unit details." };
  }

  const ctx = await loadOrgWorkspace(parsed.data.orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  const parentUnitId = parsed.data.parentUnitId || null;
  if (parentUnitId && !ctx.units.some((u) => u.id === parentUnitId)) {
    return { error: "Selected parent group does not belong to this workspace." };
  }

  const slug = toSlug(parsed.data.name) || `unit-${Date.now()}`;
  const { error } = await ctx.supabase.from("org_units").insert({
    org_id: ctx.org.id,
    parent_unit_id: parentUnitId,
    name: parsed.data.name,
    slug,
    unit_type: parsed.data.unitType,
    description: parsed.data.description ?? null,
  });

  if (error) return { error: error.message };

  await ctx.supabase.from("audit_logs").insert({
    org_id: ctx.org.id,
    actor_user_id: ctx.user.id,
    action: "unit.created",
    entity_type: "org_unit",
    metadata: {
      name: parsed.data.name,
      unit_type: parsed.data.unitType,
      parent_unit_id: parentUnitId,
    },
  });

  revalidatePath(`/org/${ctx.org.slug}/units`);
  revalidatePath(`/org/${ctx.org.slug}/dashboard`);
  return { success: `${ctx.terminology.unitSingular} created.` };
}

export async function createProjectAction(
  _prev: WorkActionState,
  formData: FormData
): Promise<WorkActionState> {
  const parsed = createProjectSchema.safeParse({
    orgSlug: formData.get("orgSlug"),
    title: formData.get("title"),
    summary: formData.get("summary") || undefined,
    unitId: formData.get("unitId") || "",
    targetEndAt: formData.get("targetEndAt") || "",
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid project details." };
  }

  const ctx = await loadOrgWorkspace(parsed.data.orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  const { error } = await ctx.supabase.from("projects").insert({
    org_id: ctx.org.id,
    title: parsed.data.title,
    summary: parsed.data.summary ?? null,
    unit_id: parsed.data.unitId || null,
    owner_membership_id: ctx.membership.id,
    target_end_at: parsed.data.targetEndAt
      ? new Date(`${parsed.data.targetEndAt}T18:00:00Z`).toISOString()
      : null,
  });

  if (error) return { error: error.message };

  revalidatePath(`/org/${ctx.org.slug}/projects`);
  revalidatePath(`/org/${ctx.org.slug}/dashboard`);
  return { success: `${ctx.terminology.projectSingular} created.` };
}

export async function createTaskAction(
  _prev: WorkActionState,
  formData: FormData
): Promise<WorkActionState> {
  const parsed = createTaskSchema.safeParse({
    orgSlug: formData.get("orgSlug"),
    title: formData.get("title"),
    description: formData.get("description") || undefined,
    priority: formData.get("priority") || "medium",
    statusId: formData.get("statusId"),
    projectId: formData.get("projectId") || "",
    unitId: formData.get("unitId") || "",
    dueAt: formData.get("dueAt") || "",
    assigneeMembershipId: formData.get("assigneeMembershipId") || "",
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid task details." };
  }

  const ctx = await loadOrgWorkspace(parsed.data.orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  const { data: created, error } = await ctx.supabase
    .from("tasks")
    .insert({
      org_id: ctx.org.id,
      title: parsed.data.title,
      description: parsed.data.description ?? null,
      priority: parsed.data.priority,
      status_id: parsed.data.statusId,
      project_id: parsed.data.projectId || null,
      unit_id: parsed.data.unitId || null,
      created_by_membership_id: ctx.membership.id,
      due_at: parsed.data.dueAt ? new Date(`${parsed.data.dueAt}T18:00:00Z`).toISOString() : null,
    })
    .select("id")
    .single();

  if (error || !created) return { error: error?.message ?? "Could not create task." };

  await ctx.supabase.from("task_status_history").insert({
    org_id: ctx.org.id,
    task_id: created.id,
    from_status_id: null,
    to_status_id: parsed.data.statusId,
    changed_by_user_id: ctx.user.id,
    reason: "Task created",
  });

  if (parsed.data.assigneeMembershipId) {
    const { data: canAssign } = await ctx.supabase.rpc("has_org_permission", {
      target_org_id: ctx.org.id,
      perm_key: "task.assign",
      target_unit_id: parsed.data.unitId || undefined,
    });
    if (canAssign) {
      await ctx.supabase.from("task_assignees").insert({
        org_id: ctx.org.id,
        task_id: created.id,
        membership_id: parsed.data.assigneeMembershipId,
      });
    }
  }

  revalidatePath(`/org/${ctx.org.slug}/tasks`);
  revalidatePath(`/org/${ctx.org.slug}/my-work`);
  revalidatePath(`/org/${ctx.org.slug}/dashboard`);
  return { success: parsed.data.assigneeMembershipId ? "Task created and assigned." : "Task created." };
}

export async function transitionTaskStatusAction(
  _prev: WorkActionState,
  formData: FormData
): Promise<WorkActionState> {
  const parsed = transitionSchema.safeParse({
    orgSlug: formData.get("orgSlug"),
    taskId: formData.get("taskId"),
    toStatusId: formData.get("toStatusId"),
    reason: formData.get("reason") || undefined,
    evidenceUrl: formData.get("evidenceUrl") || "",
    evidenceSummary: formData.get("evidenceSummary") || undefined,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid status transition." };
  }

  const ctx = await loadOrgWorkspace(parsed.data.orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  const { data: task } = await ctx.supabase
    .from("tasks")
    .select("id, status_id")
    .eq("org_id", ctx.org.id)
    .eq("id", parsed.data.taskId)
    .single();

  if (!task) return { error: "Task not found." };

  const targetRow = ctx.statuses.find((s) => s.id === parsed.data.toStatusId);
  if (!targetRow) return { error: "Target status not found in this organization." };

  const validation = validateStatusTransition(
    {
      id: targetRow.id,
      key: targetRow.key,
      label: targetRow.label,
      lifecycle: targetRow.lifecycle as LifecycleCategory,
      colorHex: targetRow.color_hex,
      requiresReason: targetRow.requires_reason,
      requiresEvidence: targetRow.requires_evidence,
      isTerminal: targetRow.is_terminal,
    },
    {
      toStatusId: targetRow.id,
      reason: parsed.data.reason,
      evidenceUrl: parsed.data.evidenceUrl,
      evidenceSummary: parsed.data.evidenceSummary,
    }
  );

  if (!validation.allowed) {
    return { error: validation.errors.join(" ") };
  }

  const { error: updateErr } = await ctx.supabase
    .from("tasks")
    .update({
      status_id: targetRow.id,
      completed_at: validation.nextCompletedAt ? validation.nextCompletedAt.toISOString() : null,
      ...(parsed.data.evidenceSummary ? { evidence_summary: parsed.data.evidenceSummary } : {}),
    })
    .eq("org_id", ctx.org.id)
    .eq("id", task.id);

  if (updateErr) return { error: updateErr.message };

  await ctx.supabase.from("task_status_history").insert({
    org_id: ctx.org.id,
    task_id: task.id,
    from_status_id: task.status_id,
    to_status_id: targetRow.id,
    changed_by_user_id: ctx.user.id,
    reason: parsed.data.reason ?? null,
    evidence_url: parsed.data.evidenceUrl || null,
  });

  revalidatePath(`/org/${ctx.org.slug}/tasks`);
  revalidatePath(`/org/${ctx.org.slug}/dashboard`);
  return { success: `Moved task to "${targetRow.label}".` };
}
