"use server";

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { loadOrgWorkspace } from "@/modules/organizations/context";
import type { Json } from "@/lib/supabase/database.types";
import { buildAppBaseUrl, sendInvitationEmail, type InviteDeliveryStatus } from "@/lib/email/resend";
import { getTemplatePack } from "@/modules/templates/packs";
import { canCreateOrganization, parseEmailList } from "@/modules/organizations/governance";

const createOrgSchema = z.object({
  name: z.string().trim().min(2, "Organization name must be at least 2 characters.").max(120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$/,
      "Slug must use lowercase letters, numbers, and hyphens (3–64 characters)."
    ),
  description: z.string().trim().max(400).optional(),
  templateKey: z.enum(["student_branch", "ngo_field_team", "research_lab", "startup_team"]),
  brandColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .default("#1d4ed8"),
  managerEmails: z.string().trim().max(1000).optional(),
});

export interface ActionResult {
  error?: string;
  success?: string;
  createdOrgSlug?: string;
  createdOrgName?: string;
  inviteLinks?: Array<{
    email: string;
    invitePath: string;
    deliveryStatus: InviteDeliveryStatus;
    deliveryError?: string;
  }>;
  skippedSelfEmail?: boolean;
}

export async function createOrganizationAction(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const parsed = createOrgSchema.safeParse({
    name: formData.get("name"),
    slug: formData.get("slug"),
    description: formData.get("description") || undefined,
    templateKey: formData.get("templateKey"),
    brandColor: formData.get("brandColor") || "#1d4ed8",
    managerEmails: formData.get("managerEmails") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid organization details." };
  }

  const parsedEmails = parseEmailList(parsed.data.managerEmails ?? "");
  if (parsedEmails.invalid.length > 0) {
    return {
      error: `Invalid Organization Manager email(s): ${parsedEmails.invalid.join(", ")}`,
    };
  }

  const template = getTemplatePack(parsed.data.templateKey);
  if (!template) {
    return { error: "Selected template pack was not found." };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Authentication required to create an organization." };
  }

  if (!canCreateOrganization(user.email, process.env.PLATFORM_ADMIN_EMAILS)) {
    return {
      error:
        "Organization creation is restricted to platform administrators. Ask a platform administrator to create the workspace or add your email to PLATFORM_ADMIN_EMAILS.",
    };
  }

  const { data: orgId, error } = await supabase.rpc("bootstrap_organization", {
    p_name: parsed.data.name,
    p_slug: parsed.data.slug,
    p_description: parsed.data.description,
    p_template_key: template.key,
    p_brand_color: parsed.data.brandColor,
    p_terminology: template.terminology as unknown as Json,
    p_roles: template.roles as unknown as Json,
    p_statuses: template.statuses as unknown as Json,
    p_contribution_categories: template.contributionCategories as unknown as Json,
  });

  if (error || !orgId) {
    if (error?.message.includes("duplicate key")) {
      return { error: `The workspace URL "${parsed.data.slug}" is already taken.` };
    }
    return { error: error?.message ?? "Could not create organization." };
  }

  // Generate single-use hashed invite links for initial Org Manager(s)
  const creatorEmail = (user.email ?? "").trim().toLowerCase();
  const emailsToInvite = parsedEmails.emails.filter((email) => email !== creatorEmail);
  const skippedSelfEmail = parsedEmails.emails.includes(creatorEmail);

  if (emailsToInvite.length > 0) {
    const { data: adminRole } = await supabase
      .from("roles")
      .select("id, name")
      .eq("org_id", orgId)
      .eq("is_admin", true)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    const inviteLinks: Array<{
      email: string;
      invitePath: string;
      deliveryStatus: InviteDeliveryStatus;
      deliveryError?: string;
    }> = [];
    const inviteErrors: string[] = [];

    if (adminRole) {
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
      const baseUrl = buildAppBaseUrl();
      const inviterName =
        (user.user_metadata?.full_name as string | undefined) || user.email || null;

      for (const email of emailsToInvite) {
        const rawToken = crypto.randomBytes(24).toString("base64url");
        const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
        const invitePath = `/invite/${rawToken}`;

        const { data: insertedInvite, error: inviteErr } = await supabase
          .from("org_invitations")
          .insert({
            org_id: orgId,
            email,
            role_id: adminRole.id,
            unit_id: null,
            token_hash: tokenHash,
            invited_by: user.id,
            expires_at: expiresAt,
            delivery_status: "pending_manual",
          })
          .select("id")
          .single();

        if (inviteErr || !insertedInvite) {
          inviteErrors.push(`${email}: ${inviteErr?.message ?? "Failed to create invite"}`);
          continue;
        }

        const emailResult = await sendInvitationEmail({
          to: email,
          orgName: parsed.data.name,
          roleName: adminRole.name,
          unitName: null,
          inviterName,
          inviteUrl: `${baseUrl}${invitePath}`,
          expiresAtIso: expiresAt,
        });

        await supabase
          .from("org_invitations")
          .update({
            delivery_status: emailResult.status,
            last_sent_at: emailResult.status === "sent" ? new Date().toISOString() : null,
          })
          .eq("org_id", orgId)
          .eq("id", insertedInvite.id);

        await supabase.from("audit_logs").insert({
          org_id: orgId,
          actor_user_id: user.id,
          action: "member.invited",
          entity_type: "org_invitation",
          entity_id: insertedInvite.id,
          metadata: {
            email,
            role: "org_manager",
            source: "onboarding",
            delivery_status: emailResult.status,
          },
        });

        inviteLinks.push({
          email,
          invitePath,
          deliveryStatus: emailResult.status,
          deliveryError: emailResult.error,
        });
      }
    }

    revalidatePath("/onboarding");
    revalidatePath(`/org/${parsed.data.slug}/members`);

    const sentCount = inviteLinks.filter((i) => i.deliveryStatus === "sent").length;
    return {
      success:
        inviteErrors.length > 0
          ? `Workspace created, but some invites failed: ${inviteErrors.join("; ")}`
          : sentCount === inviteLinks.length && inviteLinks.length > 0
            ? `Workspace "${parsed.data.name}" created and invitation email(s) sent.`
            : `Workspace "${parsed.data.name}" created. Share any unsent single-use Organization Manager invite links below (valid for 7 days):`,
      createdOrgSlug: parsed.data.slug,
      createdOrgName: parsed.data.name,
      inviteLinks,
      skippedSelfEmail,
    };
  }

  revalidatePath("/onboarding");
  redirect(`/org/${parsed.data.slug}/dashboard`);
}

export async function signOutAction() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function signOutToRedirectAction(formData: FormData) {
  const raw = String(formData.get("redirectTo") ?? "/login");
  const safeTarget = raw.startsWith("/") && !raw.startsWith("//") ? raw : "/login";
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect(safeTarget);
}

const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const ALLOWED_LOGO_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

function matchesImageMagicBytes(buffer: Buffer, ext: string): boolean {
  if (buffer.length < 12) return false;
  if (ext === "png") {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (ext === "jpg") {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (ext === "webp") {
    return (
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  return false;
}

export interface BrandingActionState {
  error?: string;
  success?: string;
}

export async function updateOrgBrandingAction(
  _prev: BrandingActionState,
  formData: FormData
): Promise<BrandingActionState> {
  const orgSlug = String(formData.get("orgSlug") ?? "").trim();
  const brandColor = String(formData.get("brandColor") ?? "#1d4ed8").trim();
  const removeLogo = formData.get("removeLogo") === "true";
  const logoUrlInput = String(formData.get("logoUrl") ?? "").trim();
  const logoFile = formData.get("logoFile");

  if (!orgSlug) return { error: "Missing organization identifier." };
  if (!/^#[0-9a-fA-F]{6}$/.test(brandColor)) {
    return { error: "Brand color must be a valid hex code (e.g. #1d4ed8)." };
  }

  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  const { data: canManage } = await ctx.supabase.rpc("has_org_permission", {
    target_org_id: ctx.org.id,
    perm_key: "org.manage",
  });
  if (!canManage) {
    return { error: "You do not have permission to update organization branding." };
  }

  let nextLogoUrl: string | null = ctx.org.logo_url;

  if (removeLogo) {
    nextLogoUrl = null;
  } else if (logoFile instanceof File && logoFile.size > 0) {
    if (logoFile.size > MAX_LOGO_BYTES) {
      return { error: "Logo file must be 2 MB or smaller." };
    }
    const ext = ALLOWED_LOGO_TYPES[logoFile.type];
    if (!ext) {
      return { error: "Logo must be a PNG, JPEG, or WebP image (SVG uploads are disabled for XSS safety)." };
    }

    const buffer = Buffer.from(await logoFile.arrayBuffer());
    if (!matchesImageMagicBytes(buffer, ext)) {
      return { error: "Uploaded file contents do not match a valid PNG, JPEG, or WebP image." };
    }

    const path = `${ctx.org.id}/logo-${Date.now()}.${ext}`;
    const { error: uploadError } = await ctx.supabase.storage
      .from("oms-logos")
      .upload(path, buffer, { contentType: logoFile.type, upsert: true });

    if (uploadError) {
      return { error: `Logo upload failed: ${uploadError.message}` };
    }

    const { data: publicUrlData } = ctx.supabase.storage.from("oms-logos").getPublicUrl(path);
    nextLogoUrl = publicUrlData.publicUrl;
  } else if (logoUrlInput) {
    try {
      const parsedUrl = new URL(logoUrlInput);
      if (parsedUrl.protocol !== "https:") {
        return { error: "Logo URL must use HTTPS (https://)." };
      }
      nextLogoUrl = parsedUrl.toString();
    } catch {
      return { error: "Please enter a valid HTTPS logo image URL." };
    }
  }

  const { error } = await ctx.supabase
    .from("organizations")
    .update({ logo_url: nextLogoUrl, brand_color: brandColor })
    .eq("id", ctx.org.id);

  if (error) return { error: error.message };

  await ctx.supabase.from("audit_logs").insert({
    org_id: ctx.org.id,
    actor_user_id: ctx.user.id,
    action: "org.branding_updated",
    entity_type: "organization",
    entity_id: ctx.org.id,
    metadata: { brand_color: brandColor, has_logo: Boolean(nextLogoUrl) },
  });

  revalidatePath(`/org/${ctx.org.slug}`, "layout");
  revalidatePath(`/org/${ctx.org.slug}/settings`);
  revalidatePath("/onboarding");
  return { success: removeLogo ? "Logo removed and brand color saved." : "Organization branding saved." };
}
