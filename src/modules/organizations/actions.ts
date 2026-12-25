"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/database.types";
import { getTemplatePack } from "@/modules/templates/packs";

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
});

export interface ActionResult {
  error?: string;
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
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid organization details." };
  }

  const template = getTemplatePack(parsed.data.templateKey);
  if (!template) {
    return { error: "Selected template pack was not found." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("bootstrap_organization", {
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

  if (error) {
    if (error.message.includes("duplicate key")) {
      return { error: `The workspace URL "${parsed.data.slug}" is already taken.` };
    }
    return { error: error.message };
  }

  revalidatePath("/onboarding");
  redirect(`/org/${parsed.data.slug}/dashboard`);
}

export async function signOutAction() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/login");
}
