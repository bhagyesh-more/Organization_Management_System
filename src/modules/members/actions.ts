"use server";

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { loadOrgWorkspace, requireAuthenticatedUser } from "@/modules/organizations/context";

export interface MemberActionState {
  error?: string;
  success?: string;
  invitePath?: string;
}

const createInviteSchema = z.object({
  orgSlug: z.string().min(1),
  email: z.string().trim().email(),
  roleId: z.string().uuid(),
  unitId: z.string().uuid().optional().or(z.literal("")),
});

const availabilitySchema = z.object({
  orgSlug: z.string().min(1),
  availability: z.enum(["available", "balanced", "stretched", "unavailable"]),
  availabilityNote: z.string().trim().max(200).optional(),
});

const terminologySchema = z.object({
  orgSlug: z.string().min(1),
  unitSingular: z.string().trim().min(1).max(40),
  unitPlural: z.string().trim().min(1).max(40),
  memberSingular: z.string().trim().min(1).max(40),
  memberPlural: z.string().trim().min(1).max(40),
  leadTitle: z.string().trim().min(1).max(40),
  projectSingular: z.string().trim().min(1).max(40),
  contributionLabel: z.string().trim().min(1).max(60),
});

export async function createInvitationAction(
  _prev: MemberActionState,
  formData: FormData
): Promise<MemberActionState> {
  const parsed = createInviteSchema.safeParse({
    orgSlug: formData.get("orgSlug"),
    email: formData.get("email"),
    roleId: formData.get("roleId"),
    unitId: formData.get("unitId") || "",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid invitation details." };
  }

  const ctx = await loadOrgWorkspace(parsed.data.orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  const rawToken = crypto.randomBytes(24).toString("base64url");
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  const { error } = await ctx.supabase.from("org_invitations").insert({
    org_id: ctx.org.id,
    email: parsed.data.email.toLowerCase(),
    role_id: parsed.data.roleId,
    unit_id: parsed.data.unitId || null,
    token_hash: tokenHash,
    invited_by: ctx.user.id,
    expires_at: expiresAt,
  });

  if (error) return { error: error.message };

  await ctx.supabase.from("audit_logs").insert({
    org_id: ctx.org.id,
    actor_user_id: ctx.user.id,
    action: "member.invited",
    entity_type: "org_invitation",
    metadata: { email: parsed.data.email.toLowerCase() },
  });

  revalidatePath(`/org/${ctx.org.slug}/members`);
  return {
    success: "Invitation created (valid for 7 days). Share this single-use link:",
    invitePath: `/invite/${rawToken}`,
  };
}

export async function acceptInvitationAction(
  _prev: MemberActionState,
  formData: FormData
): Promise<MemberActionState> {
  const rawToken = String(formData.get("token") ?? "").trim();
  if (!rawToken || rawToken.length < 20) {
    return { error: "Invalid invitation link." };
  }

  const { supabase } = await requireAuthenticatedUser();
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");

  const { data: orgSlug, error } = await supabase.rpc("accept_org_invitation", {
    p_token_hash: tokenHash,
  });

  if (error || !orgSlug) {
    return { error: error?.message ?? "Invitation could not be accepted." };
  }

  redirect(`/org/${orgSlug}/dashboard`);
}

export async function updateMyAvailabilityAction(
  _prev: MemberActionState,
  formData: FormData
): Promise<MemberActionState> {
  const parsed = availabilitySchema.safeParse({
    orgSlug: formData.get("orgSlug"),
    availability: formData.get("availability"),
    availabilityNote: formData.get("availabilityNote") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid availability status." };
  }

  const ctx = await loadOrgWorkspace(parsed.data.orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  const { error } = await ctx.supabase
    .from("org_memberships")
    .update({
      availability: parsed.data.availability,
      availability_note: parsed.data.availabilityNote ?? null,
    })
    .eq("org_id", ctx.org.id)
    .eq("id", ctx.membership.id);

  if (error) return { error: error.message };

  revalidatePath(`/org/${ctx.org.slug}/my-work`);
  revalidatePath(`/org/${ctx.org.slug}/members`);
  return { success: "Availability updated." };
}

export async function updateTerminologyAction(
  _prev: MemberActionState,
  formData: FormData
): Promise<MemberActionState> {
  const parsed = terminologySchema.safeParse({
    orgSlug: formData.get("orgSlug"),
    unitSingular: formData.get("unitSingular"),
    unitPlural: formData.get("unitPlural"),
    memberSingular: formData.get("memberSingular"),
    memberPlural: formData.get("memberPlural"),
    leadTitle: formData.get("leadTitle"),
    projectSingular: formData.get("projectSingular"),
    contributionLabel: formData.get("contributionLabel"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid terminology values." };
  }

  const ctx = await loadOrgWorkspace(parsed.data.orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  const terminology = {
    unitSingular: parsed.data.unitSingular,
    unitPlural: parsed.data.unitPlural,
    memberSingular: parsed.data.memberSingular,
    memberPlural: parsed.data.memberPlural,
    leadTitle: parsed.data.leadTitle,
    projectSingular: parsed.data.projectSingular,
    contributionLabel: parsed.data.contributionLabel,
  };

  const { error } = await ctx.supabase
    .from("organizations")
    .update({ terminology })
    .eq("id", ctx.org.id);

  if (error) return { error: error.message };

  await ctx.supabase.from("audit_logs").insert({
    org_id: ctx.org.id,
    actor_user_id: ctx.user.id,
    action: "org.terminology_updated",
    entity_type: "organization",
    entity_id: ctx.org.id,
    metadata: terminology,
  });

  revalidatePath(`/org/${ctx.org.slug}`, "layout");
  return { success: "Workspace terminology updated." };
}
