"use server";

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/database.types";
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
  inviteLinks?: Array<{ email: string; invitePath: string }>;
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
      .select("id")
      .eq("org_id", orgId)
      .eq("is_admin", true)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    const inviteLinks: Array<{ email: string; invitePath: string }> = [];
    const inviteErrors: string[] = [];

    if (adminRole) {
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
      for (const email of emailsToInvite) {
        const rawToken = crypto.randomBytes(24).toString("base64url");
        const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");

        const { error: inviteErr } = await supabase.from("org_invitations").insert({
          org_id: orgId,
          email,
          role_id: adminRole.id,
          unit_id: null,
          token_hash: tokenHash,
          invited_by: user.id,
          expires_at: expiresAt,
        });

        if (inviteErr) {
          inviteErrors.push(`${email}: ${inviteErr.message}`);
          continue;
        }

        await supabase.from("audit_logs").insert({
          org_id: orgId,
          actor_user_id: user.id,
          action: "member.invited",
          entity_type: "org_invitation",
          metadata: { email, role: "org_manager", source: "onboarding" },
        });

        inviteLinks.push({ email, invitePath: `/invite/${rawToken}` });
      }
    }

    revalidatePath("/onboarding");
    revalidatePath(`/org/${parsed.data.slug}/members`);

    return {
      success:
        inviteErrors.length > 0
          ? `Workspace created, but some invites failed: ${inviteErrors.join("; ")}`
          : `Workspace "${parsed.data.name}" created. Share these single-use Organization Manager invite links (valid for 7 days):`,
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
