"use server";

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { loadOrgWorkspace } from "@/modules/organizations/context";
import { extractMentionedUserIds, type ChatMessageView } from "@/modules/chat/helpers";
import { loadChannelMessages } from "@/modules/chat/queries";
import type { Json } from "@/lib/supabase/database.types";

export interface ChatActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

const sendMessageSchema = z.object({
  orgSlug: z.string().min(1),
  channelId: z.string().uuid(),
  body: z.string().max(4000).default(""),
  replyToMessageId: z.string().uuid().nullable().optional(),
  attachmentPath: z.string().max(400).nullable().optional(),
  attachmentName: z.string().max(160).nullable().optional(),
  attachmentMime: z.string().max(140).nullable().optional(),
  attachmentSize: z.number().int().positive().max(5242880).nullable().optional(),
});

export async function sendChatMessageAction(
  input: z.infer<typeof sendMessageSchema>
): Promise<ChatActionResult<{ messageId: string }>> {
  const parsed = sendMessageSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid message." };
  }

  const trimmed = parsed.data.body.trim();
  if (!trimmed && !parsed.data.attachmentPath) {
    return { ok: false, error: "Write a message or attach a file." };
  }

  const ctx = await loadOrgWorkspace(parsed.data.orgSlug);
  if (!ctx) return { ok: false, error: "Workspace not found or unauthorized." };

  const [{ data: channel }, { data: orgMembers }] = await Promise.all([
    ctx.supabase
      .from("chat_channels")
      .select("id, name, kind")
      .eq("org_id", ctx.org.id)
      .eq("id", parsed.data.channelId)
      .maybeSingle(),
    ctx.supabase
      .from("org_memberships")
      .select("user_id")
      .eq("org_id", ctx.org.id)
      .eq("status", "active"),
  ]);

  if (!channel) return { ok: false, error: "Channel not found or access denied." };

  if (parsed.data.attachmentPath) {
    const expectedPrefix = `${ctx.org.id}/${parsed.data.channelId}/`;
    if (!parsed.data.attachmentPath.startsWith(expectedPrefix)) {
      return { ok: false, error: "Invalid attachment path." };
    }
  }

  const candidateUserIds = (orgMembers ?? []).map((m) => m.user_id);
  const { data: candidateProfiles } =
    candidateUserIds.length > 0
      ? await ctx.supabase
          .from("profiles")
          .select("id, full_name, email")
          .in("id", candidateUserIds)
      : { data: [] as Array<{ id: string; full_name: string; email: string }> };
  const candidateProfileMap = new Map((candidateProfiles ?? []).map((p) => [p.id, p]));

  const mentionCandidates = (orgMembers ?? []).map((m) => {
    const p = candidateProfileMap.get(m.user_id);
    return {
      userId: m.user_id,
      name: p?.full_name?.trim() || "",
      email: p?.email ?? "",
    };
  });
  const mentionedUserIds = extractMentionedUserIds(trimmed, mentionCandidates, ctx.user.id);

  const { data: inserted, error } = await ctx.supabase
    .from("chat_messages")
    .insert({
      org_id: ctx.org.id,
      channel_id: parsed.data.channelId,
      sender_user_id: ctx.user.id,
      sender_membership_id: ctx.membership.id,
      body: trimmed,
      reply_to_message_id: parsed.data.replyToMessageId || null,
      mentioned_user_ids: mentionedUserIds,
      attachment_path: parsed.data.attachmentPath || null,
      attachment_name: parsed.data.attachmentName || null,
      attachment_mime: parsed.data.attachmentMime || null,
      attachment_size: parsed.data.attachmentSize || null,
    })
    .select("id")
    .single();

  if (error || !inserted) {
    return { ok: false, error: error?.message ?? "Could not send message." };
  }

  // Mark sender's own read cursor up to now
  await markChannelReadInternal(ctx, parsed.data.channelId, channel.kind);

  // Send in-app notifications to @mentioned users (only for users who can access the channel)
  if (mentionedUserIds.length > 0 && channel.kind !== "dm") {
    const senderProfile = mentionCandidates.find((m) => m.userId === ctx.user.id);
    const senderLabel = senderProfile?.name || senderProfile?.email || "A teammate";
    const snippet = trimmed.slice(0, 140);

    // Restrict mentions on group channels to actual group participants
    let allowedRecipientIds = mentionedUserIds;
    if (channel.kind === "group") {
      const { data: groupMembers } = await ctx.supabase
        .from("chat_channel_members")
        .select("user_id")
        .eq("org_id", ctx.org.id)
        .eq("channel_id", channel.id);
      const memberSet = new Set((groupMembers ?? []).map((g) => g.user_id));
      allowedRecipientIds = mentionedUserIds.filter((uid) => memberSet.has(uid));
    }

    if (allowedRecipientIds.length > 0) {
      await ctx.supabase.from("notifications").insert(
        allowedRecipientIds.map((recipientUserId) => ({
          org_id: ctx.org.id,
          recipient_user_id: recipientUserId,
          title: `${senderLabel} mentioned you in #${channel.name}`,
          body: snippet,
          link_path: `/org/${ctx.org.slug}/chat?c=${channel.id}`,
        }))
      );
    }
  }

  return { ok: true, data: { messageId: inserted.id } };
}

async function markChannelReadInternal(
  ctx: NonNullable<Awaited<ReturnType<typeof loadOrgWorkspace>>>,
  channelId: string,
  channelKind: string
) {
  const nowIso = new Date().toISOString();
  const { data: existing } = await ctx.supabase
    .from("chat_channel_members")
    .select("id")
    .eq("channel_id", channelId)
    .eq("user_id", ctx.user.id)
    .maybeSingle();

  if (existing) {
    await ctx.supabase
      .from("chat_channel_members")
      .update({ last_read_at: nowIso })
      .eq("id", existing.id);
  } else if (channelKind !== "dm" && channelKind !== "group") {
    await ctx.supabase.from("chat_channel_members").insert({
      org_id: ctx.org.id,
      channel_id: channelId,
      user_id: ctx.user.id,
      membership_id: ctx.membership.id,
      role: "member",
      last_read_at: nowIso,
    });
  }
}

export async function markChannelReadAction(
  orgSlug: string,
  channelId: string
): Promise<ChatActionResult> {
  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) return { ok: false, error: "Unauthorized" };

  const { data: channel } = await ctx.supabase
    .from("chat_channels")
    .select("id, kind")
    .eq("org_id", ctx.org.id)
    .eq("id", channelId)
    .maybeSingle();

  if (!channel) return { ok: false, error: "Channel not found." };
  await markChannelReadInternal(ctx, channelId, channel.kind);
  return { ok: true };
}

export async function editChatMessageAction(input: {
  orgSlug: string;
  messageId: string;
  body: string;
}): Promise<ChatActionResult> {
  const body = input.body.trim();
  if (!body || body.length > 4000) {
    return { ok: false, error: "Message must be between 1 and 4000 characters." };
  }
  const ctx = await loadOrgWorkspace(input.orgSlug);
  if (!ctx) return { ok: false, error: "Unauthorized" };

  const { error } = await ctx.supabase
    .from("chat_messages")
    .update({ body, edited_at: new Date().toISOString() })
    .eq("org_id", ctx.org.id)
    .eq("id", input.messageId)
    .eq("sender_user_id", ctx.user.id)
    .is("deleted_at", null);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function deleteChatMessageAction(input: {
  orgSlug: string;
  messageId: string;
}): Promise<ChatActionResult> {
  const ctx = await loadOrgWorkspace(input.orgSlug);
  if (!ctx) return { ok: false, error: "Unauthorized" };

  const { error } = await ctx.supabase
    .from("chat_messages")
    .update({ deleted_at: new Date().toISOString(), body: "", pinned_at: null })
    .eq("org_id", ctx.org.id)
    .eq("id", input.messageId);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function togglePinMessageAction(input: {
  orgSlug: string;
  messageId: string;
  pinned: boolean;
}): Promise<ChatActionResult> {
  const ctx = await loadOrgWorkspace(input.orgSlug);
  if (!ctx) return { ok: false, error: "Unauthorized" };

  const { error } = await ctx.supabase
    .from("chat_messages")
    .update({
      pinned_at: input.pinned ? new Date().toISOString() : null,
      pinned_by_user_id: input.pinned ? ctx.user.id : null,
    })
    .eq("org_id", ctx.org.id)
    .eq("id", input.messageId);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function toggleReactionAction(input: {
  orgSlug: string;
  channelId: string;
  messageId: string;
  emoji: string;
}): Promise<ChatActionResult> {
  const emoji = input.emoji.trim();
  if (!emoji || emoji.length > 16) return { ok: false, error: "Invalid reaction." };
  const ctx = await loadOrgWorkspace(input.orgSlug);
  if (!ctx) return { ok: false, error: "Unauthorized" };

  const { data: existing } = await ctx.supabase
    .from("chat_message_reactions")
    .select("id")
    .eq("org_id", ctx.org.id)
    .eq("message_id", input.messageId)
    .eq("user_id", ctx.user.id)
    .eq("emoji", emoji)
    .maybeSingle();

  if (existing) {
    const { error } = await ctx.supabase
      .from("chat_message_reactions")
      .delete()
      .eq("id", existing.id);
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }

  const { error } = await ctx.supabase.from("chat_message_reactions").insert({
    org_id: ctx.org.id,
    channel_id: input.channelId,
    message_id: input.messageId,
    user_id: ctx.user.id,
    emoji,
  });

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

const createPollSchema = z.object({
  orgSlug: z.string().min(1),
  channelId: z.string().uuid(),
  question: z.string().trim().min(2, "Poll question must be at least 2 characters.").max(240),
  options: z.array(z.string().trim().min(1).max(100)).min(2, "Provide at least 2 options.").max(10),
  allowMultiple: z.boolean().default(false),
});

export async function createPollAction(
  input: z.infer<typeof createPollSchema>
): Promise<ChatActionResult<{ messageId: string; pollId: string }>> {
  const parsed = createPollSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid poll." };
  }

  const ctx = await loadOrgWorkspace(parsed.data.orgSlug);
  if (!ctx) return { ok: false, error: "Unauthorized" };

  const { data: msg, error: msgErr } = await ctx.supabase
    .from("chat_messages")
    .insert({
      org_id: ctx.org.id,
      channel_id: parsed.data.channelId,
      sender_user_id: ctx.user.id,
      sender_membership_id: ctx.membership.id,
      body: `Poll: ${parsed.data.question}`,
    })
    .select("id")
    .single();

  if (msgErr || !msg) return { ok: false, error: msgErr?.message ?? "Could not create poll." };

  const options = parsed.data.options.map((label, idx) => ({
    id: `opt_${idx + 1}_${crypto.randomBytes(2).toString("hex")}`,
    label,
  }));

  const { data: poll, error: pollErr } = await ctx.supabase
    .from("chat_polls")
    .insert({
      org_id: ctx.org.id,
      channel_id: parsed.data.channelId,
      message_id: msg.id,
      question: parsed.data.question,
      options: options as unknown as NonNullable<Json>,
      allow_multiple: parsed.data.allowMultiple,
      created_by_user_id: ctx.user.id,
    })
    .select("id")
    .single();

  if (pollErr || !poll) {
    await ctx.supabase
      .from("chat_messages")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", msg.id);
    return { ok: false, error: pollErr?.message ?? "Could not create poll." };
  }

  return { ok: true, data: { messageId: msg.id, pollId: poll.id } };
}

export async function votePollAction(input: {
  orgSlug: string;
  channelId: string;
  pollId: string;
  optionId: string;
}): Promise<ChatActionResult> {
  const ctx = await loadOrgWorkspace(input.orgSlug);
  if (!ctx) return { ok: false, error: "Unauthorized" };

  const { data: poll } = await ctx.supabase
    .from("chat_polls")
    .select("id, allow_multiple, closed_at")
    .eq("org_id", ctx.org.id)
    .eq("id", input.pollId)
    .maybeSingle();

  if (!poll) return { ok: false, error: "Poll not found." };
  if (poll.closed_at) return { ok: false, error: "This poll is closed." };

  const { data: myVotes } = await ctx.supabase
    .from("chat_poll_votes")
    .select("id, option_id")
    .eq("org_id", ctx.org.id)
    .eq("poll_id", input.pollId)
    .eq("user_id", ctx.user.id);

  const existingSame = (myVotes ?? []).find((v) => v.option_id === input.optionId);
  if (existingSame) {
    const { error } = await ctx.supabase
      .from("chat_poll_votes")
      .delete()
      .eq("id", existingSame.id);
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }

  if (!poll.allow_multiple && (myVotes ?? []).length > 0) {
    await ctx.supabase
      .from("chat_poll_votes")
      .delete()
      .eq("org_id", ctx.org.id)
      .eq("poll_id", input.pollId)
      .eq("user_id", ctx.user.id);
  }

  const { error } = await ctx.supabase.from("chat_poll_votes").insert({
    org_id: ctx.org.id,
    channel_id: input.channelId,
    poll_id: input.pollId,
    user_id: ctx.user.id,
    option_id: input.optionId,
  });

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function closePollAction(input: {
  orgSlug: string;
  pollId: string;
}): Promise<ChatActionResult> {
  const ctx = await loadOrgWorkspace(input.orgSlug);
  if (!ctx) return { ok: false, error: "Unauthorized" };

  const { error } = await ctx.supabase
    .from("chat_polls")
    .update({ closed_at: new Date().toISOString() })
    .eq("org_id", ctx.org.id)
    .eq("id", input.pollId);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function startDmChannelAction(
  orgSlug: string,
  otherMembershipId: string
): Promise<ChatActionResult<{ channelId: string }>> {
  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) return { ok: false, error: "Unauthorized" };

  const { data: channelId, error } = await ctx.supabase.rpc("get_or_create_dm_channel", {
    target_org_id: ctx.org.id,
    other_membership_id: otherMembershipId,
  });

  if (error || !channelId) {
    return { ok: false, error: error?.message ?? "Could not start direct message." };
  }

  revalidatePath(`/org/${ctx.org.slug}/chat`);
  return { ok: true, data: { channelId } };
}

export async function createGroupChannelAction(input: {
  orgSlug: string;
  name: string;
  description?: string;
  memberMembershipIds: string[];
}): Promise<ChatActionResult<{ channelId: string }>> {
  const ctx = await loadOrgWorkspace(input.orgSlug);
  if (!ctx) return { ok: false, error: "Unauthorized" };

  const { data: channelId, error } = await ctx.supabase.rpc("create_group_chat_channel", {
    target_org_id: ctx.org.id,
    channel_name: input.name,
    channel_description: input.description ?? "",
    member_membership_ids: input.memberMembershipIds,
  });

  if (error || !channelId) {
    return { ok: false, error: error?.message ?? "Could not create group chat." };
  }

  revalidatePath(`/org/${ctx.org.slug}/chat`);
  return { ok: true, data: { channelId } };
}

export async function openProjectChannelAction(
  orgSlug: string,
  projectId: string
): Promise<ChatActionResult<{ channelId: string }>> {
  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) return { ok: false, error: "Unauthorized" };

  const { data: channelId, error } = await ctx.supabase.rpc("get_or_create_project_chat_channel", {
    target_org_id: ctx.org.id,
    target_project_id: projectId,
  });

  if (error || !channelId) {
    return { ok: false, error: error?.message ?? "Could not open project channel." };
  }

  revalidatePath(`/org/${ctx.org.slug}/chat`);
  return { ok: true, data: { channelId } };
}

export async function addGroupMembersAction(input: {
  orgSlug: string;
  channelId: string;
  memberMembershipIds: string[];
}): Promise<ChatActionResult> {
  const ctx = await loadOrgWorkspace(input.orgSlug);
  if (!ctx) return { ok: false, error: "Unauthorized" };

  const { data: orgMembers } = await ctx.supabase
    .from("org_memberships")
    .select("id, user_id")
    .eq("org_id", ctx.org.id)
    .eq("status", "active")
    .in("id", input.memberMembershipIds);

  if (!orgMembers || orgMembers.length === 0) {
    return { ok: false, error: "Select at least one active member." };
  }

  const { error } = await ctx.supabase.from("chat_channel_members").upsert(
    orgMembers.map((m) => ({
      org_id: ctx.org.id,
      channel_id: input.channelId,
      user_id: m.user_id,
      membership_id: m.id,
      role: "member",
    })),
    { onConflict: "channel_id,user_id", ignoreDuplicates: true }
  );

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function toggleChannelReadOnlyAction(input: {
  orgSlug: string;
  channelId: string;
  isReadOnly: boolean;
}): Promise<ChatActionResult> {
  const ctx = await loadOrgWorkspace(input.orgSlug);
  if (!ctx) return { ok: false, error: "Unauthorized" };

  const { error } = await ctx.supabase
    .from("chat_channels")
    .update({ is_read_only: input.isReadOnly })
    .eq("org_id", ctx.org.id)
    .eq("id", input.channelId);

  if (error) return { ok: false, error: error.message };
  revalidatePath(`/org/${ctx.org.slug}/chat`);
  return { ok: true };
}

export async function toggleChannelMuteAction(input: {
  orgSlug: string;
  channelId: string;
  muted: boolean;
}): Promise<ChatActionResult> {
  const ctx = await loadOrgWorkspace(input.orgSlug);
  if (!ctx) return { ok: false, error: "Unauthorized" };

  const { data: channel } = await ctx.supabase
    .from("chat_channels")
    .select("id, kind")
    .eq("org_id", ctx.org.id)
    .eq("id", input.channelId)
    .maybeSingle();

  if (!channel) return { ok: false, error: "Channel not found." };

  const { data: existing } = await ctx.supabase
    .from("chat_channel_members")
    .select("id")
    .eq("channel_id", input.channelId)
    .eq("user_id", ctx.user.id)
    .maybeSingle();

  if (existing) {
    const { error } = await ctx.supabase
      .from("chat_channel_members")
      .update({ muted: input.muted })
      .eq("id", existing.id);
    if (error) return { ok: false, error: error.message };
  } else if (channel.kind !== "dm" && channel.kind !== "group") {
    const { error } = await ctx.supabase.from("chat_channel_members").insert({
      org_id: ctx.org.id,
      channel_id: input.channelId,
      user_id: ctx.user.id,
      membership_id: ctx.membership.id,
      role: "member",
      muted: input.muted,
    });
    if (error) return { ok: false, error: error.message };
  }

  return { ok: true };
}

export async function leaveGroupChannelAction(input: {
  orgSlug: string;
  channelId: string;
}): Promise<ChatActionResult> {
  const ctx = await loadOrgWorkspace(input.orgSlug);
  if (!ctx) return { ok: false, error: "Unauthorized" };

  const { error } = await ctx.supabase
    .from("chat_channel_members")
    .delete()
    .eq("org_id", ctx.org.id)
    .eq("channel_id", input.channelId)
    .eq("user_id", ctx.user.id);

  if (error) return { ok: false, error: error.message };
  revalidatePath(`/org/${ctx.org.slug}/chat`);
  return { ok: true };
}

export async function removeGroupMemberAction(input: {
  orgSlug: string;
  channelId: string;
  targetUserId: string;
}): Promise<ChatActionResult> {
  const ctx = await loadOrgWorkspace(input.orgSlug);
  if (!ctx) return { ok: false, error: "Unauthorized" };

  if (input.targetUserId === ctx.user.id) {
    return { ok: false, error: "Use Leave group to remove yourself." };
  }

  const { error } = await ctx.supabase
    .from("chat_channel_members")
    .delete()
    .eq("org_id", ctx.org.id)
    .eq("channel_id", input.channelId)
    .eq("user_id", input.targetUserId);

  if (error) return { ok: false, error: error.message };
  revalidatePath(`/org/${ctx.org.slug}/chat`);
  return { ok: true };
}

export async function convertMessageToTaskAction(input: {
  orgSlug: string;
  messageId: string;
  title: string;
  assigneeMembershipId?: string | null;
  dueDate?: string | null;
  priority?: "critical" | "high" | "medium" | "low";
}): Promise<ChatActionResult<{ taskId: string }>> {
  const title = input.title.trim();
  if (title.length < 2 || title.length > 180) {
    return { ok: false, error: "Task title must be 2–180 characters." };
  }

  const ctx = await loadOrgWorkspace(input.orgSlug);
  if (!ctx) return { ok: false, error: "Unauthorized" };

  const { data: msg } = await ctx.supabase
    .from("chat_messages")
    .select("id, channel_id, body")
    .eq("org_id", ctx.org.id)
    .eq("id", input.messageId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!msg) return { ok: false, error: "Message not found or access denied." };

  const { data: channel } = await ctx.supabase
    .from("chat_channels")
    .select("name, unit_id, project_id")
    .eq("org_id", ctx.org.id)
    .eq("id", msg.channel_id)
    .maybeSingle();

  const defaultStatus = ctx.statuses.find((s) => s.is_default) ?? ctx.statuses[0];
  if (!defaultStatus) return { ok: false, error: "No default workflow status configured." };

  const { data: task, error } = await ctx.supabase
    .from("tasks")
    .insert({
      org_id: ctx.org.id,
      title,
      description: `Created from chat #${channel?.name ?? "channel"}:\n\n> ${msg.body.slice(0, 600)}`,
      status_id: defaultStatus.id,
      priority: input.priority ?? "medium",
      unit_id: channel?.unit_id ?? null,
      project_id: channel?.project_id ?? null,
      due_at: input.dueDate ? new Date(`${input.dueDate}T18:00:00Z`).toISOString() : null,
      created_by_membership_id: ctx.membership.id,
    })
    .select("id")
    .single();

  if (error || !task) return { ok: false, error: error?.message ?? "Could not create task." };

  await ctx.supabase.from("task_status_history").insert({
    org_id: ctx.org.id,
    task_id: task.id,
    from_status_id: null,
    to_status_id: defaultStatus.id,
    changed_by_user_id: ctx.user.id,
    reason: `Converted from chat message (${msg.id})`,
  });

  if (input.assigneeMembershipId) {
    const { data: canAssign } = await ctx.supabase.rpc("has_org_permission", {
      target_org_id: ctx.org.id,
      perm_key: "task.assign",
      target_unit_id: channel?.unit_id ?? undefined,
    });
    if (canAssign || ctx.isAdmin) {
      await ctx.supabase.from("task_assignees").insert({
        org_id: ctx.org.id,
        task_id: task.id,
        membership_id: input.assigneeMembershipId,
      });
    }
  }

  await ctx.supabase
    .from("chat_messages")
    .update({ linked_task_id: task.id })
    .eq("org_id", ctx.org.id)
    .eq("id", msg.id);

  revalidatePath(`/org/${ctx.org.slug}/tasks`);
  return { ok: true, data: { taskId: task.id } };
}

export async function saveMessageToMemoryAction(input: {
  orgSlug: string;
  messageId: string;
  title: string;
  docType?: "minutes" | "policy" | "report" | "runbook" | "event_doc" | "handover_note" | "note";
}): Promise<ChatActionResult<{ docId: string }>> {
  const title = input.title.trim();
  if (title.length < 2 || title.length > 180) {
    return { ok: false, error: "Document title must be 2–180 characters." };
  }

  const ctx = await loadOrgWorkspace(input.orgSlug);
  if (!ctx) return { ok: false, error: "Unauthorized" };

  const { data: msg } = await ctx.supabase
    .from("chat_messages")
    .select("id, channel_id, body, created_at")
    .eq("org_id", ctx.org.id)
    .eq("id", input.messageId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!msg) return { ok: false, error: "Message not found or access denied." };

  const { data: channel } = await ctx.supabase
    .from("chat_channels")
    .select("name, kind, unit_id, project_id")
    .eq("org_id", ctx.org.id)
    .eq("id", msg.channel_id)
    .maybeSingle();

  const { data: doc, error } = await ctx.supabase
    .from("documents")
    .insert({
      org_id: ctx.org.id,
      unit_id: channel?.unit_id ?? null,
      project_id: channel?.project_id ?? null,
      doc_type: input.docType ?? "note",
      title,
      body_markdown: `Saved from chat #${channel?.name ?? "channel"} on ${msg.created_at.slice(0, 10)}:\n\n${msg.body}`,
      visibility: channel?.kind === "dm" || channel?.kind === "group" ? "restricted_roles" : "org_members",
      author_membership_id: ctx.membership.id,
    })
    .select("id")
    .single();

  if (error || !doc) return { ok: false, error: error?.message ?? "Could not save to Memory." };

  await ctx.supabase
    .from("chat_messages")
    .update({ linked_doc_id: doc.id })
    .eq("org_id", ctx.org.id)
    .eq("id", msg.id);

  revalidatePath(`/org/${ctx.org.slug}/memory`);
  return { ok: true, data: { docId: doc.id } };
}

export async function searchChannelMessagesAction(input: {
  orgSlug: string;
  channelId: string;
  query: string;
}): Promise<
  ChatActionResult<
    Array<{
      id: string;
      channelId: string;
      senderName: string;
      body: string;
      createdAt: string;
    }>
  >
> {
  const q = input.query.trim();
  if (q.length < 2) return { ok: true, data: [] };

  const ctx = await loadOrgWorkspace(input.orgSlug);
  if (!ctx) return { ok: false, error: "Unauthorized" };

  const safePattern = `%${q.replace(/[%_\\]/g, "\\$&")}%`;

  const [{ data: matches }, { data: orgMembers }] = await Promise.all([
    ctx.supabase
      .from("chat_messages")
      .select("id, channel_id, sender_user_id, body, created_at")
      .eq("org_id", ctx.org.id)
      .eq("channel_id", input.channelId)
      .is("deleted_at", null)
      .ilike("body", safePattern)
      .order("created_at", { ascending: false })
      .limit(30),
    ctx.supabase
      .from("org_memberships")
      .select("user_id")
      .eq("org_id", ctx.org.id),
  ]);

  const searchUserIds = (orgMembers ?? []).map((m) => m.user_id);
  const { data: searchProfiles } =
    searchUserIds.length > 0
      ? await ctx.supabase
          .from("profiles")
          .select("id, full_name, email")
          .in("id", searchUserIds)
      : { data: [] as Array<{ id: string; full_name: string; email: string }> };
  const searchProfileMap = new Map((searchProfiles ?? []).map((p) => [p.id, p]));

  const nameByUser = new Map<string, string>();
  for (const m of orgMembers ?? []) {
    const p = searchProfileMap.get(m.user_id);
    nameByUser.set(m.user_id, p?.full_name?.trim() || p?.email?.split("@")[0] || "Member");
  }

  return {
    ok: true,
    data: (matches ?? []).map((m) => ({
      id: m.id,
      channelId: m.channel_id,
      senderName: nameByUser.get(m.sender_user_id) ?? "Member",
      body: m.body,
      createdAt: m.created_at,
    })),
  };
}

export async function fetchChannelMessagesAction(
  orgSlug: string,
  channelId: string
): Promise<ChatActionResult<ChatMessageView[]>> {
  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) return { ok: false, error: "Unauthorized" };

  const { data: orgMembers } = await ctx.supabase
    .from("org_memberships")
    .select("id, user_id, title")
    .eq("org_id", ctx.org.id)
    .eq("status", "active");

  const memberUserIds = (orgMembers ?? []).map((m) => m.user_id);
  const { data: memberProfiles } =
    memberUserIds.length > 0
      ? await ctx.supabase
          .from("profiles")
          .select("id, full_name, email, avatar_url")
          .in("id", memberUserIds)
      : { data: [] as Array<{ id: string; full_name: string; email: string; avatar_url: string | null }> };
  const memberProfileMap = new Map((memberProfiles ?? []).map((p) => [p.id, p]));

  const memberByUserId = new Map(
    (orgMembers ?? []).map((m) => {
      const p = memberProfileMap.get(m.user_id);
      const email = p?.email ?? "";
      return [
        m.user_id,
        {
          membershipId: m.id,
          userId: m.user_id,
          name: p?.full_name?.trim() || email.split("@")[0] || "Member",
          email,
          title: m.title,
          avatarUrl: p?.avatar_url ?? null,
        },
      ];
    })
  );

  const messages = await loadChannelMessages(
    ctx.org.id,
    channelId,
    ctx.user.id,
    memberByUserId,
    ctx.supabase
  );
  return { ok: true, data: messages };
}
