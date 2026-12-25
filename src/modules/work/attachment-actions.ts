"use server";

import { revalidatePath } from "next/cache";
import { loadOrgWorkspace } from "@/modules/organizations/context";

export interface AttachmentActionState {
  error?: string;
  success?: string;
}

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "file";
}

export async function uploadTaskAttachmentAction(
  _prev: AttachmentActionState,
  formData: FormData
): Promise<AttachmentActionState> {
  const orgSlug = String(formData.get("orgSlug") ?? "");
  const taskId = String(formData.get("taskId") ?? "");
  const file = formData.get("file");

  if (!orgSlug || !taskId || !(file instanceof File) || file.size === 0) {
    return { error: "Please choose a non-empty file to upload." };
  }

  if (file.size > MAX_BYTES) {
    return { error: "File size must be 10 MB or less." };
  }

  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  const safeName = sanitizeFilename(file.name);
  const storagePath = `${ctx.org.id}/${taskId}/${Date.now()}-${safeName}`;

  const buffer = Buffer.from(await file.arrayBuffer());
  const { error: uploadErr } = await ctx.supabase.storage
    .from("oms-attachments")
    .upload(storagePath, buffer, {
      contentType: file.type || "application/octet-stream",
      upsert: false,
    });

  if (uploadErr) return { error: uploadErr.message };

  const { error: metaErr } = await ctx.supabase.from("task_attachments").insert({
    org_id: ctx.org.id,
    task_id: taskId,
    storage_path: storagePath,
    file_name: file.name.slice(0, 180),
    mime_type: file.type || "application/octet-stream",
    size_bytes: file.size,
    uploaded_by_user_id: ctx.user.id,
  });

  if (metaErr) return { error: metaErr.message };

  revalidatePath(`/org/${ctx.org.slug}/tasks/${taskId}`);
  return { success: "Attachment uploaded to private storage." };
}
