"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { loadOrgWorkspace } from "@/modules/organizations/context";

export interface CommsActionState {
  error?: string;
  success?: string;
}

const announcementSchema = z.object({
  orgSlug: z.string().min(1),
  title: z.string().trim().min(2).max(160),
  body: z.string().trim().min(1).max(4000),
  unitId: z.string().uuid().optional().or(z.literal("")),
  isPinned: z.boolean().default(false),
});

const sopRunSchema = z.object({
  orgSlug: z.string().min(1),
  templateName: z.string().trim().min(2).max(120),
  targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  unitId: z.string().uuid().optional().or(z.literal("")),
  itemsText: z.string().trim().min(2).max(5000),
});

export async function createAnnouncementAction(
  _prev: CommsActionState,
  formData: FormData
): Promise<CommsActionState> {
  const parsed = announcementSchema.safeParse({
    orgSlug: formData.get("orgSlug"),
    title: formData.get("title"),
    body: formData.get("body"),
    unitId: formData.get("unitId") || "",
    isPinned: formData.get("isPinned") === "on",
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid announcement." };
  }

  const ctx = await loadOrgWorkspace(parsed.data.orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  const { error } = await ctx.supabase.from("announcements").insert({
    org_id: ctx.org.id,
    title: parsed.data.title,
    body: parsed.data.body,
    unit_id: parsed.data.unitId || null,
    is_pinned: parsed.data.isPinned,
    author_membership_id: ctx.membership.id,
  });

  if (error) return { error: error.message };

  revalidatePath(`/org/${ctx.org.slug}/announcements`);
  return { success: "Announcement posted." };
}

/**
 * Spawns tasks from a reusable SOP / runbook checklist using relative due offsets
 * (format: `T-7: Book auditorium` or `T+2: Publish event report`).
 */
export async function runSopChecklistAction(
  _prev: CommsActionState,
  formData: FormData
): Promise<CommsActionState> {
  const parsed = sopRunSchema.safeParse({
    orgSlug: formData.get("orgSlug"),
    templateName: formData.get("templateName"),
    targetDate: formData.get("targetDate"),
    unitId: formData.get("unitId") || "",
    itemsText: formData.get("itemsText"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid SOP checklist." };
  }

  const ctx = await loadOrgWorkspace(parsed.data.orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  const defaultStatus = ctx.statuses.find((s) => s.is_default) ?? ctx.statuses[0];
  if (!defaultStatus) return { error: "No default workflow status configured." };

  const baseMs = new Date(`${parsed.data.targetDate}T18:00:00Z`).getTime();
  const lines = parsed.data.itemsText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 25);

  if (lines.length === 0) return { error: "Add at least one checklist line." };

  const inserts = lines.map((line) => {
    const match = /^T([+-]\d+)\s*:\s*(.+)$/i.exec(line);
    const offsetDays = match ? Number(match[1]) : 0;
    const title = match ? match[2]!.trim() : line;
    const dueIso = new Date(baseMs + offsetDays * 86400000).toISOString();
    return {
      org_id: ctx.org.id,
      title: `${parsed.data.templateName}: ${title}`.slice(0, 180),
      status_id: defaultStatus.id,
      priority: "medium" as const,
      unit_id: parsed.data.unitId || null,
      created_by_membership_id: ctx.membership.id,
      due_at: dueIso,
    };
  });

  const { error } = await ctx.supabase.from("tasks").insert(inserts);
  if (error) return { error: error.message };

  revalidatePath(`/org/${ctx.org.slug}/tasks`);
  return { success: `Spawned ${inserts.length} tasks from SOP runbook.` };
}
