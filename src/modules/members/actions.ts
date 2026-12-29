"use server";

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { loadOrgWorkspace, requireAuthenticatedUser } from "@/modules/organizations/context";
import { canRemoveAdminAssignment, canRemoveMember } from "@/modules/organizations/governance";
import {
  buildAppBaseUrl,
  sendInvitationEmail,
  type InviteDeliveryStatus,
} from "@/lib/email/resend";

export interface MemberActionState {
  error?: string;
  success?: string;
  invitePath?: string;
  deliveryStatus?: InviteDeliveryStatus;
}

const createInviteSchema = z.object({
  orgSlug: z.string().min(1),
  email: z.string().trim().email(),
  roleId: z.string().uuid(),
  unitId: z.string().uuid().optional().or(z.literal("")),
});

const assignRoleSchema = z.object({
  orgSlug: z.string().min(1),
  membershipId: z.string().uuid(),
  roleId: z.string().uuid(),
  unitId: z.string().uuid().optional().or(z.literal("")),
});

const removeRoleSchema = z.object({
  orgSlug: z.string().min(1),
  assignmentId: z.string().uuid(),
});

const transferManagerSchema = z.object({
  orgSlug: z.string().min(1),
  successorMembershipId: z.string().uuid(),
  stepDown: z.boolean().default(false),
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

  const { data: canInvite } = await ctx.supabase.rpc("has_org_permission", {
    target_org_id: ctx.org.id,
    perm_key: "member.invite",
  });
  if (!canInvite) return { error: "You do not have permission to invite members." };

  const email = parsed.data.email.toLowerCase();

  // Check if email already belongs to an active member of this organization.
  const { data: existingProfile } = await ctx.supabase
    .from("profiles")
    .select("id")
    .ilike("email", email)
    .maybeSingle();

  if (existingProfile) {
    const { data: existingMembership } = await ctx.supabase
      .from("org_memberships")
      .select("id, status")
      .eq("org_id", ctx.org.id)
      .eq("user_id", existingProfile.id)
      .maybeSingle();

    if (existingMembership?.status === "active") {
      return {
        error: `${email} is already an active member. Use "Assign role to existing member" below instead.`,
      };
    }
  }

  // Check if there is already an active pending invite for this email.
  const { data: existingInvite } = await ctx.supabase
    .from("org_invitations")
    .select("id")
    .eq("org_id", ctx.org.id)
    .ilike("email", email)
    .is("accepted_at", null)
    .is("revoked_at", null)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();

  if (existingInvite) {
    return {
      error: `A pending invitation already exists for ${email}. Use "Resend" in Pending Invitations to send a fresh link.`,
    };
  }

  const { data: role } = await ctx.supabase
    .from("roles")
    .select("id, name")
    .eq("org_id", ctx.org.id)
    .eq("id", parsed.data.roleId)
    .maybeSingle();

  if (!role) return { error: "Selected role not found." };

  const unitId = parsed.data.unitId || null;
  const unitName = unitId ? (ctx.units.find((u) => u.id === unitId)?.name ?? null) : null;

  const rawToken = crypto.randomBytes(24).toString("base64url");
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const invitePath = `/invite/${rawToken}`;

  const { data: insertedInvite, error } = await ctx.supabase
    .from("org_invitations")
    .insert({
      org_id: ctx.org.id,
      email,
      role_id: role.id,
      unit_id: unitId,
      token_hash: tokenHash,
      invited_by: ctx.user.id,
      expires_at: expiresAt,
      delivery_status: "pending_manual",
    })
    .select("id")
    .single();

  if (error || !insertedInvite) {
    return { error: error?.message ?? "Could not create invitation." };
  }

  const inviterName =
    (ctx.user.user_metadata?.full_name as string | undefined) || ctx.user.email || null;
  const emailResult = await sendInvitationEmail({
    to: email,
    orgName: ctx.org.name,
    roleName: role.name,
    unitName,
    inviterName,
    inviteUrl: `${buildAppBaseUrl()}${invitePath}`,
    expiresAtIso: expiresAt,
  });

  await ctx.supabase
    .from("org_invitations")
    .update({
      delivery_status: emailResult.status,
      last_sent_at: emailResult.status === "sent" ? new Date().toISOString() : null,
    })
    .eq("org_id", ctx.org.id)
    .eq("id", insertedInvite.id);

  await ctx.supabase.from("audit_logs").insert({
    org_id: ctx.org.id,
    actor_user_id: ctx.user.id,
    action: "member.invited",
    entity_type: "org_invitation",
    entity_id: insertedInvite.id,
    metadata: {
      email,
      role_id: role.id,
      unit_id: unitId,
      delivery_status: emailResult.status,
    },
  });

  revalidatePath(`/org/${ctx.org.slug}/members`);

  if (emailResult.status === "sent") {
    return {
      success: `Invitation email sent to ${email} (valid for 7 days). Backup link:`,
      invitePath,
      deliveryStatus: "sent",
    };
  }

  if (emailResult.status === "failed") {
    return {
      success: `Invite created, but email failed (${emailResult.error ?? "unknown error"}). Share this single-use link manually:`,
      invitePath,
      deliveryStatus: "failed",
    };
  }

  return {
    success:
      "Invite created (Resend email key not configured yet). Share this single-use link manually:",
    invitePath,
    deliveryStatus: "pending_manual",
  };
}

export async function resendInvitationAction(
  _prev: MemberActionState,
  formData: FormData
): Promise<MemberActionState> {
  const orgSlug = String(formData.get("orgSlug") ?? "");
  const invitationId = String(formData.get("invitationId") ?? "");
  if (!orgSlug || !invitationId) {
    return { error: "Missing invitation identifier." };
  }

  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  const { data: canInvite } = await ctx.supabase.rpc("has_org_permission", {
    target_org_id: ctx.org.id,
    perm_key: "member.invite",
  });
  if (!canInvite) return { error: "You do not have permission to resend invitations." };

  const { data: existing } = await ctx.supabase
    .from("org_invitations")
    .select("id, email, role_id, unit_id, roles(name)")
    .eq("org_id", ctx.org.id)
    .eq("id", invitationId)
    .is("accepted_at", null)
    .is("revoked_at", null)
    .maybeSingle();

  if (!existing) {
    return { error: "Pending invitation not found." };
  }

  const rawToken = crypto.randomBytes(24).toString("base64url");
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const invitePath = `/invite/${rawToken}`;

  const roleName = (existing.roles as { name?: string } | null)?.name ?? "Member";
  const unitName = existing.unit_id
    ? (ctx.units.find((u) => u.id === existing.unit_id)?.name ?? null)
    : null;
  const inviterName =
    (ctx.user.user_metadata?.full_name as string | undefined) || ctx.user.email || null;

  const emailResult = await sendInvitationEmail({
    to: existing.email,
    orgName: ctx.org.name,
    roleName,
    unitName,
    inviterName,
    inviteUrl: `${buildAppBaseUrl()}${invitePath}`,
    expiresAtIso: expiresAt,
  });

  const { error } = await ctx.supabase
    .from("org_invitations")
    .update({
      token_hash: tokenHash,
      expires_at: expiresAt,
      delivery_status: emailResult.status,
      last_sent_at: emailResult.status === "sent" ? new Date().toISOString() : null,
    })
    .eq("org_id", ctx.org.id)
    .eq("id", existing.id);

  if (error) return { error: error.message };

  await ctx.supabase.from("audit_logs").insert({
    org_id: ctx.org.id,
    actor_user_id: ctx.user.id,
    action: "member.invitation_resent",
    entity_type: "org_invitation",
    entity_id: existing.id,
    metadata: { email: existing.email, delivery_status: emailResult.status },
  });

  revalidatePath(`/org/${ctx.org.slug}/members`);
  return {
    success:
      emailResult.status === "sent"
        ? `Resent fresh invitation to ${existing.email} (old link invalidated).`
        : "Fresh link generated (old link invalidated). Share manually:",
    invitePath,
    deliveryStatus: emailResult.status,
  };
}

export async function revokeInvitationAction(
  _prev: MemberActionState,
  formData: FormData
): Promise<MemberActionState> {
  const orgSlug = String(formData.get("orgSlug") ?? "");
  const invitationId = String(formData.get("invitationId") ?? "");
  if (!orgSlug || !invitationId) {
    return { error: "Missing invitation identifier." };
  }

  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  const { data: canInvite } = await ctx.supabase.rpc("has_org_permission", {
    target_org_id: ctx.org.id,
    perm_key: "member.invite",
  });
  if (!canInvite) return { error: "You do not have permission to revoke invitations." };

  const { error } = await ctx.supabase
    .from("org_invitations")
    .update({ revoked_at: new Date().toISOString() })
    .eq("org_id", ctx.org.id)
    .eq("id", invitationId)
    .is("accepted_at", null);

  if (error) return { error: error.message };

  await ctx.supabase.from("audit_logs").insert({
    org_id: ctx.org.id,
    actor_user_id: ctx.user.id,
    action: "member.invitation_revoked",
    entity_type: "org_invitation",
    entity_id: invitationId,
  });

  revalidatePath(`/org/${ctx.org.slug}/members`);
  return { success: "Invitation revoked." };
}

export async function assignMemberRoleAction(
  _prev: MemberActionState,
  formData: FormData
): Promise<MemberActionState> {
  const parsed = assignRoleSchema.safeParse({
    orgSlug: formData.get("orgSlug"),
    membershipId: formData.get("membershipId"),
    roleId: formData.get("roleId"),
    unitId: formData.get("unitId") || "",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid role assignment." };
  }

  const ctx = await loadOrgWorkspace(parsed.data.orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  const { data: canManage } = await ctx.supabase.rpc("has_org_permission", {
    target_org_id: ctx.org.id,
    perm_key: "member.manage",
  });
  if (!canManage) return { error: "You do not have permission to manage member roles." };

  const unitId = parsed.data.unitId || null;

  const { error } = await ctx.supabase.from("member_role_assignments").insert({
    org_id: ctx.org.id,
    membership_id: parsed.data.membershipId,
    role_id: parsed.data.roleId,
    unit_id: unitId,
    assigned_by: ctx.user.id,
  });

  if (error) {
    if (error.message.includes("duplicate key")) {
      return { error: "That member already has this role for the selected scope." };
    }
    return { error: error.message };
  }

  await ctx.supabase.from("audit_logs").insert({
    org_id: ctx.org.id,
    actor_user_id: ctx.user.id,
    action: "member.role_assigned",
    entity_type: "member_role_assignment",
    metadata: {
      membership_id: parsed.data.membershipId,
      role_id: parsed.data.roleId,
      unit_id: unitId,
    },
  });

  revalidatePath(`/org/${ctx.org.slug}/members`);
  revalidatePath(`/org/${ctx.org.slug}/settings`);
  revalidatePath(`/org/${ctx.org.slug}/units`);
  return { success: "Role assigned." };
}

export async function removeMemberRoleAction(
  _prev: MemberActionState,
  formData: FormData
): Promise<MemberActionState> {
  const parsed = removeRoleSchema.safeParse({
    orgSlug: formData.get("orgSlug"),
    assignmentId: formData.get("assignmentId"),
  });

  if (!parsed.success) {
    return { error: "Invalid role assignment identifier." };
  }

  const ctx = await loadOrgWorkspace(parsed.data.orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  const { data: canManage } = await ctx.supabase.rpc("has_org_permission", {
    target_org_id: ctx.org.id,
    perm_key: "member.manage",
  });
  if (!canManage) return { error: "You do not have permission to remove member roles." };

  const { data: target } = await ctx.supabase
    .from("member_role_assignments")
    .select("id, membership_id, role_id, unit_id, roles(is_admin, name)")
    .eq("org_id", ctx.org.id)
    .eq("id", parsed.data.assignmentId)
    .maybeSingle();

  if (!target) return { error: "Role assignment not found." };

  const targetRole = target.roles as { is_admin?: boolean; name?: string } | null;
  if (targetRole?.is_admin) {
    const { data: allAdminAssignments } = await ctx.supabase
      .from("member_role_assignments")
      .select("id, org_memberships!inner(status), roles!inner(is_admin)")
      .eq("org_id", ctx.org.id)
      .eq("org_memberships.status", "active")
      .eq("roles.is_admin", true);

    const guard = canRemoveAdminAssignment({
      assignmentIsAdmin: true,
      totalActiveAdminAssignments: allAdminAssignments?.length ?? 0,
    });
    if (!guard.allowed) {
      return { error: guard.reason };
    }
  }

  const { error } = await ctx.supabase
    .from("member_role_assignments")
    .delete()
    .eq("org_id", ctx.org.id)
    .eq("id", target.id);

  if (error) return { error: error.message };

  await ctx.supabase.from("audit_logs").insert({
    org_id: ctx.org.id,
    actor_user_id: ctx.user.id,
    action: "member.role_removed",
    entity_type: "member_role_assignment",
    entity_id: target.id,
    metadata: {
      membership_id: target.membership_id,
      role_id: target.role_id,
      unit_id: target.unit_id,
    },
  });

  revalidatePath(`/org/${ctx.org.slug}/members`);
  revalidatePath(`/org/${ctx.org.slug}/settings`);
  revalidatePath(`/org/${ctx.org.slug}/units`);
  return { success: "Role removed." };
}

const memberStatusSchema = z.object({
  orgSlug: z.string().min(1),
  membershipId: z.string().uuid(),
  status: z.enum(["active", "alumni", "suspended"]),
});

const removeMemberSchema = z.object({
  orgSlug: z.string().min(1),
  membershipId: z.string().uuid(),
});

async function checkMemberRemovalGuard(
  ctx: NonNullable<Awaited<ReturnType<typeof loadOrgWorkspace>>>,
  membershipId: string
): Promise<{ ok: true; targetUserId: string; targetEmail: string } | { ok: false; error: string }> {
  const { data: target, error: targetError } = await ctx.supabase
    .from("org_memberships")
    .select("id, user_id, status")
    .eq("org_id", ctx.org.id)
    .eq("id", membershipId)
    .maybeSingle();

  if (targetError) {
    return { ok: false, error: targetError.message };
  }

  if (!target) {
    return { ok: false, error: "Member not found in this organization." };
  }

  const [{ data: activeAdminAssignments }, { data: targetProfile }] = await Promise.all([
    ctx.supabase
      .from("member_role_assignments")
      .select("membership_id, org_memberships!inner(status), roles!inner(is_admin)")
      .eq("org_id", ctx.org.id)
      .eq("org_memberships.status", "active")
      .eq("roles.is_admin", true),
    ctx.supabase
      .from("profiles")
      .select("email")
      .eq("id", target.user_id)
      .maybeSingle(),
  ]);

  const activeAdminMemberIds = new Set(
    (activeAdminAssignments ?? []).map((row) => row.membership_id)
  );

  const guard = canRemoveMember({
    isSelf: target.user_id === ctx.user.id,
    targetIsActiveAdmin: target.status === "active" && activeAdminMemberIds.has(target.id),
    totalActiveAdminMembers: activeAdminMemberIds.size,
  });

  if (!guard.allowed) {
    return { ok: false, error: guard.reason ?? "Cannot modify this member." };
  }

  return { ok: true, targetUserId: target.user_id, targetEmail: targetProfile?.email ?? "" };
}

export async function updateMemberStatusAction(
  _prev: MemberActionState,
  formData: FormData
): Promise<MemberActionState> {
  const parsed = memberStatusSchema.safeParse({
    orgSlug: formData.get("orgSlug"),
    membershipId: formData.get("membershipId"),
    status: formData.get("status"),
  });

  if (!parsed.success) {
    return { error: "Invalid member status update." };
  }

  const ctx = await loadOrgWorkspace(parsed.data.orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  const { data: canManage } = await ctx.supabase.rpc("has_org_permission", {
    target_org_id: ctx.org.id,
    perm_key: "member.manage",
  });
  if (!canManage) return { error: "You do not have permission to manage members." };

  if (parsed.data.status !== "active") {
    const check = await checkMemberRemovalGuard(ctx, parsed.data.membershipId);
    if (!check.ok) return { error: check.error };
  }

  const { error } = await ctx.supabase
    .from("org_memberships")
    .update({
      status: parsed.data.status,
      left_at: parsed.data.status === "active" ? null : new Date().toISOString(),
    })
    .eq("org_id", ctx.org.id)
    .eq("id", parsed.data.membershipId);

  if (error) return { error: error.message };

  await ctx.supabase.from("audit_logs").insert({
    org_id: ctx.org.id,
    actor_user_id: ctx.user.id,
    action: "member.status_updated",
    entity_type: "org_membership",
    entity_id: parsed.data.membershipId,
    metadata: { status: parsed.data.status },
  });

  revalidatePath(`/org/${ctx.org.slug}/members`);
  revalidatePath(`/org/${ctx.org.slug}/dashboard`);
  revalidatePath(`/org/${ctx.org.slug}/chat`);
  return {
    success:
      parsed.data.status === "active"
        ? "Member reactivated."
        : parsed.data.status === "alumni"
          ? "Member moved to Alumni (history preserved, write access revoked)."
          : "Member suspended (access immediately revoked).",
  };
}

export async function removeMemberAction(
  _prev: MemberActionState,
  formData: FormData
): Promise<MemberActionState> {
  const parsed = removeMemberSchema.safeParse({
    orgSlug: formData.get("orgSlug"),
    membershipId: formData.get("membershipId"),
  });

  if (!parsed.success) {
    return { error: "Invalid member identifier." };
  }

  const ctx = await loadOrgWorkspace(parsed.data.orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  const { data: canManage } = await ctx.supabase.rpc("has_org_permission", {
    target_org_id: ctx.org.id,
    perm_key: "member.manage",
  });
  if (!canManage) return { error: "You do not have permission to remove members." };

  const check = await checkMemberRemovalGuard(ctx, parsed.data.membershipId);
  if (!check.ok) return { error: check.error };

  const { error } = await ctx.supabase
    .from("org_memberships")
    .delete()
    .eq("org_id", ctx.org.id)
    .eq("id", parsed.data.membershipId);

  if (error) return { error: error.message };

  await ctx.supabase.from("audit_logs").insert({
    org_id: ctx.org.id,
    actor_user_id: ctx.user.id,
    action: "member.removed",
    entity_type: "org_membership",
    entity_id: parsed.data.membershipId,
    metadata: { removed_user_id: check.targetUserId, email: check.targetEmail },
  });

  revalidatePath(`/org/${ctx.org.slug}/members`);
  revalidatePath(`/org/${ctx.org.slug}/dashboard`);
  revalidatePath(`/org/${ctx.org.slug}/settings`);
  revalidatePath(`/org/${ctx.org.slug}/tasks`);
  revalidatePath(`/org/${ctx.org.slug}/chat`);
  return { success: "Member removed from organization." };
}

export async function transferOrgManagerAction(
  _prev: MemberActionState,
  formData: FormData
): Promise<MemberActionState> {
  const parsed = transferManagerSchema.safeParse({
    orgSlug: formData.get("orgSlug"),
    successorMembershipId: formData.get("successorMembershipId"),
    stepDown: formData.get("stepDown") === "true",
  });

  if (!parsed.success) {
    return { error: "Please select a valid successor member." };
  }

  const ctx = await loadOrgWorkspace(parsed.data.orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };
  if (!ctx.isAdmin) {
    return { error: "Only an active Organization Manager can transfer or grant manager access." };
  }

  if (parsed.data.successorMembershipId === ctx.membership.id) {
    return { error: "Select another member as the successor Organization Manager." };
  }

  const [{ data: successor }, { data: adminRole }] = await Promise.all([
    ctx.supabase
      .from("org_memberships")
      .select("id, user_id, status")
      .eq("org_id", ctx.org.id)
      .eq("id", parsed.data.successorMembershipId)
      .eq("status", "active")
      .maybeSingle(),
    ctx.supabase
      .from("roles")
      .select("id, name")
      .eq("org_id", ctx.org.id)
      .eq("is_admin", true)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle(),
  ]);

  if (!successor) return { error: "Successor must be an active member of this organization." };
  if (!adminRole) return { error: "No Organization Manager role found for this workspace." };

  // Step 1: Grant Organization Manager to successor FIRST (never leave zero managers).
  const { error: grantErr } = await ctx.supabase
    .from("member_role_assignments")
    .upsert(
      {
        org_id: ctx.org.id,
        membership_id: successor.id,
        role_id: adminRole.id,
        unit_id: null,
        assigned_by: ctx.user.id,
      },
      { onConflict: "membership_id,role_id,unit_id", ignoreDuplicates: true }
    );

  if (grantErr) return { error: grantErr.message };

  // Verify the successor actually holds an active admin assignment before allowing step-down.
  const { count: successorAdminCount } = await ctx.supabase
    .from("member_role_assignments")
    .select("id", { count: "exact", head: true })
    .eq("org_id", ctx.org.id)
    .eq("membership_id", successor.id)
    .eq("role_id", adminRole.id);

  if ((successorAdminCount ?? 0) === 0) {
    return { error: "Could not verify successor manager assignment; transfer cancelled." };
  }

  // Step 2: Optionally remove outgoing manager's admin assignment (other roles like ExCom remain).
  if (parsed.data.stepDown) {
    const { data: myAdminAssignments } = await ctx.supabase
      .from("member_role_assignments")
      .select("id, roles!inner(is_admin)")
      .eq("org_id", ctx.org.id)
      .eq("membership_id", ctx.membership.id)
      .eq("roles.is_admin", true);

    const idsToRemove = (myAdminAssignments ?? []).map((row) => row.id);
    if (idsToRemove.length > 0) {
      const { error: removeErr } = await ctx.supabase
        .from("member_role_assignments")
        .delete()
        .eq("org_id", ctx.org.id)
        .in("id", idsToRemove);

      if (removeErr) return { error: removeErr.message };
    }
  }

  await ctx.supabase.from("audit_logs").insert({
    org_id: ctx.org.id,
    actor_user_id: ctx.user.id,
    action: "org.manager_transferred",
    entity_type: "member_role_assignment",
    metadata: {
      from_membership_id: ctx.membership.id,
      to_membership_id: successor.id,
      role_id: adminRole.id,
      step_down: parsed.data.stepDown,
    },
  });

  revalidatePath(`/org/${ctx.org.slug}/members`);
  revalidatePath(`/org/${ctx.org.slug}/settings`);
  return {
    success: parsed.data.stepDown
      ? `${adminRole.name} transferred. You have stepped down from the manager role while keeping your other roles.`
      : `${adminRole.name} granted. You are now co-managers.`,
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
