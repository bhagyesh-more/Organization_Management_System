"use server";

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { loadOrgWorkspace, requireAuthenticatedUser } from "@/modules/organizations/context";
import { canRemoveAdminAssignment } from "@/modules/organizations/governance";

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
    metadata: {
      email: parsed.data.email.toLowerCase(),
      role_id: parsed.data.roleId,
      unit_id: parsed.data.unitId || null,
    },
  });

  revalidatePath(`/org/${ctx.org.slug}/members`);
  return {
    success: "Invitation created (valid for 7 days). Share this single-use link:",
    invitePath: `/invite/${rawToken}`,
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
