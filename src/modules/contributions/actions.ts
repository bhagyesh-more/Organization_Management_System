"use server";

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { loadOrgWorkspace } from "@/modules/organizations/context";

export interface ContributionActionState {
  error?: string;
  success?: string;
}

const submitContributionSchema = z.object({
  orgSlug: z.string().min(1),
  categoryId: z.string().uuid(),
  title: z.string().trim().min(2).max(160),
  summary: z.string().trim().max(1000).default(""),
  hoursContributed: z.string().optional().or(z.literal("")),
  occurredOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  evidenceUrl: z.string().trim().url().optional().or(z.literal("")),
  unitId: z.string().uuid().optional().or(z.literal("")),
});

const verifyContributionSchema = z.object({
  orgSlug: z.string().min(1),
  contributionId: z.string().uuid(),
  decision: z.enum(["verified", "rejected"]),
  reviewerNote: z.string().trim().max(400).optional(),
  generatePublicProof: z.boolean().optional(),
});

export async function submitContributionAction(
  _prev: ContributionActionState,
  formData: FormData
): Promise<ContributionActionState> {
  const parsed = submitContributionSchema.safeParse({
    orgSlug: formData.get("orgSlug"),
    categoryId: formData.get("categoryId"),
    title: formData.get("title"),
    summary: formData.get("summary") || "",
    hoursContributed: formData.get("hoursContributed") || "",
    occurredOn: formData.get("occurredOn"),
    evidenceUrl: formData.get("evidenceUrl") || "",
    unitId: formData.get("unitId") || "",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid contribution entry." };
  }

  const ctx = await loadOrgWorkspace(parsed.data.orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  const { data: category } = await ctx.supabase
    .from("contribution_categories")
    .select("requires_evidence, name")
    .eq("org_id", ctx.org.id)
    .eq("id", parsed.data.categoryId)
    .maybeSingle();

  if (!category) return { error: "Selected contribution category was not found." };
  if (category.requires_evidence && !parsed.data.evidenceUrl) {
    return { error: `An evidence link is required for "${category.name}".` };
  }

  const rawHours = parsed.data.hoursContributed?.trim();
  const hours = rawHours ? Number(rawHours) : null;
  if (hours !== null && (!Number.isFinite(hours) || hours < 0 || hours > 1000)) {
    return { error: "Hours contributed must be between 0 and 1000." };
  }

  const { error } = await ctx.supabase.from("contributions").insert({
    org_id: ctx.org.id,
    membership_id: ctx.membership.id,
    category_id: parsed.data.categoryId,
    unit_id: parsed.data.unitId || null,
    title: parsed.data.title,
    summary: parsed.data.summary,
    hours_contributed: hours,
    occurred_on: parsed.data.occurredOn,
    evidence_url: parsed.data.evidenceUrl || null,
    verification_status: "pending",
  });

  if (error) return { error: error.message };

  revalidatePath(`/org/${ctx.org.slug}/contributions`);
  return { success: "Contribution submitted for verification." };
}

export async function reviewContributionAction(
  _prev: ContributionActionState,
  formData: FormData
): Promise<ContributionActionState> {
  const parsed = verifyContributionSchema.safeParse({
    orgSlug: formData.get("orgSlug"),
    contributionId: formData.get("contributionId"),
    decision: formData.get("decision"),
    reviewerNote: formData.get("reviewerNote") || undefined,
    generatePublicProof: formData.get("generatePublicProof") === "on",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid review input." };
  }

  const ctx = await loadOrgWorkspace(parsed.data.orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  const token =
    parsed.data.decision === "verified" && parsed.data.generatePublicProof
      ? crypto.randomBytes(18).toString("base64url")
      : null;

  const { error } = await ctx.supabase
    .from("contributions")
    .update({
      verification_status: parsed.data.decision,
      verified_by_user_id: ctx.user.id,
      verified_at: new Date().toISOString(),
      reviewer_note: parsed.data.reviewerNote ?? null,
      ...(token ? { public_verify_token: token } : {}),
    })
    .eq("org_id", ctx.org.id)
    .eq("id", parsed.data.contributionId);

  if (error) return { error: error.message };

  await ctx.supabase.from("audit_logs").insert({
    org_id: ctx.org.id,
    actor_user_id: ctx.user.id,
    action: `contribution.${parsed.data.decision}`,
    entity_type: "contribution",
    entity_id: parsed.data.contributionId,
    metadata: { has_public_proof: Boolean(token) },
  });

  revalidatePath(`/org/${ctx.org.slug}/contributions`);
  return {
    success:
      parsed.data.decision === "verified"
        ? "Contribution verified."
        : "Contribution marked rejected.",
  };
}
