"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { loadOrgWorkspace } from "@/modules/organizations/context";
import { PERMISSION_KEYS } from "@/modules/rbac/permissions";
import { canDeleteRole } from "@/modules/organizations/governance";
import { getRolePreset } from "@/modules/organizations/role-presets";

export interface ConfigActionState {
  error?: string;
  success?: string;
}

const addStatusSchema = z.object({
  orgSlug: z.string().min(1),
  label: z.string().trim().min(1).max(60),
  lifecycle: z.enum([
    "backlog",
    "assigned",
    "accepted",
    "in_progress",
    "blocked",
    "under_review",
    "revision_required",
    "completed",
    "cancelled",
  ]),
  colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#2563eb"),
  requiresReason: z.boolean().default(false),
  requiresEvidence: z.boolean().default(false),
});

const addCategorySchema = z.object({
  orgSlug: z.string().min(1),
  name: z.string().trim().min(2).max(80),
  requiresEvidence: z.boolean().default(true),
});

function toKey(label: string): string {
  return (
    label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .replace(/^[0-9]+/, "s")
      .slice(0, 44) || `custom_${Date.now().toString(36)}`
  );
}

export async function addWorkflowStatusAction(
  _prev: ConfigActionState,
  formData: FormData
): Promise<ConfigActionState> {
  const parsed = addStatusSchema.safeParse({
    orgSlug: formData.get("orgSlug"),
    label: formData.get("label"),
    lifecycle: formData.get("lifecycle"),
    colorHex: formData.get("colorHex") || "#2563eb",
    requiresReason: formData.get("requiresReason") === "on",
    requiresEvidence: formData.get("requiresEvidence") === "on",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid workflow status." };
  }

  const ctx = await loadOrgWorkspace(parsed.data.orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  const key = `${toKey(parsed.data.label)}_${Date.now().toString(36).slice(-3)}`;
  const { error } = await ctx.supabase.from("workflow_statuses").insert({
    org_id: ctx.org.id,
    key,
    label: parsed.data.label,
    lifecycle: parsed.data.lifecycle,
    color_hex: parsed.data.colorHex,
    sort_order: ctx.statuses.length,
    requires_reason: parsed.data.requiresReason,
    requires_evidence: parsed.data.requiresEvidence,
    is_terminal: parsed.data.lifecycle === "completed" || parsed.data.lifecycle === "cancelled",
  });

  if (error) return { error: error.message };

  revalidatePath(`/org/${ctx.org.slug}/settings`);
  revalidatePath(`/org/${ctx.org.slug}/tasks`);
  return { success: `Status "${parsed.data.label}" added.` };
}

export async function addContributionCategoryAction(
  _prev: ConfigActionState,
  formData: FormData
): Promise<ConfigActionState> {
  const parsed = addCategorySchema.safeParse({
    orgSlug: formData.get("orgSlug"),
    name: formData.get("name"),
    requiresEvidence: formData.get("requiresEvidence") === "on",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid category." };
  }

  const ctx = await loadOrgWorkspace(parsed.data.orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  const key = `${toKey(parsed.data.name)}_${Date.now().toString(36).slice(-3)}`;
  const { error } = await ctx.supabase.from("contribution_categories").insert({
    org_id: ctx.org.id,
    key,
    name: parsed.data.name,
    requires_evidence: parsed.data.requiresEvidence,
  });

  if (error) return { error: error.message };

  revalidatePath(`/org/${ctx.org.slug}/settings`);
  revalidatePath(`/org/${ctx.org.slug}/contributions`);
  return { success: `Category "${parsed.data.name}" added.` };
}

export async function createRoleAction(
  _prev: ConfigActionState,
  formData: FormData
): Promise<ConfigActionState> {
  const orgSlug = String(formData.get("orgSlug") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;

  if (!orgSlug || name.length < 2 || name.length > 80) {
    return { error: "Role name must be between 2 and 80 characters." };
  }

  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  const key = `${toKey(name)}_${Date.now().toString(36).slice(-3)}`;
  const { error } = await ctx.supabase.from("roles").insert({
    org_id: ctx.org.id,
    key,
    name,
    description,
    is_system: false,
    is_admin: false,
  });

  if (error) return { error: error.message };

  await ctx.supabase.from("audit_logs").insert({
    org_id: ctx.org.id,
    actor_user_id: ctx.user.id,
    action: "role.created",
    entity_type: "role",
    metadata: { name, key },
  });

  revalidatePath(`/org/${ctx.org.slug}/settings`);
  revalidatePath(`/org/${ctx.org.slug}/members`);
  return { success: `Role "${name}" created.` };
}

const setPermissionSchema = z.object({
  orgSlug: z.string().min(1),
  roleId: z.string().uuid(),
  permissionKey: z.enum(PERMISSION_KEYS),
  scope: z.enum(["off", "unit", "org"]),
});

export interface SetPermissionResult {
  ok: boolean;
  error?: string;
  scope?: "off" | "unit" | "org";
}

export async function setRolePermissionAction(input: {
  orgSlug: string;
  roleId: string;
  permissionKey: string;
  scope: "off" | "unit" | "org";
}): Promise<SetPermissionResult> {
  const parsed = setPermissionSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid permission update." };
  }

  const ctx = await loadOrgWorkspace(parsed.data.orgSlug);
  if (!ctx) return { ok: false, error: "Workspace not found or unauthorized." };

  const { data: canManage } = await ctx.supabase.rpc("has_org_permission", {
    target_org_id: ctx.org.id,
    perm_key: "role.manage",
  });
  if (!canManage) {
    return { ok: false, error: "You do not have permission to edit role permissions." };
  }

  const { data: role } = await ctx.supabase
    .from("roles")
    .select("id, is_admin, name")
    .eq("org_id", ctx.org.id)
    .eq("id", parsed.data.roleId)
    .maybeSingle();

  if (!role) return { ok: false, error: "Role not found." };
  if (role.is_admin) {
    return { ok: false, error: "Admin/manager roles automatically hold all permissions." };
  }

  if (parsed.data.scope === "off") {
    const { error } = await ctx.supabase
      .from("role_permissions")
      .delete()
      .eq("org_id", ctx.org.id)
      .eq("role_id", role.id)
      .eq("permission_key", parsed.data.permissionKey);
    if (error) return { ok: false, error: error.message };
  } else {
    const { error } = await ctx.supabase
      .from("role_permissions")
      .upsert(
        {
          org_id: ctx.org.id,
          role_id: role.id,
          permission_key: parsed.data.permissionKey,
          scope: parsed.data.scope,
        },
        { onConflict: "role_id,permission_key" }
      );
    if (error) return { ok: false, error: error.message };
  }

  await ctx.supabase.from("audit_logs").insert({
    org_id: ctx.org.id,
    actor_user_id: ctx.user.id,
    action: parsed.data.scope === "off" ? "role.permission_revoked" : "role.permission_updated",
    entity_type: "role_permission",
    entity_id: role.id,
    metadata: {
      role_id: role.id,
      role_name: role.name,
      permission_key: parsed.data.permissionKey,
      scope: parsed.data.scope,
    },
  });

  revalidatePath(`/org/${ctx.org.slug}/settings`);
  return { ok: true, scope: parsed.data.scope };
}

export async function deleteRoleAction(
  _prev: ConfigActionState,
  formData: FormData
): Promise<ConfigActionState> {
  const orgSlug = String(formData.get("orgSlug") ?? "");
  const roleId = String(formData.get("roleId") ?? "");

  if (!orgSlug || !roleId) {
    return { error: "Missing role identifier." };
  }

  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  const { data: canManage } = await ctx.supabase.rpc("has_org_permission", {
    target_org_id: ctx.org.id,
    perm_key: "role.manage",
  });
  if (!canManage) {
    return { error: "You do not have permission to delete roles." };
  }

  const [{ data: role }, { count: assignmentCount }, { count: totalAdminRoles }] =
    await Promise.all([
      ctx.supabase
        .from("roles")
        .select("id, key, name, is_system, is_admin")
        .eq("org_id", ctx.org.id)
        .eq("id", roleId)
        .maybeSingle(),
      ctx.supabase
        .from("member_role_assignments")
        .select("id", { count: "exact", head: true })
        .eq("org_id", ctx.org.id)
        .eq("role_id", roleId),
      ctx.supabase
        .from("roles")
        .select("id", { count: "exact", head: true })
        .eq("org_id", ctx.org.id)
        .eq("is_admin", true),
    ]);

  if (!role) return { error: "Role not found." };

  const check = canDeleteRole({
    isSystem: role.is_system,
    isAdmin: role.is_admin,
    assignmentCount: assignmentCount ?? 0,
    totalAdminRoles: totalAdminRoles ?? 0,
  });

  if (!check.allowed) {
    return { error: check.reason ?? "This role cannot be deleted." };
  }

  const { error } = await ctx.supabase
    .from("roles")
    .delete()
    .eq("org_id", ctx.org.id)
    .eq("id", roleId);

  if (error) return { error: error.message };

  await ctx.supabase.from("audit_logs").insert({
    org_id: ctx.org.id,
    actor_user_id: ctx.user.id,
    action: "role.deleted",
    entity_type: "role",
    entity_id: role.id,
    metadata: { name: role.name, key: role.key },
  });

  revalidatePath(`/org/${ctx.org.slug}/settings`);
  revalidatePath(`/org/${ctx.org.slug}/members`);
  return { success: `Role "${role.name}" deleted.` };
}

export async function applyRolePresetAction(
  _prev: ConfigActionState,
  formData: FormData
): Promise<ConfigActionState> {
  const orgSlug = String(formData.get("orgSlug") ?? "");
  const presetKey = String(formData.get("presetKey") ?? "");
  const preset = getRolePreset(presetKey);
  if (!orgSlug || !preset) {
    return { error: "Selected role preset was not found." };
  }

  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  const { data: canManage } = await ctx.supabase.rpc("has_org_permission", {
    target_org_id: ctx.org.id,
    perm_key: "role.manage",
  });
  if (!canManage) {
    return { error: "You do not have permission to create roles." };
  }

  const key = `${toKey(preset.key)}_${Date.now().toString(36).slice(-3)}`;
  const { data: createdRole, error: roleError } = await ctx.supabase
    .from("roles")
    .insert({
      org_id: ctx.org.id,
      key,
      name: preset.name,
      description: preset.description,
      is_system: false,
      is_admin: false,
    })
    .select("id, name")
    .single();

  if (roleError || !createdRole) {
    return { error: roleError?.message ?? "Could not create role from preset." };
  }

  if (preset.permissions.length > 0) {
    const { error: permError } = await ctx.supabase.from("role_permissions").insert(
      preset.permissions.map((perm) => ({
        org_id: ctx.org.id,
        role_id: createdRole.id,
        permission_key: perm.key,
        scope: perm.scope,
      }))
    );
    if (permError) {
      return { error: `Role created, but permissions failed: ${permError.message}` };
    }
  }

  await ctx.supabase.from("audit_logs").insert({
    org_id: ctx.org.id,
    actor_user_id: ctx.user.id,
    action: "role.preset_applied",
    entity_type: "role",
    entity_id: createdRole.id,
    metadata: { preset_key: preset.key, name: preset.name, permissions_count: preset.permissions.length },
  });

  revalidatePath(`/org/${ctx.org.slug}/settings`);
  revalidatePath(`/org/${ctx.org.slug}/members`);
  return { success: `Added "${preset.name}" preset with ${preset.permissions.length} permissions.` };
}

export async function renameRoleAction(
  _prev: ConfigActionState,
  formData: FormData
): Promise<ConfigActionState> {
  const orgSlug = String(formData.get("orgSlug") ?? "");
  const roleId = String(formData.get("roleId") ?? "");
  const nextName = String(formData.get("name") ?? "").trim();

  if (!orgSlug || !roleId || nextName.length < 2 || nextName.length > 80) {
    return { error: "Role name must be between 2 and 80 characters." };
  }

  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  const { data: canManage } = await ctx.supabase.rpc("has_org_permission", {
    target_org_id: ctx.org.id,
    perm_key: "role.manage",
  });
  if (!canManage) {
    return { error: "You do not have permission to rename roles." };
  }

  const { data: role } = await ctx.supabase
    .from("roles")
    .select("id, name, is_admin, key")
    .eq("org_id", ctx.org.id)
    .eq("id", roleId)
    .maybeSingle();

  if (!role) return { error: "Role not found." };
  if (role.is_admin || role.key === "org_manager") {
    return { error: "Organization Manager role is locked and cannot be renamed." };
  }

  const { error } = await ctx.supabase
    .from("roles")
    .update({ name: nextName })
    .eq("org_id", ctx.org.id)
    .eq("id", role.id);

  if (error) return { error: error.message };

  await ctx.supabase.from("audit_logs").insert({
    org_id: ctx.org.id,
    actor_user_id: ctx.user.id,
    action: "role.renamed",
    entity_type: "role",
    entity_id: role.id,
    metadata: { from: role.name, to: nextName },
  });

  revalidatePath(`/org/${ctx.org.slug}/settings`);
  revalidatePath(`/org/${ctx.org.slug}/members`);
  return { success: `Renamed "${role.name}" to "${nextName}".` };
}
