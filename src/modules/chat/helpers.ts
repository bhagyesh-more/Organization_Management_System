export type ChatChannelKind =
  | "org_general"
  | "org_announcements"
  | "unit"
  | "project"
  | "group"
  | "dm";

export interface ChatMemberOption {
  membershipId: string;
  userId: string;
  name: string;
  email: string;
  title: string | null;
  avatarUrl: string | null;
}

export interface ChatChannelView {
  id: string;
  orgId: string;
  kind: ChatChannelKind;
  name: string;
  slug: string | null;
  description: string;
  unitId: string | null;
  projectId: string | null;
  isReadOnly: boolean;
  isArchived: boolean;
  lastMessageAt: string | null;
  unreadCount: number;
  muted: boolean;
  otherUserId?: string | null;
  canModerate: boolean;
  canPost: boolean;
  memberCount?: number;
  memberUserIds?: string[];
}

export interface ChatReactionSummary {
  emoji: string;
  count: number;
  reactedByMe: boolean;
}

export interface ChatPollOption {
  id: string;
  label: string;
}

export interface ChatPollView {
  id: string;
  messageId: string;
  question: string;
  options: ChatPollOption[];
  allowMultiple: boolean;
  closedAt: string | null;
  createdByUserId: string | null;
  votes: Array<{ optionId: string; userId: string }>;
}

export interface ChatMessageView {
  id: string;
  orgId: string;
  channelId: string;
  senderUserId: string;
  senderMembershipId: string | null;
  senderName: string;
  senderTitle: string | null;
  body: string;
  replyToMessageId: string | null;
  replyPreview?: {
    id: string;
    senderName: string;
    body: string;
  } | null;
  mentionedUserIds: string[];
  attachmentPath: string | null;
  attachmentName: string | null;
  attachmentMime: string | null;
  attachmentSize: number | null;
  attachmentUrl?: string | null;
  pinnedAt: string | null;
  editedAt: string | null;
  deletedAt: string | null;
  linkedTaskId: string | null;
  linkedDocId: string | null;
  createdAt: string;
  reactions: ChatReactionSummary[];
  poll: ChatPollView | null;
}

export const CHAT_MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

export const CHAT_QUICK_EMOJIS = ["👍", "❤️", "🎉", "✅", "👀", "🚀", "🙌", "🔥"] as const;

export const ALLOWED_CHAT_MIME_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "application/pdf": "pdf",
  "text/plain": "txt",
  "text/csv": "csv",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
};

/**
 * Validates binary magic bytes for common chat attachment formats.
 * Strictly rejects HTML/SVG/JS disguised as images or documents.
 */
export function matchesChatFileMagicBytes(buffer: Buffer | Uint8Array, ext: string): boolean {
  if (ext === "png") {
    return (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (ext === "jpg") {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (ext === "gif") {
    return (
      buffer.length >= 6 &&
      buffer[0] === 0x47 &&
      buffer[1] === 0x49 &&
      buffer[2] === 0x46 &&
      buffer[3] === 0x38
    );
  }
  if (ext === "webp") {
    if (buffer.length < 12) return false;
    const head = String.fromCharCode(buffer[0]!, buffer[1]!, buffer[2]!, buffer[3]!);
    const riffType = String.fromCharCode(buffer[8]!, buffer[9]!, buffer[10]!, buffer[11]!);
    return head === "RIFF" && riffType === "WEBP";
  }
  if (ext === "pdf") {
    if (buffer.length < 5) return false;
    const head = String.fromCharCode(
      buffer[0]!,
      buffer[1]!,
      buffer[2]!,
      buffer[3]!,
      buffer[4]!
    );
    return head === "%PDF-";
  }
  if (ext === "docx" || ext === "xlsx") {
    return (
      buffer.length >= 4 &&
      buffer[0] === 0x50 &&
      buffer[1] === 0x4b &&
      (buffer[2] === 0x03 || buffer[2] === 0x05 || buffer[2] === 0x07) &&
      (buffer[3] === 0x04 || buffer[3] === 0x06 || buffer[3] === 0x08)
    );
  }
  if (ext === "txt" || ext === "csv") {
    // Disallow NUL bytes in plain text / CSV uploads
    const checkLen = Math.min(buffer.length, 512);
    for (let i = 0; i < checkLen; i++) {
      if (buffer[i] === 0x00) return false;
    }
    return true;
  }
  return false;
}

export function sanitizeAttachmentFilename(name: string): string {
  const cleaned = name
    .replace(/[\r\n\t/\\]+/g, "_")
    .replace(/[^a-zA-Z0-9._ -]/g, "")
    .trim();
  return (cleaned || "attachment").slice(0, 120);
}

/**
 * Extracts mentioned user IDs from a message body matching `@email-local`,
 * `@firstName`, or `@"Full Name"` / `@full_name` against active org members.
 */
export function extractMentionedUserIds(
  body: string,
  members: Array<{ userId: string; name: string; email: string }>,
  excludeUserId?: string
): string[] {
  const lowerBody = body.toLowerCase();
  if (!lowerBody.includes("@")) return [];

  const matched = new Set<string>();
  const tokens = Array.from(lowerBody.matchAll(/@([a-z0-9._-]{2,64})/g)).map((m) => m[1] ?? "");

  for (const member of members) {
    if (excludeUserId && member.userId === excludeUserId) continue;

    const emailLocal = (member.email.split("@")[0] ?? "").toLowerCase();
    const fullNameLower = member.name.trim().toLowerCase();
    const firstName = fullNameLower.split(/\s+/)[0] ?? "";
    const handle = fullNameLower.replace(/\s+/g, "_");

    const explicitFullMention = fullNameLower.length >= 2 && lowerBody.includes(`@${fullNameLower}`);
    const tokenMatch = tokens.some(
      (token) =>
        (emailLocal.length >= 2 && token === emailLocal) ||
        (firstName.length >= 2 && token === firstName) ||
        (handle.length >= 2 && token === handle)
    );

    if (explicitFullMention || tokenMatch) {
      matched.add(member.userId);
    }
  }

  return Array.from(matched);
}

export function buildMentionHandle(name: string, email: string): string {
  const cleanName = name.trim().toLowerCase();
  if (cleanName) {
    return cleanName.replace(/\s+/g, "_").replace(/[^a-z0-9._-]/g, "");
  }
  return (email.split("@")[0] ?? "member").toLowerCase().replace(/[^a-z0-9._-]/g, "");
}

export function formatFileSize(bytes: number | null): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function parsePollOptions(raw: unknown): ChatPollOption[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item, idx) => {
      if (!item || typeof item !== "object") return null;
      const obj = item as Record<string, unknown>;
      const id = typeof obj.id === "string" && obj.id.trim() ? obj.id.trim() : `opt_${idx + 1}`;
      const label = typeof obj.label === "string" ? obj.label.trim() : "";
      if (!label) return null;
      return { id, label };
    })
    .filter((item): item is ChatPollOption => item !== null);
}

export function aggregateReactions(
  rows: Array<{ message_id: string; emoji: string; user_id: string }>,
  currentUserId: string
): Map<string, ChatReactionSummary[]> {
  const byMessage = new Map<string, Map<string, { count: number; reactedByMe: boolean }>>();

  for (const row of rows) {
    let emojiMap = byMessage.get(row.message_id);
    if (!emojiMap) {
      emojiMap = new Map();
      byMessage.set(row.message_id, emojiMap);
    }
    const existing = emojiMap.get(row.emoji) ?? { count: 0, reactedByMe: false };
    existing.count += 1;
    if (row.user_id === currentUserId) {
      existing.reactedByMe = true;
    }
    emojiMap.set(row.emoji, existing);
  }

  const out = new Map<string, ChatReactionSummary[]>();
  for (const [messageId, emojiMap] of byMessage.entries()) {
    out.set(
      messageId,
      Array.from(emojiMap.entries()).map(([emoji, meta]) => ({
        emoji,
        count: meta.count,
        reactedByMe: meta.reactedByMe,
      }))
    );
  }
  return out;
}

export function buildChatSummaryPrompt(
  channelName: string,
  messages: Array<{ senderName: string; body: string; createdAt: string }>
): string {
  const lines = messages.slice(-60).map((m) => {
    const time = m.createdAt.slice(11, 16);
    const body = m.body.replace(/\s+/g, " ").trim().slice(0, 400);
    return `[${time}] ${m.senderName}: ${body}`;
  });
  return [
    `Summarize the recent conversation in #${channelName}.`,
    "Return a concise recap with:",
    "1) Key points discussed (bullet points)",
    "2) Decisions made (if any)",
    "3) Suggested action items (if any — remind the reader these are drafts requiring human approval)",
    "",
    "Transcript:",
    lines.join("\n"),
  ].join("\n");
}
