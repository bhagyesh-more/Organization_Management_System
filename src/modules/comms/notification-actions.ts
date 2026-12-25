"use server";

import { revalidatePath } from "next/cache";
import { loadOrgWorkspace } from "@/modules/organizations/context";

export async function markNotificationReadAction(formData: FormData) {
  const orgSlug = String(formData.get("orgSlug") ?? "");
  const notificationId = String(formData.get("notificationId") ?? "");
  if (!orgSlug || !notificationId) return;

  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) return;

  await ctx.supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("org_id", ctx.org.id)
    .eq("id", notificationId)
    .eq("recipient_user_id", ctx.user.id);

  revalidatePath(`/org/${ctx.org.slug}/notifications`);
  revalidatePath(`/org/${ctx.org.slug}`, "layout");
}

export async function markAllNotificationsReadAction(formData: FormData) {
  const orgSlug = String(formData.get("orgSlug") ?? "");
  if (!orgSlug) return;

  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) return;

  await ctx.supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("org_id", ctx.org.id)
    .eq("recipient_user_id", ctx.user.id)
    .is("read_at", null);

  revalidatePath(`/org/${ctx.org.slug}/notifications`);
  revalidatePath(`/org/${ctx.org.slug}`, "layout");
}
