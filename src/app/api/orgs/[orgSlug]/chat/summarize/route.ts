import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { getAiProvider } from "@/modules/ai/provider";
import { buildChatSummaryPrompt } from "@/modules/chat/helpers";

const schema = z.object({
  channelId: z.string().uuid(),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ orgSlug: string }> }
) {
  const { orgSlug } = await params;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rate = checkRateLimit(`chat-summary:${user.id}:${orgSlug}`, 15, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many summary requests. Please wait a moment." },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid channel ID." }, { status: 400 });
  }

  const { data: org } = await supabase
    .from("organizations")
    .select("id, slug, name")
    .eq("slug", orgSlug)
    .maybeSingle();

  if (!org) {
    return NextResponse.json({ error: "Workspace not found." }, { status: 404 });
  }

  const [{ data: channel }, { data: messages }, { data: members }] = await Promise.all([
    supabase
      .from("chat_channels")
      .select("id, name, kind")
      .eq("org_id", org.id)
      .eq("id", parsed.data.channelId)
      .maybeSingle(),
    supabase
      .from("chat_messages")
      .select("sender_user_id, body, created_at")
      .eq("org_id", org.id)
      .eq("channel_id", parsed.data.channelId)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("org_memberships")
      .select("user_id")
      .eq("org_id", org.id),
  ]);

  if (!channel) {
    return NextResponse.json({ error: "Channel not found or access denied." }, { status: 404 });
  }

  const textMessages = (messages ?? [])
    .reverse()
    .filter((m) => m.body.trim().length > 0);

  if (textMessages.length === 0) {
    return NextResponse.json({
      mode: "empty",
      provider: "none",
      summary: "No messages to summarize in this channel yet.",
      note: "Post a few messages first, then summarize.",
    });
  }

  const summaryUserIds = (members ?? []).map((m) => m.user_id);
  const { data: summaryProfiles } =
    summaryUserIds.length > 0
      ? await supabase
          .from("profiles")
          .select("id, full_name, email")
          .in("id", summaryUserIds)
      : { data: [] as Array<{ id: string; full_name: string; email: string }> };
  const summaryProfileMap = new Map((summaryProfiles ?? []).map((p) => [p.id, p]));

  const nameMap = new Map<string, string>();
  for (const m of members ?? []) {
    const p = summaryProfileMap.get(m.user_id);
    nameMap.set(m.user_id, p?.full_name?.trim() || p?.email?.split("@")[0] || "Member");
  }

  const formatted = textMessages.map((m) => ({
    senderName: nameMap.get(m.sender_user_id) ?? "Member",
    body: m.body,
    createdAt: m.created_at,
  }));

  const provider = getAiProvider();
  if (provider.name === "none") {
    const recentBullets = formatted
      .slice(-6)
      .map((m) => `• ${m.senderName}: ${m.body.slice(0, 120)}`)
      .join("\n");
    return NextResponse.json({
      mode: "disabled_extractive",
      provider: "none",
      summary: `Recent highlights from #${channel.name} (${formatted.length} message(s)):\n${recentBullets}`,
      note: "AI_PROVIDER=none — showing recent message highlights. Enable Gemini for smart summaries.",
    });
  }

  const prompt = buildChatSummaryPrompt(channel.name, formatted);
  const answer = await provider.answerFromSources(prompt, [
    {
      id: channel.id,
      title: `Chat #${channel.name}`,
      docType: "note",
      visibility: channel.kind === "dm" || channel.kind === "group" ? "restricted_roles" : "org_members",
      excerpt: formatted
        .slice(-30)
        .map((m) => `${m.senderName}: ${m.body.slice(0, 200)}`)
        .join("\n"),
    },
  ]);

  return NextResponse.json({
    mode: answer.mode,
    provider: answer.provider,
    summary: answer.answer,
    note: answer.note,
  });
}
