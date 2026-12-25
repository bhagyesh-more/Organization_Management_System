"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { loadOrgWorkspace } from "@/modules/organizations/context";

export interface MemoryActionState {
  error?: string;
  success?: string;
}

const createDocumentSchema = z.object({
  orgSlug: z.string().min(1),
  title: z.string().trim().min(2).max(180),
  docType: z
    .enum(["minutes", "policy", "report", "runbook", "event_doc", "handover_note", "note"])
    .default("note"),
  visibility: z
    .enum(["public_publishable", "org_members", "unit_members", "restricted_roles"])
    .default("org_members"),
  unitId: z.string().uuid().optional().or(z.literal("")),
  projectId: z.string().uuid().optional().or(z.literal("")),
  bodyMarkdown: z.string().max(50000).default(""),
});

const createDecisionSchema = z.object({
  orgSlug: z.string().min(1),
  title: z.string().trim().min(2).max(180),
  context: z.string().trim().min(3).max(4000),
  decisionText: z.string().trim().min(3).max(4000),
  visibility: z
    .enum(["public_publishable", "org_members", "unit_members", "restricted_roles"])
    .default("org_members"),
  unitId: z.string().uuid().optional().or(z.literal("")),
  supersedesDecisionId: z.string().uuid().optional().or(z.literal("")),
});

const convertActionItemSchema = z.object({
  orgSlug: z.string().min(1),
  title: z.string().trim().min(2).max(180),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .or(z.literal("")),
  sourceDocId: z.string().uuid(),
  unitId: z.string().uuid().optional().or(z.literal("")),
});

export async function createDocumentAction(
  _prev: MemoryActionState,
  formData: FormData
): Promise<MemoryActionState> {
  const parsed = createDocumentSchema.safeParse({
    orgSlug: formData.get("orgSlug"),
    title: formData.get("title"),
    docType: formData.get("docType") || "note",
    visibility: formData.get("visibility") || "org_members",
    unitId: formData.get("unitId") || "",
    projectId: formData.get("projectId") || "",
    bodyMarkdown: formData.get("bodyMarkdown") || "",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid document details." };
  }

  const ctx = await loadOrgWorkspace(parsed.data.orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  const { error } = await ctx.supabase.from("documents").insert({
    org_id: ctx.org.id,
    title: parsed.data.title,
    doc_type: parsed.data.docType,
    visibility: parsed.data.visibility,
    unit_id: parsed.data.unitId || null,
    project_id: parsed.data.projectId || null,
    body_markdown: parsed.data.bodyMarkdown,
    author_membership_id: ctx.membership.id,
  });

  if (error) return { error: error.message };

  await ctx.supabase.from("audit_logs").insert({
    org_id: ctx.org.id,
    actor_user_id: ctx.user.id,
    action: "document.created",
    entity_type: "document",
    metadata: { title: parsed.data.title, visibility: parsed.data.visibility },
  });

  revalidatePath(`/org/${ctx.org.slug}/memory`);
  return { success: "Document saved to Organization Memory." };
}

export async function createDecisionAction(
  _prev: MemoryActionState,
  formData: FormData
): Promise<MemoryActionState> {
  const parsed = createDecisionSchema.safeParse({
    orgSlug: formData.get("orgSlug"),
    title: formData.get("title"),
    context: formData.get("context"),
    decisionText: formData.get("decisionText"),
    visibility: formData.get("visibility") || "org_members",
    unitId: formData.get("unitId") || "",
    supersedesDecisionId: formData.get("supersedesDecisionId") || "",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid decision details." };
  }

  const ctx = await loadOrgWorkspace(parsed.data.orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  const { data: created, error } = await ctx.supabase
    .from("decisions")
    .insert({
      org_id: ctx.org.id,
      title: parsed.data.title,
      context: parsed.data.context,
      decision_text: parsed.data.decisionText,
      visibility: parsed.data.visibility,
      unit_id: parsed.data.unitId || null,
      supersedes_decision_id: parsed.data.supersedesDecisionId || null,
      status: "approved",
      approved_by_user_id: ctx.user.id,
      approved_at: new Date().toISOString(),
    })
    .select("id")
    .single();

  if (error || !created) return { error: error?.message ?? "Could not record decision." };

  if (parsed.data.supersedesDecisionId) {
    await ctx.supabase
      .from("decisions")
      .update({ status: "superseded" })
      .eq("org_id", ctx.org.id)
      .eq("id", parsed.data.supersedesDecisionId);
  }

  await ctx.supabase.from("audit_logs").insert({
    org_id: ctx.org.id,
    actor_user_id: ctx.user.id,
    action: "decision.approved",
    entity_type: "decision",
    entity_id: created.id,
    metadata: { title: parsed.data.title, supersedes: parsed.data.supersedesDecisionId || null },
  });

  revalidatePath(`/org/${ctx.org.slug}/memory`);
  return { success: "Decision recorded." };
}

/**
 * Human-confirmed conversion of a single parsed meeting-minute action item into a task.
 * Never runs automatically or silently.
 */
export async function convertActionItemToTaskAction(
  _prev: MemoryActionState,
  formData: FormData
): Promise<MemoryActionState> {
  const parsed = convertActionItemSchema.safeParse({
    orgSlug: formData.get("orgSlug"),
    title: formData.get("title"),
    dueDate: formData.get("dueDate") || "",
    sourceDocId: formData.get("sourceDocId"),
    unitId: formData.get("unitId") || "",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid action item." };
  }

  const ctx = await loadOrgWorkspace(parsed.data.orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  const defaultStatus = ctx.statuses.find((s) => s.is_default) ?? ctx.statuses[0];
  if (!defaultStatus) return { error: "No default workflow status configured." };

  const { data: task, error } = await ctx.supabase
    .from("tasks")
    .insert({
      org_id: ctx.org.id,
      title: parsed.data.title,
      description: `Created from meeting minutes document (${parsed.data.sourceDocId}) after human approval.`,
      status_id: defaultStatus.id,
      priority: "medium",
      unit_id: parsed.data.unitId || null,
      created_by_membership_id: ctx.membership.id,
      due_at: parsed.data.dueDate
        ? new Date(`${parsed.data.dueDate}T18:00:00Z`).toISOString()
        : null,
    })
    .select("id")
    .single();

  if (error || !task) return { error: error?.message ?? "Could not create task." };

  await ctx.supabase.from("task_status_history").insert({
    org_id: ctx.org.id,
    task_id: task.id,
    from_status_id: null,
    to_status_id: defaultStatus.id,
    changed_by_user_id: ctx.user.id,
    reason: "Approved from meeting minutes action item",
  });

  revalidatePath(`/org/${ctx.org.slug}/tasks`);
  return { success: `Task "${parsed.data.title}" created.` };
}
