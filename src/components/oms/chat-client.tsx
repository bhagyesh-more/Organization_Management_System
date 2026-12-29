"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BarChart2,
  Bell,
  BellOff,
  BookOpen,
  CheckSquare,
  Download,
  FileText,
  FolderKanban,
  Hash,
  Layers3,
  Loader2,
  Lock,
  LogOut,
  Megaphone,
  Menu,
  MessageSquarePlus,
  Paperclip,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Reply,
  Search,
  Send,
  Shield,
  Smile,
  Sparkles,
  Trash2,
  Unlock,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { createSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  CHAT_QUICK_EMOJIS,
  buildMentionHandle,
  formatFileSize,
  type ChatChannelKind,
  type ChatChannelView,
  type ChatMemberOption,
  type ChatMessageView,
} from "@/modules/chat/helpers";
import type { ChatPermissions } from "@/modules/chat/queries";
import {
  addGroupMembersAction,
  closePollAction,
  convertMessageToTaskAction,
  createGroupChannelAction,
  createPollAction,
  deleteChatMessageAction,
  editChatMessageAction,
  fetchChannelMessagesAction,
  leaveGroupChannelAction,
  markChannelReadAction,
  openProjectChannelAction,
  removeGroupMemberAction,
  saveMessageToMemoryAction,
  searchChannelMessagesAction,
  sendChatMessageAction,
  startDmChannelAction,
  toggleChannelMuteAction,
  toggleChannelReadOnlyAction,
  togglePinMessageAction,
  toggleReactionAction,
  votePollAction,
} from "@/modules/chat/actions";
import {
  AddGroupMembersModal,
  ConvertToTaskModal,
  NewDmModal,
  NewGroupModal,
  NewPollModal,
  ProjectChannelModal,
  SaveToMemoryModal,
} from "@/components/oms/chat-modals";
import type { OrgTerminology } from "@/modules/templates/packs";

interface ChatClientProps {
  org: { id: string; slug: string; name: string; brandColor: string };
  currentUser: { userId: string; membershipId: string; email: string; name: string };
  channels: ChatChannelView[];
  activeChannelId: string | null;
  initialMessages: ChatMessageView[];
  members: ChatMemberOption[];
  projects: Array<{ id: string; title: string }>;
  permissions: ChatPermissions;
  terminology: OrgTerminology;
}

interface PendingAttachment {
  path: string;
  name: string;
  mime: string;
  size: number;
  signedUrl: string | null;
}

function channelIcon(kind: ChatChannelKind) {
  switch (kind) {
    case "org_announcements":
      return Megaphone;
    case "unit":
      return Layers3;
    case "project":
      return FolderKanban;
    case "group":
      return Users;
    case "dm":
      return Shield;
    default:
      return Hash;
  }
}

function initialsFor(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("") || "M"
  );
}

function formatMessageTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 16).replace("T", " ");
  }
}

function renderMessageText(text: string) {
  const parts = text.split(/(@[a-zA-Z0-9._-]{2,64})/g);
  return parts.map((part, idx) =>
    part.startsWith("@") ? (
      <span
        key={idx}
        className="rounded bg-blue-50 px-1 py-0.5 font-medium text-blue-700"
      >
        {part}
      </span>
    ) : (
      <span key={idx}>{part}</span>
    )
  );
}

export function ChatClient({
  org,
  currentUser,
  channels: initialChannels,
  activeChannelId: initialActiveId,
  initialMessages,
  members,
  projects,
  permissions,
  terminology,
}: ChatClientProps) {
  const router = useRouter();
  const [channels, setChannels] = useState<ChatChannelView[]>(initialChannels);
  const [activeId, setActiveId] = useState<string | null>(initialActiveId);
  const [messages, setMessages] = useState<ChatMessageView[]>(initialMessages);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Composer state
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [replyTo, setReplyTo] = useState<ChatMessageView | null>(null);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingBody, setEditingBody] = useState("");
  const [pendingAttachment, setPendingAttachment] = useState<PendingAttachment | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [toast, setToast] = useState<{ type: "error" | "success"; text: string } | null>(null);
  const [emojiPickerFor, setEmojiPickerFor] = useState<string | null>(null);

  // @mention autocomplete
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);

  // Header panels
  const [showPins, setShowPins] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<
    Array<{ id: string; senderName: string; body: string; createdAt: string }>
  >([]);
  const [searching, setSearching] = useState(false);

  // AI Summary
  const [summarizing, setSummarizing] = useState(false);
  const [summaryCard, setSummaryCard] = useState<{
    mode: string;
    summary: string;
    note: string;
  } | null>(null);

  // Modals
  const [modal, setModal] = useState<
    | null
    | "dm"
    | "group"
    | "project"
    | "poll"
    | "add_members"
    | { type: "task"; message: ChatMessageView }
    | { type: "memory"; message: ChatMessageView }
  >(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const activeIdRef = useRef<string | null>(activeId);
  activeIdRef.current = activeId;

  const activeChannel = useMemo(
    () => channels.find((c) => c.id === activeId) ?? null,
    [channels, activeId]
  );

  const pinnedMessages = useMemo(
    () => messages.filter((m) => m.pinnedAt && !m.deletedAt),
    [messages]
  );

  const showNotice = useCallback((type: "error" | "success", text: string) => {
    setToast({ type, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const refreshActiveMessages = useCallback(
    async (channelId: string, showSpinner = false) => {
      if (showSpinner) setLoadingMessages(true);
      const res = await fetchChannelMessagesAction(org.slug, channelId);
      if (showSpinner) setLoadingMessages(false);
      if (res.ok && res.data && activeIdRef.current === channelId) {
        setMessages(res.data);
      }
    },
    [org.slug]
  );

  const selectChannel = useCallback(
    async (channelId: string) => {
      setActiveId(channelId);
      setSidebarOpen(false);
      setReplyTo(null);
      setEditingMsgId(null);
      setPendingAttachment(null);
      setShowPins(false);
      setShowSearch(false);
      setSearchQuery("");
      setSearchResults([]);
      setSummaryCard(null);
      setEmojiPickerFor(null);
      setChannels((prev) =>
        prev.map((c) => (c.id === channelId ? { ...c, unreadCount: 0 } : c))
      );
      window.history.replaceState(null, "", `/org/${org.slug}/chat?c=${channelId}`);
      await Promise.all([
        refreshActiveMessages(channelId, true),
        markChannelReadAction(org.slug, channelId),
      ]);
    },
    [org.slug, refreshActiveMessages]
  );

  // Mark initial active channel as read on mount
  useEffect(() => {
    if (initialActiveId) {
      void markChannelReadAction(org.slug, initialActiveId);
      setChannels((prev) =>
        prev.map((c) => (c.id === initialActiveId ? { ...c, unreadCount: 0 } : c))
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-scroll when message count grows
  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, activeId]);

  // Supabase Realtime subscription for instant updates (RLS-enforced!)
  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createSupabaseBrowserClient();
    let refreshTimer: number | null = null;

    const scheduleRefresh = (channelId: string) => {
      if (activeIdRef.current !== channelId) return;
      if (refreshTimer) window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => {
        void refreshActiveMessages(channelId, false);
        void markChannelReadAction(org.slug, channelId);
      }, 150);
    };

    const sub = supabase
      .channel(`oms-chat-${org.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "chat_messages",
          filter: `org_id=eq.${org.id}`,
        },
        (payload) => {
          const row = (payload.new ?? payload.old) as {
            channel_id?: string;
            sender_user_id?: string;
            created_at?: string;
          };
          const chId = row?.channel_id;
          if (!chId) return;

          if (payload.eventType === "INSERT") {
            const isActive = activeIdRef.current === chId;
            const isOtherSender = row.sender_user_id !== currentUser.userId;
            setChannels((prev) =>
              prev.map((c) =>
                c.id === chId
                  ? {
                      ...c,
                      lastMessageAt: row.created_at ?? new Date().toISOString(),
                      unreadCount: isActive
                        ? 0
                        : isOtherSender && !c.muted
                          ? c.unreadCount + 1
                          : c.unreadCount,
                    }
                  : c
              )
            );
          }

          scheduleRefresh(chId);
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "chat_message_reactions",
          filter: `org_id=eq.${org.id}`,
        },
        (payload) => {
          const row = (payload.new ?? payload.old) as { channel_id?: string };
          if (row?.channel_id) scheduleRefresh(row.channel_id);
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "chat_poll_votes",
          filter: `org_id=eq.${org.id}`,
        },
        (payload) => {
          const row = (payload.new ?? payload.old) as { channel_id?: string };
          if (row?.channel_id) scheduleRefresh(row.channel_id);
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "chat_polls",
          filter: `org_id=eq.${org.id}`,
        },
        (payload) => {
          const row = (payload.new ?? payload.old) as { channel_id?: string };
          if (row?.channel_id) scheduleRefresh(row.channel_id);
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "chat_channels",
          filter: `org_id=eq.${org.id}`,
        },
        (payload) => {
          const row = payload.new as { id?: string; is_read_only?: boolean; name?: string };
          if (!row?.id) return;
          setChannels((prev) =>
            prev.map((c) =>
              c.id === row.id
                ? {
                    ...c,
                    isReadOnly: typeof row.is_read_only === "boolean" ? row.is_read_only : c.isReadOnly,
                    name: typeof row.name === "string" && c.kind !== "dm" ? row.name : c.name,
                  }
                : c
            )
          );
        }
      )
      .subscribe();

    return () => {
      if (refreshTimer) window.clearTimeout(refreshTimer);
      void supabase.removeChannel(sub);
    };
  }, [org.id, org.slug, currentUser.userId, refreshActiveMessages]);

  function handleDraftChange(val: string) {
    setDraft(val);
    const match = val.match(/(?:^|\s)@([a-zA-Z0-9._-]*)$/);
    setMentionQuery(match ? (match[1] ?? "").toLowerCase() : null);
  }

  function insertMention(member: ChatMemberOption) {
    const handle = buildMentionHandle(member.name, member.email);
    setDraft((prev) => prev.replace(/@([a-zA-Z0-9._-]*)$/, `@${handle} `));
    setMentionQuery(null);
  }

  const mentionMatches = useMemo(() => {
    if (mentionQuery === null) return [];
    return members
      .filter((m) => m.userId !== currentUser.userId)
      .filter(
        (m) =>
          !mentionQuery ||
          m.name.toLowerCase().includes(mentionQuery) ||
          m.email.toLowerCase().includes(mentionQuery)
      )
      .slice(0, 5);
  }, [mentionQuery, members, currentUser.userId]);

  async function handleFileSelected(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !activeChannel) return;

    setUploadingFile(true);
    try {
      const form = new FormData();
      form.append("channelId", activeChannel.id);
      form.append("file", file);
      const res = await fetch(`/api/orgs/${org.slug}/chat/upload`, {
        method: "POST",
        body: form,
      });
      const json = (await res.json()) as PendingAttachment & { error?: string };
      if (!res.ok || json.error) {
        showNotice("error", json.error ?? "Upload failed.");
        return;
      }
      setPendingAttachment(json);
    } catch {
      showNotice("error", "Network error uploading attachment.");
    } finally {
      setUploadingFile(false);
    }
  }

  async function handleSend() {
    if (!activeChannel || sending) return;
    if (!draft.trim() && !pendingAttachment) return;

    setSending(true);
    const res = await sendChatMessageAction({
      orgSlug: org.slug,
      channelId: activeChannel.id,
      body: draft,
      replyToMessageId: replyTo?.id ?? null,
      attachmentPath: pendingAttachment?.path ?? null,
      attachmentName: pendingAttachment?.name ?? null,
      attachmentMime: pendingAttachment?.mime ?? null,
      attachmentSize: pendingAttachment?.size ?? null,
    });
    setSending(false);

    if (!res.ok) {
      showNotice("error", res.error ?? "Could not send message.");
      return;
    }

    setDraft("");
    setMentionQuery(null);
    setReplyTo(null);
    setPendingAttachment(null);
    await refreshActiveMessages(activeChannel.id, false);
  }

  async function handleSaveEdit(messageId: string) {
    if (!activeChannel) return;
    const res = await editChatMessageAction({
      orgSlug: org.slug,
      messageId,
      body: editingBody,
    });
    if (!res.ok) {
      showNotice("error", res.error ?? "Could not edit message.");
      return;
    }
    setEditingMsgId(null);
    setEditingBody("");
    await refreshActiveMessages(activeChannel.id, false);
  }

  async function handleDeleteMessage(messageId: string) {
    if (!activeChannel) return;
    const res = await deleteChatMessageAction({ orgSlug: org.slug, messageId });
    if (!res.ok) {
      showNotice("error", res.error ?? "Could not delete message.");
      return;
    }
    await refreshActiveMessages(activeChannel.id, false);
  }

  async function handleTogglePin(msg: ChatMessageView) {
    if (!activeChannel) return;
    const res = await togglePinMessageAction({
      orgSlug: org.slug,
      messageId: msg.id,
      pinned: !msg.pinnedAt,
    });
    if (!res.ok) {
      showNotice("error", res.error ?? "Could not update pin.");
      return;
    }
    await refreshActiveMessages(activeChannel.id, false);
  }

  async function handleToggleReaction(messageId: string, emoji: string) {
    if (!activeChannel) return;
    setEmojiPickerFor(null);
    const res = await toggleReactionAction({
      orgSlug: org.slug,
      channelId: activeChannel.id,
      messageId,
      emoji,
    });
    if (!res.ok) {
      showNotice("error", res.error ?? "Could not update reaction.");
      return;
    }
    await refreshActiveMessages(activeChannel.id, false);
  }

  async function handleVotePoll(pollId: string, optionId: string) {
    if (!activeChannel) return;
    const res = await votePollAction({
      orgSlug: org.slug,
      channelId: activeChannel.id,
      pollId,
      optionId,
    });
    if (!res.ok) {
      showNotice("error", res.error ?? "Could not record vote.");
      return;
    }
    await refreshActiveMessages(activeChannel.id, false);
  }

  async function handleSummarize() {
    if (!activeChannel || summarizing) return;
    setSummarizing(true);
    try {
      const res = await fetch(`/api/orgs/${org.slug}/chat/summarize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channelId: activeChannel.id }),
      });
      const data = (await res.json()) as {
        mode?: string;
        summary?: string;
        note?: string;
        error?: string;
      };
      if (!res.ok || data.error) {
        showNotice("error", data.error ?? "Could not summarize channel.");
        return;
      }
      setSummaryCard({
        mode: data.mode ?? "llm",
        summary: data.summary ?? "",
        note: data.note ?? "",
      });
    } catch {
      showNotice("error", "Network error generating summary.");
    } finally {
      setSummarizing(false);
    }
  }

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!activeChannel || searchQuery.trim().length < 2) return;
    setSearching(true);
    const res = await searchChannelMessagesAction({
      orgSlug: org.slug,
      channelId: activeChannel.id,
      query: searchQuery,
    });
    setSearching(false);
    if (res.ok && res.data) {
      setSearchResults(res.data);
    }
  }

  const orgChannels = channels.filter(
    (c) => c.kind === "org_general" || c.kind === "org_announcements"
  );
  const unitChannels = channels.filter((c) => c.kind === "unit");
  const projectChannels = channels.filter((c) => c.kind === "project");
  const groupChannels = channels.filter((c) => c.kind === "group");
  const dmChannels = channels.filter((c) => c.kind === "dm");

  function renderChannelGroup(
    title: string,
    items: ChatChannelView[],
    actionButton?: React.ReactNode
  ) {
    return (
      <div className="mt-4 first:mt-0">
        <div className="mb-1 flex items-center justify-between px-2">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            {title}
          </p>
          {actionButton}
        </div>
        {items.length === 0 ? (
          <p className="px-2 py-1 text-[11px] text-slate-400">None yet</p>
        ) : (
          <ul className="space-y-0.5">
            {items.map((ch) => {
              const Icon = channelIcon(ch.kind);
              const isSelected = ch.id === activeId;
              return (
                <li key={ch.id}>
                  <button
                    type="button"
                    onClick={() => void selectChannel(ch.id)}
                    className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition ${
                      isSelected
                        ? "bg-blue-50 text-blue-800"
                        : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0 opacity-75" aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate">{ch.name}</span>
                    {ch.isReadOnly ? (
                      <Lock className="h-3 w-3 shrink-0 text-slate-400" aria-label="Read-only" />
                    ) : null}
                    {ch.muted ? (
                      <BellOff className="h-3 w-3 shrink-0 text-slate-400" aria-label="Muted" />
                    ) : null}
                    {ch.unreadCount > 0 ? (
                      <span className="inline-flex min-w-4 items-center justify-center rounded-full bg-blue-600 px-1 py-0.5 text-[10px] font-bold text-white">
                        {ch.unreadCount > 99 ? "99+" : ch.unreadCount}
                      </span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    );
  }

  function renderSidebarInner() {
    return (
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div>
            <h1 className="text-sm font-semibold text-slate-900">Team Chat</h1>
            <p className="text-[11px] text-slate-500">Live · RLS private</p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setModal("dm")}
              title="New direct message"
              aria-label="New direct message"
              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close channels"
              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 md:hidden"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-3">
          {renderChannelGroup("Organization", orgChannels)}
          {renderChannelGroup(terminology.unitPlural, unitChannels)}
          {renderChannelGroup(
            `${terminology.projectSingular}s`,
            projectChannels,
            <button
              type="button"
              onClick={() => setModal("project")}
              title="Open project channel"
              aria-label="Open project channel"
              className="rounded p-0.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          )}
          {renderChannelGroup(
            "Groups",
            groupChannels,
            permissions.canCreateGroup ? (
              <button
                type="button"
                onClick={() => setModal("group")}
                title="Create private group"
                aria-label="Create private group"
                className="rounded p-0.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            ) : undefined
          )}
          {renderChannelGroup(
            "Direct Messages",
            dmChannels,
            <button
              type="button"
              onClick={() => setModal("dm")}
              title="Start direct message"
              aria-label="Start direct message"
              className="rounded p-0.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    );
  }

  const ActiveIcon = activeChannel ? channelIcon(activeChannel.kind) : Hash;

  return (
    <div className="flex h-[calc(100vh-9.5rem)] min-h-[500px] overflow-hidden rounded-2xl border border-slate-200 bg-white lg:h-[calc(100vh-4.5rem)]">
      {/* Desktop channel list */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white md:block">
        {renderSidebarInner()}
      </aside>

      {/* Mobile slide-over channel list */}
      {sidebarOpen ? (
        <div className="fixed inset-0 z-50 flex md:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-slate-900/40"
            aria-hidden="true"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] bg-white shadow-xl">
            {renderSidebarInner()}
          </aside>
        </div>
      ) : null}

      {/* Main conversation pane */}
      <section className="flex min-w-0 flex-1 flex-col bg-white">
        {activeChannel ? (
          <>
            {/* Channel Header */}
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-3 py-2.5 sm:px-5">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSidebarOpen(true)}
                  aria-label="Open channels"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 md:hidden"
                >
                  <Menu className="h-4 w-4" aria-hidden="true" />
                </button>
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                  <ActiveIcon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h2 className="truncate text-sm font-semibold text-slate-900">
                      {activeChannel.kind === "dm" ? activeChannel.name : `#${activeChannel.name}`}
                    </h2>
                    {activeChannel.isReadOnly ? (
                      <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                        Read-only
                      </span>
                    ) : null}
                    {activeChannel.kind === "dm" ? (
                      <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">
                        Private 1-on-1
                      </span>
                    ) : null}
                  </div>
                  <p className="truncate text-[11px] text-slate-500">
                    {activeChannel.description || "Real-time workspace channel"}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => void handleSummarize()}
                  disabled={summarizing}
                  title="Summarize recent messages with AI"
                  aria-label="Summarize channel"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  {summarizing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline">Summarize</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowSearch((prev) => !prev)}
                  title="Search channel"
                  aria-label="Search channel"
                  className={`rounded-lg border p-1.5 ${
                    showSearch
                      ? "border-blue-600 bg-blue-50 text-blue-700"
                      : "border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <Search className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowPins((prev) => !prev)}
                  title="Pinned messages"
                  aria-label="Pinned messages"
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs ${
                    showPins
                      ? "border-blue-600 bg-blue-50 text-blue-700"
                      : "border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <Pin className="h-3.5 w-3.5" aria-hidden="true" />
                  {pinnedMessages.length > 0 ? <span>{pinnedMessages.length}</span> : null}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const nextMuted = !activeChannel.muted;
                    setChannels((prev) =>
                      prev.map((c) => (c.id === activeChannel.id ? { ...c, muted: nextMuted } : c))
                    );
                    const res = await toggleChannelMuteAction({
                      orgSlug: org.slug,
                      channelId: activeChannel.id,
                      muted: nextMuted,
                    });
                    if (!res.ok) showNotice("error", res.error ?? "Failed to update mute.");
                  }}
                  title={activeChannel.muted ? "Unmute channel" : "Mute channel"}
                  aria-label={activeChannel.muted ? "Unmute channel" : "Mute channel"}
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                >
                  {activeChannel.muted ? (
                    <BellOff className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                  ) : (
                    <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
                {activeChannel.canModerate && activeChannel.kind !== "dm" ? (
                  <button
                    type="button"
                    onClick={async () => {
                      const next = !activeChannel.isReadOnly;
                      const res = await toggleChannelReadOnlyAction({
                        orgSlug: org.slug,
                        channelId: activeChannel.id,
                        isReadOnly: next,
                      });
                      if (!res.ok) {
                        showNotice("error", res.error ?? "Could not update lock.");
                        return;
                      }
                      setChannels((prev) =>
                        prev.map((c) =>
                          c.id === activeChannel.id ? { ...c, isReadOnly: next } : c
                        )
                      );
                      showNotice("success", next ? "Channel set to read-only." : "Channel unlocked.");
                    }}
                    title={activeChannel.isReadOnly ? "Unlock channel" : "Lock channel (read-only)"}
                    aria-label={activeChannel.isReadOnly ? "Unlock channel" : "Lock channel"}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                  >
                    {activeChannel.isReadOnly ? (
                      <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                ) : null}
                {activeChannel.kind === "group" && activeChannel.canModerate ? (
                  <button
                    type="button"
                    onClick={() => setModal("add_members")}
                    title="Manage group members (add/remove)"
                    aria-label="Manage group members"
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                  >
                    <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                ) : null}
                {activeChannel.kind === "group" ? (
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await leaveGroupChannelAction({
                        orgSlug: org.slug,
                        channelId: activeChannel.id,
                      });
                      if (!res.ok) {
                        showNotice("error", res.error ?? "Could not leave group.");
                        return;
                      }
                      const remaining = channels.filter((c) => c.id !== activeChannel.id);
                      setChannels(remaining);
                      if (remaining[0]) void selectChannel(remaining[0].id);
                      else setActiveId(null);
                    }}
                    title="Leave group"
                    aria-label="Leave group"
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-red-50 hover:text-red-700"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            </header>

            {/* Toast feedback */}
            {toast ? (
              <div
                role={toast.type === "error" ? "alert" : "status"}
                className={`border-b px-4 py-2 text-xs ${
                  toast.type === "error"
                    ? "border-red-200 bg-red-50 text-red-800"
                    : "border-emerald-200 bg-emerald-50 text-emerald-800"
                }`}
              >
                {toast.text}
              </div>
            ) : null}

            {/* Search bar drawer */}
            {showSearch ? (
              <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5">
                <form onSubmit={handleSearch} className="flex items-center gap-2">
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search messages in this channel..."
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs outline-none focus:border-blue-600"
                  />
                  <button
                    type="submit"
                    disabled={searching}
                    className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                  >
                    {searching ? "..." : "Search"}
                  </button>
                </form>
                {searchResults.length > 0 ? (
                  <ul className="mt-2 max-h-40 divide-y divide-slate-200 overflow-y-auto rounded-lg border border-slate-200 bg-white">
                    {searchResults.map((r) => (
                      <li key={r.id} className="px-3 py-2 text-xs">
                        <span className="font-semibold text-slate-900">{r.senderName}</span>
                        <span className="ml-2 text-[10px] text-slate-400">
                          {formatMessageTime(r.createdAt)}
                        </span>
                        <p className="mt-0.5 text-slate-700">{r.body}</p>
                      </li>
                    ))}
                  </ul>
                ) : searchQuery.trim().length >= 2 && !searching ? (
                  <p className="mt-1.5 text-[11px] text-slate-500">No matching messages found.</p>
                ) : null}
              </div>
            ) : null}

            {/* Pinned messages drawer */}
            {showPins ? (
              <div className="border-b border-slate-200 bg-amber-50/60 px-4 py-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-amber-900">
                    Pinned messages ({pinnedMessages.length})
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowPins(false)}
                    className="text-xs text-amber-800 hover:underline"
                  >
                    Close
                  </button>
                </div>
                {pinnedMessages.length === 0 ? (
                  <p className="mt-1 text-xs text-amber-800">
                    No pinned messages yet. Pin important updates or links from any message menu.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-1.5">
                    {pinnedMessages.map((pm) => (
                      <li
                        key={pm.id}
                        className="flex items-start justify-between gap-2 rounded-lg border border-amber-200 bg-white px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-semibold text-slate-900">{pm.senderName}:</span>{" "}
                          <span className="text-slate-700">{pm.body || pm.attachmentName}</span>
                        </div>
                        {activeChannel.canModerate ? (
                          <button
                            type="button"
                            onClick={() => void handleTogglePin(pm)}
                            className="shrink-0 text-[10px] font-medium text-amber-800 hover:underline"
                          >
                            Unpin
                          </button>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}

            {/* AI Summary card */}
            {summaryCard ? (
              <div className="border-b border-blue-200 bg-blue-50/70 px-4 py-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-800">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    AI Thread Summary
                  </div>
                  <button
                    type="button"
                    onClick={() => setSummaryCard(null)}
                    aria-label="Dismiss summary"
                    className="text-blue-700 hover:text-blue-900"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="mt-1.5 whitespace-pre-wrap text-xs text-slate-800">
                  {summaryCard.summary}
                </p>
                <p className="mt-1.5 text-[10px] text-slate-500">{summaryCard.note}</p>
              </div>
            ) : null}

            {/* Message Feed */}
            <div className="flex-1 overflow-y-auto px-3 py-4 sm:px-5">
              {loadingMessages ? (
                <div className="flex h-full items-center justify-center text-xs text-slate-500">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading messages...
                </div>
              ) : messages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                    <ActiveIcon className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <p className="mt-3 text-sm font-semibold text-slate-900">
                    Welcome to{" "}
                    {activeChannel.kind === "dm" ? activeChannel.name : `#${activeChannel.name}`}
                  </p>
                  <p className="mt-1 max-w-sm text-xs text-slate-500">
                    {activeChannel.description ||
                      "Start the conversation below. Use @ to mention teammates, attach files, or create a poll."}
                  </p>
                </div>
              ) : (
                <ul className="space-y-3">
                  {messages.map((msg) => {
                    const isMine = msg.senderUserId === currentUser.userId;
                    const isDeleted = Boolean(msg.deletedAt);
                    const isImage = Boolean(msg.attachmentMime?.startsWith("image/") && msg.attachmentUrl);
                    const canDelete = isMine || activeChannel.canModerate;
                    const canPin = activeChannel.canModerate && !isDeleted;

                    return (
                      <li
                        key={msg.id}
                        className="group relative flex items-start gap-2.5 rounded-xl px-2 py-1.5 transition hover:bg-slate-50"
                      >
                        <span
                          className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold text-white"
                          style={{ backgroundColor: isMine ? org.brandColor : "#475569" }}
                          aria-hidden="true"
                        >
                          {initialsFor(msg.senderName)}
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline gap-1.5">
                            <span className="text-xs font-semibold text-slate-900">
                              {msg.senderName}
                            </span>
                            {msg.senderTitle ? (
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                                {msg.senderTitle}
                              </span>
                            ) : null}
                            <span className="text-[10px] text-slate-400">
                              {formatMessageTime(msg.createdAt)}
                            </span>
                            {msg.editedAt && !isDeleted ? (
                              <span className="text-[10px] italic text-slate-400">(edited)</span>
                            ) : null}
                            {msg.pinnedAt && !isDeleted ? (
                              <span className="inline-flex items-center gap-0.5 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                                <Pin className="h-2.5 w-2.5" /> Pinned
                              </span>
                            ) : null}
                          </div>

                          {msg.replyPreview && !isDeleted ? (
                            <div className="mt-1 flex items-center gap-1.5 rounded-md border-l-2 border-blue-400 bg-slate-100 px-2 py-1 text-[11px] text-slate-600">
                              <Reply className="h-3 w-3 shrink-0" />
                              <span className="font-semibold">{msg.replyPreview.senderName}:</span>
                              <span className="truncate">{msg.replyPreview.body}</span>
                            </div>
                          ) : null}

                          {isDeleted ? (
                            <p className="mt-0.5 text-xs italic text-slate-400">
                              This message was deleted.
                            </p>
                          ) : editingMsgId === msg.id ? (
                            <div className="mt-1 space-y-1.5">
                              <textarea
                                value={editingBody}
                                onChange={(e) => setEditingBody(e.target.value)}
                                rows={2}
                                className="w-full rounded-lg border border-blue-500 px-2.5 py-1.5 text-xs outline-none"
                              />
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => void handleSaveEdit(msg.id)}
                                  className="rounded-md bg-blue-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-blue-700"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingMsgId(null)}
                                  className="text-[11px] text-slate-500 hover:text-slate-800"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : msg.poll ? (
                            <div className="mt-1.5 max-w-md rounded-xl border border-slate-200 bg-slate-50 p-3">
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-xs font-semibold text-slate-900">
                                  {msg.poll.question}
                                </p>
                                {msg.poll.closedAt ? (
                                  <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                                    Closed
                                  </span>
                                ) : null}
                              </div>
                              <p className="mt-0.5 text-[10px] text-slate-500">
                                {msg.poll.allowMultiple ? "Multiple choice" : "Single choice"} ·{" "}
                                {msg.poll.votes.length} vote(s)
                              </p>
                              <div className="mt-2 space-y-1.5">
                                {msg.poll.options.map((opt) => {
                                  const optVotes = msg.poll!.votes.filter(
                                    (v) => v.optionId === opt.id
                                  );
                                  const total = msg.poll!.votes.length;
                                  const pct = total > 0 ? Math.round((optVotes.length / total) * 100) : 0;
                                  const myVote = optVotes.some(
                                    (v) => v.userId === currentUser.userId
                                  );
                                  return (
                                    <button
                                      key={opt.id}
                                      type="button"
                                      disabled={Boolean(msg.poll!.closedAt)}
                                      onClick={() => void handleVotePoll(msg.poll!.id, opt.id)}
                                      className={`relative w-full overflow-hidden rounded-lg border px-2.5 py-1.5 text-left text-xs transition ${
                                        myVote
                                          ? "border-blue-600 bg-white font-medium text-blue-800"
                                          : "border-slate-200 bg-white text-slate-800 hover:border-blue-300"
                                      }`}
                                    >
                                      <span
                                        className="absolute inset-y-0 left-0 bg-blue-50 transition-all"
                                        style={{ width: `${pct}%` }}
                                        aria-hidden="true"
                                      />
                                      <span className="relative flex items-center justify-between gap-2">
                                        <span>{opt.label}</span>
                                        <span className="text-[10px] text-slate-500">
                                          {optVotes.length} ({pct}%)
                                        </span>
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                              {!msg.poll.closedAt &&
                              (msg.poll.createdByUserId === currentUser.userId ||
                                activeChannel.canModerate) ? (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await closePollAction({
                                      orgSlug: org.slug,
                                      pollId: msg.poll!.id,
                                    });
                                    await refreshActiveMessages(activeChannel.id, false);
                                  }}
                                  className="mt-2 text-[10px] font-medium text-slate-500 hover:text-slate-800"
                                >
                                  Close poll
                                </button>
                              ) : null}
                            </div>
                          ) : (
                            <>
                              {msg.body ? (
                                <p className="mt-0.5 whitespace-pre-wrap break-words text-sm text-slate-800">
                                  {renderMessageText(msg.body)}
                                </p>
                              ) : null}

                              {msg.attachmentName && msg.attachmentUrl ? (
                                isImage ? (
                                  <a
                                    href={msg.attachmentUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="mt-2 inline-block overflow-hidden rounded-xl border border-slate-200"
                                  >
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={msg.attachmentUrl}
                                      alt={msg.attachmentName}
                                      className="max-h-60 max-w-full object-contain"
                                    />
                                  </a>
                                ) : (
                                  <a
                                    href={msg.attachmentUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="mt-2 inline-flex max-w-xs items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 hover:bg-slate-100"
                                  >
                                    <FileText className="h-4 w-4 shrink-0 text-blue-600" />
                                    <span className="min-w-0 flex-1 truncate font-medium">
                                      {msg.attachmentName}
                                    </span>
                                    {msg.attachmentSize ? (
                                      <span className="shrink-0 text-[10px] text-slate-500">
                                        {formatFileSize(msg.attachmentSize)}
                                      </span>
                                    ) : null}
                                    <Download className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                  </a>
                                )
                              ) : null}
                            </>
                          )}

                          {/* Linked Task / Memory badges */}
                          {(msg.linkedTaskId || msg.linkedDocId) && !isDeleted ? (
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {msg.linkedTaskId ? (
                                <Link
                                  href={`/org/${org.slug}/tasks`}
                                  className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-800 hover:underline"
                                >
                                  <CheckSquare className="h-2.5 w-2.5" /> Task created
                                </Link>
                              ) : null}
                              {msg.linkedDocId ? (
                                <Link
                                  href={`/org/${org.slug}/memory`}
                                  className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-800 hover:underline"
                                >
                                  <BookOpen className="h-2.5 w-2.5" /> Saved to Memory
                                </Link>
                              ) : null}
                            </div>
                          ) : null}

                          {/* Reactions */}
                          {msg.reactions.length > 0 && !isDeleted ? (
                            <div className="mt-1.5 flex flex-wrap items-center gap-1">
                              {msg.reactions.map((r) => (
                                <button
                                  key={r.emoji}
                                  type="button"
                                  onClick={() => void handleToggleReaction(msg.id, r.emoji)}
                                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] transition ${
                                    r.reactedByMe
                                      ? "border-blue-400 bg-blue-50 text-blue-800"
                                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                                  }`}
                                >
                                  <span>{r.emoji}</span>
                                  <span className="font-medium">{r.count}</span>
                                </button>
                              ))}
                            </div>
                          ) : null}

                          {/* Inline emoji picker popover */}
                          {emojiPickerFor === msg.id ? (
                            <div className="mt-1.5 inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
                              {CHAT_QUICK_EMOJIS.map((emoji) => (
                                <button
                                  key={emoji}
                                  type="button"
                                  onClick={() => void handleToggleReaction(msg.id, emoji)}
                                  className="rounded-lg px-1.5 py-0.5 text-sm hover:bg-slate-100"
                                >
                                  {emoji}
                                </button>
                              ))}
                              <button
                                type="button"
                                onClick={() => setEmojiPickerFor(null)}
                                aria-label="Close reactions"
                                className="rounded p-1 text-slate-400 hover:text-slate-700"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </div>
                          ) : null}
                        </div>

                        {/* Message actions bar */}
                        {!isDeleted && editingMsgId !== msg.id ? (
                          <div className="flex shrink-0 items-center gap-0.5 rounded-lg border border-slate-200 bg-white p-0.5 opacity-100 shadow-xs sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                            <button
                              type="button"
                              onClick={() => setEmojiPickerFor(emojiPickerFor === msg.id ? null : msg.id)}
                              title="React"
                              aria-label="Add reaction"
                              className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            >
                              <Smile className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setReplyTo(msg)}
                              title="Reply"
                              aria-label="Reply to message"
                              className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            >
                              <Reply className="h-3.5 w-3.5" />
                            </button>
                            {permissions.canCreateTask && msg.body && !msg.poll ? (
                              <button
                                type="button"
                                onClick={() => setModal({ type: "task", message: msg })}
                                title="Turn into task"
                                aria-label="Turn message into task"
                                className="rounded p-1 text-slate-500 hover:bg-emerald-50 hover:text-emerald-700"
                              >
                                <CheckSquare className="h-3.5 w-3.5" />
                              </button>
                            ) : null}
                            {permissions.canWriteDoc && msg.body && !msg.poll ? (
                              <button
                                type="button"
                                onClick={() => setModal({ type: "memory", message: msg })}
                                title="Save to Memory"
                                aria-label="Save message to Memory"
                                className="rounded p-1 text-slate-500 hover:bg-blue-50 hover:text-blue-700"
                              >
                                <BookOpen className="h-3.5 w-3.5" />
                              </button>
                            ) : null}
                            {canPin ? (
                              <button
                                type="button"
                                onClick={() => void handleTogglePin(msg)}
                                title={msg.pinnedAt ? "Unpin" : "Pin message"}
                                aria-label={msg.pinnedAt ? "Unpin message" : "Pin message"}
                                className="rounded p-1 text-slate-500 hover:bg-amber-50 hover:text-amber-700"
                              >
                                {msg.pinnedAt ? (
                                  <PinOff className="h-3.5 w-3.5" />
                                ) : (
                                  <Pin className="h-3.5 w-3.5" />
                                )}
                              </button>
                            ) : null}
                            {isMine && !msg.poll ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingMsgId(msg.id);
                                  setEditingBody(msg.body);
                                }}
                                title="Edit"
                                aria-label="Edit message"
                                className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            ) : null}
                            {canDelete ? (
                              <button
                                type="button"
                                onClick={() => void handleDeleteMessage(msg.id)}
                                title="Delete"
                                aria-label="Delete message"
                                className="rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-700"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            ) : null}
                          </div>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              )}
              <div ref={scrollEndRef} />
            </div>

            {/* Composer */}
            <div className="relative border-t border-slate-200 bg-white p-3">
              {/* @mention autocomplete dropdown */}
              {mentionMatches.length > 0 ? (
                <div className="absolute bottom-full left-3 right-3 z-20 mb-1 max-w-xs overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
                  {mentionMatches.map((m) => (
                    <button
                      key={m.userId}
                      type="button"
                      onClick={() => insertMention(m)}
                      className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs hover:bg-blue-50"
                    >
                      <span className="truncate font-medium text-slate-900">{m.name}</span>
                      <span className="truncate text-[10px] text-slate-500">{m.email}</span>
                    </button>
                  ))}
                </div>
              ) : null}

              {!activeChannel.canPost ? (
                <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {activeChannel.isReadOnly
                      ? "This channel is read-only. Only moderators and Organization Managers can post."
                      : "You do not have permission to send messages in this channel."}
                  </span>
                </div>
              ) : (
                <>
                  {replyTo ? (
                    <div className="mb-2 flex items-center justify-between gap-2 rounded-lg border-l-2 border-blue-500 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700">
                      <span className="truncate">
                        Replying to <strong>{replyTo.senderName}</strong>:{" "}
                        {replyTo.body.slice(0, 80)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setReplyTo(null)}
                        aria-label="Cancel reply"
                        className="text-slate-400 hover:text-slate-800"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : null}

                  {pendingAttachment ? (
                    <div className="mb-2 inline-flex max-w-full items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs text-blue-800">
                      <Paperclip className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate font-medium">{pendingAttachment.name}</span>
                      <span className="shrink-0 text-[10px]">
                        {formatFileSize(pendingAttachment.size)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setPendingAttachment(null)}
                        aria-label="Remove attachment"
                        className="hover:text-red-700"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : null}

                  <div className="flex items-end gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      className="hidden"
                      accept="image/png,image/jpeg,image/webp,image/gif,application/pdf,text/plain,text/csv,.docx,.xlsx"
                      onChange={handleFileSelected}
                    />
                    <button
                      type="button"
                      disabled={uploadingFile}
                      onClick={() => fileInputRef.current?.click()}
                      title="Attach image or document (max 5 MB)"
                      aria-label="Attach file"
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-50"
                    >
                      {uploadingFile ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Paperclip className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setModal("poll")}
                      title="Create poll"
                      aria-label="Create poll"
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100"
                    >
                      <BarChart2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <textarea
                      rows={1}
                      value={draft}
                      onChange={(e) => handleDraftChange(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          void handleSend();
                        }
                      }}
                      placeholder={`Message ${activeChannel.kind === "dm" ? activeChannel.name : `#${activeChannel.name}`}... (use @ to mention)`}
                      className="max-h-32 min-h-[40px] flex-1 resize-none rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
                    />
                    <button
                      type="button"
                      disabled={sending || (!draft.trim() && !pendingAttachment)}
                      onClick={() => void handleSend()}
                      aria-label="Send message"
                      className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                    >
                      {sending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span className="hidden sm:inline">Send</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
            <p className="text-sm font-semibold text-slate-900">Select a channel</p>
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="mt-3 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white md:hidden"
            >
              Browse channels
            </button>
          </div>
        )}
      </section>

      {/* Modals */}
      {modal === "dm" ? (
        <NewDmModal
          members={members}
          currentUserId={currentUser.userId}
          onClose={() => setModal(null)}
          onStartDm={async (membershipId) => {
            const res = await startDmChannelAction(org.slug, membershipId);
            if (!res.ok || !res.data) {
              showNotice("error", res.error ?? "Could not start DM.");
              return;
            }
            const target = members.find((m) => m.membershipId === membershipId);
            if (!channels.some((c) => c.id === res.data!.channelId)) {
              setChannels((prev) => [
                ...prev,
                {
                  id: res.data!.channelId,
                  orgId: org.id,
                  kind: "dm",
                  name: target?.name ?? "Direct message",
                  slug: null,
                  description: "Private direct message",
                  unitId: null,
                  projectId: null,
                  isReadOnly: false,
                  isArchived: false,
                  lastMessageAt: new Date().toISOString(),
                  unreadCount: 0,
                  muted: false,
                  otherUserId: target?.userId ?? null,
                  canModerate: false,
                  canPost: true,
                },
              ]);
            }
            setModal(null);
            await selectChannel(res.data.channelId);
          }}
        />
      ) : null}

      {modal === "group" ? (
        <NewGroupModal
          members={members}
          currentUserId={currentUser.userId}
          onClose={() => setModal(null)}
          onCreate={async ({ name, description, memberIds }) => {
            const res = await createGroupChannelAction({
              orgSlug: org.slug,
              name,
              description,
              memberMembershipIds: memberIds,
            });
            if (!res.ok || !res.data) {
              return res.error ?? "Could not create group.";
            }
            setChannels((prev) => [
              ...prev,
              {
                id: res.data!.channelId,
                orgId: org.id,
                kind: "group",
                name,
                slug: null,
                description,
                unitId: null,
                projectId: null,
                isReadOnly: false,
                isArchived: false,
                lastMessageAt: new Date().toISOString(),
                unreadCount: 0,
                muted: false,
                canModerate: true,
                canPost: true,
                memberUserIds: [
                  currentUser.userId,
                  ...members
                    .filter((m) => memberIds.includes(m.membershipId))
                    .map((m) => m.userId),
                ],
              },
            ]);
            setModal(null);
            await selectChannel(res.data.channelId);
            return null;
          }}
        />
      ) : null}

      {modal === "project" ? (
        <ProjectChannelModal
          projects={projects}
          onClose={() => setModal(null)}
          onOpenProject={async (projectId) => {
            const res = await openProjectChannelAction(org.slug, projectId);
            if (!res.ok || !res.data) {
              showNotice("error", res.error ?? "Could not open project channel.");
              return;
            }
            const proj = projects.find((p) => p.id === projectId);
            if (!channels.some((c) => c.id === res.data!.channelId)) {
              setChannels((prev) => [
                ...prev,
                {
                  id: res.data!.channelId,
                  orgId: org.id,
                  kind: "project",
                  name: proj?.title ?? "Project",
                  slug: null,
                  description: "Project discussion channel",
                  unitId: null,
                  projectId,
                  isReadOnly: false,
                  isArchived: false,
                  lastMessageAt: null,
                  unreadCount: 0,
                  muted: false,
                  canModerate: permissions.canModerate,
                  canPost: permissions.canSend,
                },
              ]);
            }
            setModal(null);
            await selectChannel(res.data.channelId);
          }}
        />
      ) : null}

      {modal === "add_members" && activeChannel ? (
        <AddGroupMembersModal
          members={members}
          currentMemberUserIds={activeChannel.memberUserIds ?? [currentUser.userId]}
          currentUserId={currentUser.userId}
          onClose={() => setModal(null)}
          onAdd={async (memberIds) => {
            const res = await addGroupMembersAction({
              orgSlug: org.slug,
              channelId: activeChannel.id,
              memberMembershipIds: memberIds,
            });
            if (!res.ok) return res.error ?? "Could not add members.";
            const addedUserIds = members
              .filter((m) => memberIds.includes(m.membershipId))
              .map((m) => m.userId);
            setChannels((prev) =>
              prev.map((c) =>
                c.id === activeChannel.id
                  ? {
                      ...c,
                      memberUserIds: Array.from(
                        new Set([...(c.memberUserIds ?? [currentUser.userId]), ...addedUserIds])
                      ),
                    }
                  : c
              )
            );
            showNotice("success", "Members added to group.");
            router.refresh();
            return null;
          }}
          onRemove={async (targetUserId) => {
            const res = await removeGroupMemberAction({
              orgSlug: org.slug,
              channelId: activeChannel.id,
              targetUserId,
            });
            if (!res.ok) return res.error ?? "Could not remove member.";
            setChannels((prev) =>
              prev.map((c) =>
                c.id === activeChannel.id
                  ? {
                      ...c,
                      memberUserIds: (c.memberUserIds ?? []).filter((id) => id !== targetUserId),
                    }
                  : c
              )
            );
            showNotice("success", "Member removed from group.");
            router.refresh();
            return null;
          }}
        />
      ) : null}

      {modal === "poll" && activeChannel ? (
        <NewPollModal
          onClose={() => setModal(null)}
          onCreate={async ({ question, options, allowMultiple }) => {
            const res = await createPollAction({
              orgSlug: org.slug,
              channelId: activeChannel.id,
              question,
              options,
              allowMultiple,
            });
            if (!res.ok) return res.error ?? "Could not create poll.";
            setModal(null);
            await refreshActiveMessages(activeChannel.id, false);
            return null;
          }}
        />
      ) : null}

      {modal && typeof modal === "object" && modal.type === "task" && activeChannel ? (
        <ConvertToTaskModal
          message={modal.message}
          members={members}
          canAssign={permissions.canAssignTask}
          onClose={() => setModal(null)}
          onConvert={async (input) => {
            const res = await convertMessageToTaskAction({
              orgSlug: org.slug,
              messageId: modal.message.id,
              ...input,
            });
            if (!res.ok) return res.error ?? "Could not create task.";
            setModal(null);
            showNotice("success", "Task created and linked to this message.");
            await refreshActiveMessages(activeChannel.id, false);
            return null;
          }}
        />
      ) : null}

      {modal && typeof modal === "object" && modal.type === "memory" && activeChannel ? (
        <SaveToMemoryModal
          message={modal.message}
          onClose={() => setModal(null)}
          onSave={async (input) => {
            const res = await saveMessageToMemoryAction({
              orgSlug: org.slug,
              messageId: modal.message.id,
              ...input,
            });
            if (!res.ok) return res.error ?? "Could not save to Memory.";
            setModal(null);
            showNotice("success", "Saved to Organization Memory.");
            await refreshActiveMessages(activeChannel.id, false);
            return null;
          }}
        />
      ) : null}
    </div>
  );
}
