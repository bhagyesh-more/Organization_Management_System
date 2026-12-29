import { loadOrgWorkspace } from "@/modules/organizations/context";
import {
  aggregateReactions,
  parsePollOptions,
  type ChatChannelKind,
  type ChatChannelView,
  type ChatMemberOption,
  type ChatMessageView,
  type ChatPollView,
} from "@/modules/chat/helpers";

export interface ChatPermissions {
  canSend: boolean;
  canCreateGroup: boolean;
  canModerate: boolean;
  canCreateTask: boolean;
  canAssignTask: boolean;
  canWriteDoc: boolean;
}

export async function loadChannelMessages(
  orgId: string,
  channelId: string,
  currentUserId: string,
  memberByUserId: Map<string, ChatMemberOption>,
  supabase: NonNullable<Awaited<ReturnType<typeof loadOrgWorkspace>>>["supabase"]
): Promise<ChatMessageView[]> {
  const { data: rawMessages } = await supabase
    .from("chat_messages")
    .select("*")
    .eq("org_id", orgId)
    .eq("channel_id", channelId)
    .order("created_at", { ascending: false })
    .limit(100);

  const ordered = (rawMessages ?? []).reverse();
  if (ordered.length === 0) return [];

  const msgIds = ordered.map((m) => m.id);
  const replyIds = ordered
    .map((m) => m.reply_to_message_id)
    .filter((id): id is string => Boolean(id));
  const msgById = new Map(ordered.map((m) => [m.id, m]));

  const missingReplyIds = replyIds.filter((id) => !msgById.has(id));

  const [{ data: reactions }, { data: polls }, { data: missingReplies }] = await Promise.all([
    supabase
      .from("chat_message_reactions")
      .select("message_id, emoji, user_id")
      .eq("org_id", orgId)
      .eq("channel_id", channelId)
      .in("message_id", msgIds),
    supabase
      .from("chat_polls")
      .select("*")
      .eq("org_id", orgId)
      .eq("channel_id", channelId)
      .in("message_id", msgIds),
    missingReplyIds.length > 0
      ? supabase
          .from("chat_messages")
          .select("id, sender_user_id, body, deleted_at")
          .eq("org_id", orgId)
          .eq("channel_id", channelId)
          .in("id", missingReplyIds)
      : Promise.resolve({ data: [] as Array<{ id: string; sender_user_id: string; body: string; deleted_at: string | null }> }),
  ]);

  const pollIds = (polls ?? []).map((p) => p.id);
  const { data: pollVotes } =
    pollIds.length > 0
      ? await supabase
          .from("chat_poll_votes")
          .select("poll_id, option_id, user_id")
          .eq("org_id", orgId)
          .eq("channel_id", channelId)
          .in("poll_id", pollIds)
      : { data: [] as Array<{ poll_id: string; option_id: string; user_id: string }> };

  const reactionMap = aggregateReactions(reactions ?? [], currentUserId);

  const votesByPoll = new Map<string, Array<{ optionId: string; userId: string }>>();
  for (const vote of pollVotes ?? []) {
    const arr = votesByPoll.get(vote.poll_id) ?? [];
    arr.push({ optionId: vote.option_id, userId: vote.user_id });
    votesByPoll.set(vote.poll_id, arr);
  }

  const pollByMessage = new Map<string, ChatPollView>();
  for (const p of polls ?? []) {
    pollByMessage.set(p.message_id, {
      id: p.id,
      messageId: p.message_id,
      question: p.question,
      options: parsePollOptions(p.options),
      allowMultiple: p.allow_multiple,
      closedAt: p.closed_at,
      createdByUserId: p.created_by_user_id,
      votes: votesByPoll.get(p.id) ?? [],
    });
  }

  const missingReplyMap = new Map((missingReplies ?? []).map((r) => [r.id, r]));

  // Batch sign attachment URLs for private oms-chat-files bucket
  const attachmentPaths = ordered
    .filter((m) => m.attachment_path && !m.deleted_at)
    .map((m) => m.attachment_path!);

  const signedUrlMap = new Map<string, string>();
  if (attachmentPaths.length > 0) {
    const { data: signed } = await supabase.storage
      .from("oms-chat-files")
      .createSignedUrls(attachmentPaths, 3600);
    for (const item of signed ?? []) {
      if (item.path && item.signedUrl) {
        signedUrlMap.set(item.path, item.signedUrl);
      }
    }
  }

  return ordered.map((m) => {
    const sender = memberByUserId.get(m.sender_user_id);
    const senderName = sender?.name ?? "Member";

    let replyPreview: ChatMessageView["replyPreview"] = null;
    if (m.reply_to_message_id) {
      const target = msgById.get(m.reply_to_message_id) ?? missingReplyMap.get(m.reply_to_message_id);
      if (target) {
        const replySender = memberByUserId.get(target.sender_user_id);
        replyPreview = {
          id: target.id,
          senderName: replySender?.name ?? "Member",
          body: target.deleted_at ? "Message deleted" : target.body.slice(0, 120),
        };
      }
    }

    return {
      id: m.id,
      orgId: m.org_id,
      channelId: m.channel_id,
      senderUserId: m.sender_user_id,
      senderMembershipId: m.sender_membership_id,
      senderName,
      senderTitle: sender?.title ?? null,
      body: m.deleted_at ? "" : m.body,
      replyToMessageId: m.reply_to_message_id,
      replyPreview,
      mentionedUserIds: m.mentioned_user_ids ?? [],
      attachmentPath: m.deleted_at ? null : m.attachment_path,
      attachmentName: m.deleted_at ? null : m.attachment_name,
      attachmentMime: m.deleted_at ? null : m.attachment_mime,
      attachmentSize: m.deleted_at ? null : m.attachment_size,
      attachmentUrl:
        m.attachment_path && !m.deleted_at ? signedUrlMap.get(m.attachment_path) ?? null : null,
      pinnedAt: m.deleted_at ? null : m.pinned_at,
      editedAt: m.edited_at,
      deletedAt: m.deleted_at,
      linkedTaskId: m.linked_task_id,
      linkedDocId: m.linked_doc_id,
      createdAt: m.created_at,
      reactions: m.deleted_at ? [] : reactionMap.get(m.id) ?? [],
      poll: m.deleted_at ? null : pollByMessage.get(m.id) ?? null,
    };
  });
}

export async function loadChatWorkspaceData(orgSlug: string, requestedChannelId?: string) {
  const ctx = await loadOrgWorkspace(orgSlug);
  if (!ctx) return null;

  // Ensure #general, #announcements, and unit channels exist for this org
  await ctx.supabase.rpc("ensure_org_chat_channels", { target_org_id: ctx.org.id });

  const [
    { data: channels },
    { data: channelMembers },
    { data: unreadRows },
    { data: orgMembers },
    { data: projects },
    { data: canSendRes },
    { data: canCreateGroupRes },
    { data: canModerateRes },
    { data: canCreateTaskRes },
    { data: canAssignTaskRes },
    { data: canWriteDocRes },
  ] = await Promise.all([
    ctx.supabase
      .from("chat_channels")
      .select("*")
      .eq("org_id", ctx.org.id)
      .eq("is_archived", false)
      .order("last_message_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: true }),
    ctx.supabase
      .from("chat_channel_members")
      .select("channel_id, user_id, role, muted, last_read_at")
      .eq("org_id", ctx.org.id),
    ctx.supabase.rpc("get_org_chat_unread_counts", { target_org_id: ctx.org.id }),
    ctx.supabase
      .from("org_memberships")
      .select("id, user_id, title")
      .eq("org_id", ctx.org.id)
      .eq("status", "active"),
    ctx.supabase
      .from("projects")
      .select("id, title")
      .eq("org_id", ctx.org.id)
      .order("title"),
    ctx.supabase.rpc("has_org_permission", { target_org_id: ctx.org.id, perm_key: "chat.send" }),
    ctx.supabase.rpc("has_org_permission", { target_org_id: ctx.org.id, perm_key: "chat.create_group" }),
    ctx.supabase.rpc("has_org_permission", { target_org_id: ctx.org.id, perm_key: "chat.moderate" }),
    ctx.supabase.rpc("has_org_permission", { target_org_id: ctx.org.id, perm_key: "task.create" }),
    ctx.supabase.rpc("has_org_permission", { target_org_id: ctx.org.id, perm_key: "task.assign" }),
    ctx.supabase.rpc("has_org_permission", { target_org_id: ctx.org.id, perm_key: "doc.write" }),
  ]);

  const memberUserIds = (orgMembers ?? []).map((m) => m.user_id);
  const { data: profiles } =
    memberUserIds.length > 0
      ? await ctx.supabase
          .from("profiles")
          .select("id, full_name, email, avatar_url")
          .in("id", memberUserIds)
      : { data: [] as Array<{ id: string; full_name: string; email: string; avatar_url: string | null }> };
  const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));

  const members: ChatMemberOption[] = (orgMembers ?? []).map((m) => {
    const profile = profileMap.get(m.user_id);
    const email = profile?.email ?? "";
    const name = profile?.full_name?.trim() || email.split("@")[0] || "Member";
    return {
      membershipId: m.id,
      userId: m.user_id,
      name,
      email,
      title: m.title,
      avatarUrl: profile?.avatar_url ?? null,
    };
  });

  const memberByUserId = new Map(members.map((m) => [m.userId, m]));
  const unreadMap = new Map((unreadRows ?? []).map((r) => [r.channel_id, r.unread_count]));

  const myMemberState = new Map<string, { muted: boolean; role: string }>();
  const channelMemberIds = new Map<string, string[]>();
  for (const cm of channelMembers ?? []) {
    const arr = channelMemberIds.get(cm.channel_id) ?? [];
    arr.push(cm.user_id);
    channelMemberIds.set(cm.channel_id, arr);
    if (cm.user_id === ctx.user.id) {
      myMemberState.set(cm.channel_id, { muted: cm.muted, role: cm.role });
    }
  }

  const permissions: ChatPermissions = {
    canSend: Boolean(ctx.isAdmin || canSendRes),
    canCreateGroup: Boolean(ctx.isAdmin || canCreateGroupRes),
    canModerate: Boolean(ctx.isAdmin || canModerateRes),
    canCreateTask: Boolean(ctx.isAdmin || canCreateTaskRes),
    canAssignTask: Boolean(ctx.isAdmin || canAssignTaskRes),
    canWriteDoc: Boolean(ctx.isAdmin || canWriteDocRes),
  };

  const channelViews: ChatChannelView[] = (channels ?? []).map((c) => {
    const kind = c.kind as ChatChannelKind;
    const mine = myMemberState.get(c.id);
    const participants = channelMemberIds.get(c.id) ?? [];

    let displayName = c.name;
    let otherUserId: string | null = null;
    if (kind === "dm") {
      otherUserId = participants.find((uid) => uid !== ctx.user.id) ?? null;
      const otherMember = otherUserId ? memberByUserId.get(otherUserId) : null;
      if (otherMember) {
        displayName = otherMember.name;
      }
    }

    const canModerate =
      kind === "dm"
        ? false
        : kind === "group"
          ? mine?.role === "owner" || mine?.role === "moderator"
          : permissions.canModerate;

    const canPost =
      !c.is_archived &&
      (kind === "dm"
        ? true
        : c.is_read_only
          ? canModerate
          : permissions.canSend);

    return {
      id: c.id,
      orgId: c.org_id,
      kind,
      name: displayName,
      slug: c.slug,
      description: c.description,
      unitId: c.unit_id,
      projectId: c.project_id,
      isReadOnly: c.is_read_only,
      isArchived: c.is_archived,
      lastMessageAt: c.last_message_at,
      unreadCount: unreadMap.get(c.id) ?? 0,
      muted: mine?.muted ?? false,
      otherUserId,
      canModerate,
      canPost,
      memberCount: kind === "group" || kind === "dm" ? participants.length : undefined,
      memberUserIds: kind === "group" || kind === "dm" ? participants : undefined,
    };
  });

  // Sort channels neatly: general, announcements, units, projects, groups, DMs
  const kindOrder: Record<ChatChannelKind, number> = {
    org_general: 0,
    org_announcements: 1,
    unit: 2,
    project: 3,
    group: 4,
    dm: 5,
  };
  channelViews.sort((a, b) => {
    const kDiff = kindOrder[a.kind] - kindOrder[b.kind];
    if (kDiff !== 0) return kDiff;
    if (a.kind === "dm" || a.kind === "group") {
      return (b.lastMessageAt ?? "").localeCompare(a.lastMessageAt ?? "");
    }
    return a.name.localeCompare(b.name);
  });

  const activeChannel =
    channelViews.find((c) => c.id === requestedChannelId) ??
    channelViews.find((c) => c.kind === "org_general") ??
    channelViews[0] ??
    null;

  const initialMessages = activeChannel
    ? await loadChannelMessages(
        ctx.org.id,
        activeChannel.id,
        ctx.user.id,
        memberByUserId,
        ctx.supabase
      )
    : [];

  return {
    org: {
      id: ctx.org.id,
      slug: ctx.org.slug,
      name: ctx.org.name,
      brandColor: ctx.org.brand_color,
    },
    currentUser: {
      userId: ctx.user.id,
      membershipId: ctx.membership.id,
      email: ctx.user.email ?? "",
      name: memberByUserId.get(ctx.user.id)?.name ?? ctx.user.email ?? "You",
    },
    channels: channelViews,
    activeChannelId: activeChannel?.id ?? null,
    initialMessages,
    members,
    projects: projects ?? [],
    permissions,
    terminology: ctx.terminology,
  };
}
