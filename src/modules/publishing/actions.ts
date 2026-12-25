"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { loadOrgWorkspace } from "@/modules/organizations/context";
import { generatePublicApiToken } from "@/modules/publishing/tokens";

export interface PublishActionState {
  error?: string;
  success?: string;
  rawToken?: string;
}

const createItemSchema = z.object({
  orgSlug: z.string().min(1),
  resourceType: z.enum(["announcement", "event", "achievement"]),
  title: z.string().trim().min(2).max(160),
  summary: z.string().trim().max(1000).default(""),
  eventDate: z.string().optional().or(z.literal("")),
});

const transitionSchema = z.object({
  orgSlug: z.string().min(1),
  itemId: z.string().uuid(),
  nextState: z.enum(["draft", "approved", "published", "unpublished"]),
});

const createTokenSchema = z.object({
  orgSlug: z.string().min(1),
  name: z.string().trim().min(2).max(80),
});

function toSlug(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || `item-${Date.now()}`
  );
}

export async function createPublishItemAction(
  _prev: PublishActionState,
  formData: FormData
): Promise<PublishActionState> {
  const parsed = createItemSchema.safeParse({
    orgSlug: formData.get("orgSlug"),
    resourceType: formData.get("resourceType"),
    title: formData.get("title"),
    summary: formData.get("summary") || "",
    eventDate: formData.get("eventDate") || "",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid publish item." };
  }

  const ctx = await loadOrgWorkspace(parsed.data.orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  const { error } = await ctx.supabase.from("org_publish_queue").insert({
    org_id: ctx.org.id,
    resource_type: parsed.data.resourceType,
    slug: `${toSlug(parsed.data.title)}-${Date.now().toString(36).slice(-4)}`,
    title: parsed.data.title,
    public_payload: {
      summary: parsed.data.summary,
      ...(parsed.data.eventDate ? { eventDate: parsed.data.eventDate } : {}),
    },
    state: "draft",
  });

  if (error) return { error: error.message };

  revalidatePath(`/org/${ctx.org.slug}/publishing`);
  return { success: "Draft added to publishing staging queue." };
}

export async function transitionPublishStateAction(formData: FormData) {
  const parsed = transitionSchema.safeParse({
    orgSlug: formData.get("orgSlug"),
    itemId: formData.get("itemId"),
    nextState: formData.get("nextState"),
  });
  if (!parsed.success) return;

  const ctx = await loadOrgWorkspace(parsed.data.orgSlug);
  if (!ctx) return;

  const now = new Date().toISOString();
  await ctx.supabase
    .from("org_publish_queue")
    .update({
      state: parsed.data.nextState,
      ...(parsed.data.nextState === "approved" || parsed.data.nextState === "published"
        ? { approved_by_user_id: ctx.user.id }
        : {}),
      ...(parsed.data.nextState === "published" ? { published_at: now } : {}),
    })
    .eq("org_id", ctx.org.id)
    .eq("id", parsed.data.itemId);

  await ctx.supabase.from("audit_logs").insert({
    org_id: ctx.org.id,
    actor_user_id: ctx.user.id,
    action: `publish.${parsed.data.nextState}`,
    entity_type: "org_publish_queue",
    entity_id: parsed.data.itemId,
  });

  revalidatePath(`/org/${ctx.org.slug}/publishing`);
}

export async function createApiTokenAction(
  _prev: PublishActionState,
  formData: FormData
): Promise<PublishActionState> {
  const parsed = createTokenSchema.safeParse({
    orgSlug: formData.get("orgSlug"),
    name: formData.get("name"),
  });
  if (!parsed.success) return { error: "Token label is required." };

  const ctx = await loadOrgWorkspace(parsed.data.orgSlug);
  if (!ctx) return { error: "Workspace not found or unauthorized." };

  const { rawToken, tokenPrefix, tokenHash } = generatePublicApiToken();
  const { error } = await ctx.supabase.from("org_api_tokens").insert({
    org_id: ctx.org.id,
    name: parsed.data.name,
    token_prefix: tokenPrefix,
    token_hash: tokenHash,
    scopes: ["public:read"],
  });

  if (error) return { error: error.message };

  await ctx.supabase.from("audit_logs").insert({
    org_id: ctx.org.id,
    actor_user_id: ctx.user.id,
    action: "api_token.created",
    entity_type: "org_api_token",
    metadata: { name: parsed.data.name, prefix: tokenPrefix },
  });

  revalidatePath(`/org/${ctx.org.slug}/publishing`);
  return {
    success: "Read-only API token created. Copy it now — it will never be shown again.",
    rawToken,
  };
}

export async function revokeApiTokenAction(formData: FormData) {
  const orgSlug = String(formData.get("orgSlug") ?? "");
  const tokenId = String(formData.get("tokenId") ?? "");
  if (!orgSlug || !tokenId) return;

  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) return;

  await ctx.supabase
    .from("org_api_tokens")
    .update({ revoked_at: new Date().toISOString() })
    .eq("org_id", ctx.org.id)
    .eq("id", tokenId);

  revalidatePath(`/org/${ctx.org.slug}/publishing`);
}
