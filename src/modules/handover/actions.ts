"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { loadOrgWorkspace } from "@/modules/organizations/context";

export interface HandoverActionState {
  error?: string;
  success?: string;
}

const createHandoverSchema = z.object({
  orgSlug: z.string().min(1),
  roleTitle: z.string().trim().min(2).max(120),
  termLabel: z.string().trim().min(2).max(80),
  unitId: z.string().uuid().optional().or(z.literal("")),
  lessonsLearned: z.string().max(10000).default(""),
  credentialPointerGuidance: z.string().max(2000).default(""),
});

const signOffSchema = z.object({
  orgSlug: z.string().min(1),
  handoverId: z.string().uuid(),
  signerRole: z.enum(["outgoing", "incoming", "reviewer"]),
  note: z.string().trim().max(400).optional(),
});

export async function createHandoverAction(
  _prev: HandoverActionState,
  formData: FormData
): Promise<HandoverActionState> {
  const parsed = createHandoverSchema.safeParse({
    orgSlug: formData.get("orgSlug"),
    roleTitle: formData.get("roleTitle"),
    termLabel: formData.get("termLabel"),
    unitId: formData.get("unitId") || "",
    lessonsLearned: formData.get("lessonsLearned") || "",
    credentialPointerGuidance: formData.get("credentialPointerGuidance") || "",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid handover details." };
  }

  const ctx = await loadOrgWorkspace(parsed.data.orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  const { data: handover, error } = await ctx.supabase
    .from("handovers")
    .insert({
      org_id: ctx.org.id,
      role_title: parsed.data.roleTitle,
      term_label: parsed.data.termLabel,
      unit_id: parsed.data.unitId || null,
      outgoing_membership_id: ctx.membership.id,
      lessons_learned: parsed.data.lessonsLearned,
      credential_pointer_guidance: parsed.data.credentialPointerGuidance,
      state: "in_review",
    })
    .select("id")
    .single();

  if (error || !handover) return { error: error?.message ?? "Could not create handover." };

  await ctx.supabase.from("handover_items").insert([
    {
      org_id: ctx.org.id,
      handover_id: handover.id,
      item_type: "checklist",
      title: "Review all open tasks and reassign owners",
      sort_order: 0,
    },
    {
      org_id: ctx.org.id,
      handover_id: handover.id,
      item_type: "checklist",
      title: "Share vault/credential-manager transfer instructions (never passwords)",
      sort_order: 1,
    },
    {
      org_id: ctx.org.id,
      handover_id: handover.id,
      item_type: "checklist",
      title: "Link key meeting minutes, active decisions, and recurring deadlines",
      sort_order: 2,
    },
  ]);

  revalidatePath(`/org/${ctx.org.slug}/handovers`);
  return { success: "Handover record created with starter checklist." };
}

export async function signOffHandoverAction(
  _prev: HandoverActionState,
  formData: FormData
): Promise<HandoverActionState> {
  const parsed = signOffSchema.safeParse({
    orgSlug: formData.get("orgSlug"),
    handoverId: formData.get("handoverId"),
    signerRole: formData.get("signerRole"),
    note: formData.get("note") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid sign-off input." };
  }

  const ctx = await loadOrgWorkspace(parsed.data.orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  const { error } = await ctx.supabase.from("handover_signoffs").insert({
    org_id: ctx.org.id,
    handover_id: parsed.data.handoverId,
    signer_membership_id: ctx.membership.id,
    signer_role: parsed.data.signerRole,
    note: parsed.data.note ?? null,
  });

  if (error) return { error: error.message };

  const { data: signoffs } = await ctx.supabase
    .from("handover_signoffs")
    .select("signer_role")
    .eq("org_id", ctx.org.id)
    .eq("handover_id", parsed.data.handoverId);

  const roles = new Set((signoffs ?? []).map((s) => s.signer_role));
  const fullySigned = roles.has("outgoing") && (roles.has("incoming") || roles.has("reviewer"));

  if (fullySigned) {
    await ctx.supabase
      .from("handovers")
      .update({ state: "signed_off", signed_off_at: new Date().toISOString() })
      .eq("org_id", ctx.org.id)
      .eq("id", parsed.data.handoverId);
  }

  await ctx.supabase.from("audit_logs").insert({
    org_id: ctx.org.id,
    actor_user_id: ctx.user.id,
    action: fullySigned ? "handover.signed_off" : "handover.signoff_added",
    entity_type: "handover",
    entity_id: parsed.data.handoverId,
    metadata: { signer_role: parsed.data.signerRole, fully_signed: fullySigned },
  });

  revalidatePath(`/org/${ctx.org.slug}/handovers`);
  return {
    success: fullySigned
      ? "Handover completed with dual sign-off."
      : "Sign-off recorded. Awaiting matching outgoing/incoming confirmation.",
  };
}
