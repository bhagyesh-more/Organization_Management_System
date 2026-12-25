"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { loadOrgWorkspace } from "@/modules/organizations/context";

export interface DetailActionState {
  error?: string;
  success?: string;
}

const subtaskSchema = z.object({
  orgSlug: z.string().min(1),
  taskId: z.string().uuid(),
  title: z.string().trim().min(1).max(180),
});

const toggleSubtaskSchema = z.object({
  orgSlug: z.string().min(1),
  taskId: z.string().uuid(),
  subtaskId: z.string().uuid(),
  isDone: z.boolean(),
});

const commentSchema = z.object({
  orgSlug: z.string().min(1),
  taskId: z.string().uuid(),
  body: z.string().trim().min(1).max(4000),
});

const toggleHandoverItemSchema = z.object({
  orgSlug: z.string().min(1),
  itemId: z.string().uuid(),
  isCompleted: z.boolean(),
});

export async function addSubtaskAction(
  _prev: DetailActionState,
  formData: FormData
): Promise<DetailActionState> {
  const parsed = subtaskSchema.safeParse({
    orgSlug: formData.get("orgSlug"),
    taskId: formData.get("taskId"),
    title: formData.get("title"),
  });
  if (!parsed.success) return { error: "Subtask title is required." };

  const ctx = await loadOrgWorkspace(parsed.data.orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  const { error } = await ctx.supabase.from("task_subtasks").insert({
    org_id: ctx.org.id,
    task_id: parsed.data.taskId,
    title: parsed.data.title,
  });

  if (error) return { error: error.message };

  revalidatePath(`/org/${ctx.org.slug}/tasks/${parsed.data.taskId}`);
  return { success: "Subtask added." };
}

export async function toggleSubtaskAction(formData: FormData) {
  const parsed = toggleSubtaskSchema.safeParse({
    orgSlug: formData.get("orgSlug"),
    taskId: formData.get("taskId"),
    subtaskId: formData.get("subtaskId"),
    isDone: formData.get("nextDone") === "true",
  });
  if (!parsed.success) return;

  const ctx = await loadOrgWorkspace(parsed.data.orgSlug);
  if (!ctx) return;

  await ctx.supabase
    .from("task_subtasks")
    .update({ is_done: parsed.data.isDone })
    .eq("org_id", ctx.org.id)
    .eq("id", parsed.data.subtaskId);

  revalidatePath(`/org/${ctx.org.slug}/tasks/${parsed.data.taskId}`);
}

export async function addTaskCommentAction(
  _prev: DetailActionState,
  formData: FormData
): Promise<DetailActionState> {
  const parsed = commentSchema.safeParse({
    orgSlug: formData.get("orgSlug"),
    taskId: formData.get("taskId"),
    body: formData.get("body"),
  });
  if (!parsed.success) return { error: "Comment cannot be empty." };

  const ctx = await loadOrgWorkspace(parsed.data.orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  const { error } = await ctx.supabase.from("task_comments").insert({
    org_id: ctx.org.id,
    task_id: parsed.data.taskId,
    author_membership_id: ctx.membership.id,
    body: parsed.data.body,
  });

  if (error) return { error: error.message };

  revalidatePath(`/org/${ctx.org.slug}/tasks/${parsed.data.taskId}`);
  return { success: "Comment posted." };
}

export async function toggleHandoverItemAction(formData: FormData) {
  const parsed = toggleHandoverItemSchema.safeParse({
    orgSlug: formData.get("orgSlug"),
    itemId: formData.get("itemId"),
    isCompleted: formData.get("nextCompleted") === "true",
  });
  if (!parsed.success) return;

  const ctx = await loadOrgWorkspace(parsed.data.orgSlug);
  if (!ctx) return;

  await ctx.supabase
    .from("handover_items")
    .update({ is_completed: parsed.data.isCompleted })
    .eq("org_id", ctx.org.id)
    .eq("id", parsed.data.itemId);

  revalidatePath(`/org/${ctx.org.slug}/handovers`);
}

export async function assignTaskMemberAction(
  _prev: DetailActionState,
  formData: FormData
): Promise<DetailActionState> {
  const orgSlug = String(formData.get("orgSlug") ?? "");
  const taskId = String(formData.get("taskId") ?? "");
  const membershipId = String(formData.get("membershipId") ?? "");
  if (!orgSlug || !taskId || !membershipId) {
    return { error: "Please select a member to assign." };
  }

  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  const { error } = await ctx.supabase.from("task_assignees").insert({
    org_id: ctx.org.id,
    task_id: taskId,
    membership_id: membershipId,
  });

  if (error) {
    if (error.message.includes("duplicate key")) {
      return { error: "That member is already assigned to this task." };
    }
    return { error: error.message };
  }

  await ctx.supabase.from("audit_logs").insert({
    org_id: ctx.org.id,
    actor_user_id: ctx.user.id,
    action: "task.assigned",
    entity_type: "task",
    entity_id: taskId,
    metadata: { membership_id: membershipId },
  });

  // Notify assignee directly in-app (best-effort)
  const [{ data: targetMem }, { data: targetTask }] = await Promise.all([
    ctx.supabase
      .from("org_memberships")
      .select("user_id")
      .eq("org_id", ctx.org.id)
      .eq("id", membershipId)
      .maybeSingle(),
    ctx.supabase
      .from("tasks")
      .select("title")
      .eq("org_id", ctx.org.id)
      .eq("id", taskId)
      .maybeSingle(),
  ]);
  if (targetMem?.user_id) {
    await ctx.supabase.from("notifications").insert({
      org_id: ctx.org.id,
      recipient_user_id: targetMem.user_id,
      title: "New task assigned",
      body: targetTask?.title ?? "A task has been assigned to you.",
      link_path: `/org/${ctx.org.slug}/tasks/${taskId}`,
    });
  }

  revalidatePath(`/org/${ctx.org.slug}/tasks/${taskId}`);
  revalidatePath(`/org/${ctx.org.slug}/my-work`);
  revalidatePath(`/org/${ctx.org.slug}/notifications`);
  return { success: "Member assigned." };
}

export async function unassignTaskMemberAction(formData: FormData) {
  const orgSlug = String(formData.get("orgSlug") ?? "");
  const taskId = String(formData.get("taskId") ?? "");
  const membershipId = String(formData.get("membershipId") ?? "");
  if (!orgSlug || !taskId || !membershipId) return;

  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) return;

  await ctx.supabase
    .from("task_assignees")
    .delete()
    .eq("org_id", ctx.org.id)
    .eq("task_id", taskId)
    .eq("membership_id", membershipId);

  revalidatePath(`/org/${ctx.org.slug}/tasks/${taskId}`);
  revalidatePath(`/org/${ctx.org.slug}/my-work`);
}

export async function addTaskDependencyAction(
  _prev: DetailActionState,
  formData: FormData
): Promise<DetailActionState> {
  const orgSlug = String(formData.get("orgSlug") ?? "");
  const taskId = String(formData.get("taskId") ?? "");
  const dependsOnTaskId = String(formData.get("dependsOnTaskId") ?? "");
  if (!orgSlug || !taskId || !dependsOnTaskId || taskId === dependsOnTaskId) {
    return { error: "Select a different task as a dependency." };
  }

  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  const { error } = await ctx.supabase.from("task_dependencies").insert({
    org_id: ctx.org.id,
    task_id: taskId,
    depends_on_task_id: dependsOnTaskId,
  });

  if (error) {
    if (error.message.includes("duplicate key")) {
      return { error: "That dependency is already linked." };
    }
    return { error: error.message };
  }

  revalidatePath(`/org/${ctx.org.slug}/tasks/${taskId}`);
  return { success: "Dependency linked." };
}

export async function removeTaskDependencyAction(formData: FormData) {
  const orgSlug = String(formData.get("orgSlug") ?? "");
  const taskId = String(formData.get("taskId") ?? "");
  const dependsOnTaskId = String(formData.get("dependsOnTaskId") ?? "");
  if (!orgSlug || !taskId || !dependsOnTaskId) return;

  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) return;

  await ctx.supabase
    .from("task_dependencies")
    .delete()
    .eq("org_id", ctx.org.id)
    .eq("task_id", taskId)
    .eq("depends_on_task_id", dependsOnTaskId);

  revalidatePath(`/org/${ctx.org.slug}/tasks/${taskId}`);
}

export async function addDocumentTagAction(
  _prev: DetailActionState,
  formData: FormData
): Promise<DetailActionState> {
  const orgSlug = String(formData.get("orgSlug") ?? "");
  const docId = String(formData.get("docId") ?? "");
  const tagName = String(formData.get("tagName") ?? "").trim().toLowerCase();
  if (!orgSlug || !docId || tagName.length < 1 || tagName.length > 40) {
    return { error: "Tag must be between 1 and 40 characters." };
  }

  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  let tagId: string | null = null;
  const { data: existing } = await ctx.supabase
    .from("document_tags")
    .select("id")
    .eq("org_id", ctx.org.id)
    .eq("name", tagName)
    .maybeSingle();

  if (existing) {
    tagId = existing.id;
  } else {
    const { data: created, error: createErr } = await ctx.supabase
      .from("document_tags")
      .insert({ org_id: ctx.org.id, name: tagName })
      .select("id")
      .single();
    if (createErr || !created) return { error: createErr?.message ?? "Could not create tag." };
    tagId = created.id;
  }

  const { error: linkErr } = await ctx.supabase
    .from("document_tag_links")
    .insert({ org_id: ctx.org.id, document_id: docId, tag_id: tagId });

  if (linkErr && !linkErr.message.includes("duplicate key")) {
    return { error: linkErr.message };
  }

  revalidatePath(`/org/${ctx.org.slug}/memory/${docId}`);
  return { success: `Tag #${tagName} added.` };
}

export async function removeDocumentTagAction(formData: FormData) {
  const orgSlug = String(formData.get("orgSlug") ?? "");
  const docId = String(formData.get("docId") ?? "");
  const tagId = String(formData.get("tagId") ?? "");
  if (!orgSlug || !docId || !tagId) return;

  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) return;

  await ctx.supabase
    .from("document_tag_links")
    .delete()
    .eq("org_id", ctx.org.id)
    .eq("document_id", docId)
    .eq("tag_id", tagId);

  revalidatePath(`/org/${ctx.org.slug}/memory/${docId}`);
}
