import { notFound } from "next/navigation";
import { loadChatWorkspaceData } from "@/modules/chat/queries";
import { ChatClient } from "@/components/oms/chat-client";

export default async function ChatPage({
  params,
  searchParams,
}: {
  params: Promise<{ orgSlug: string }>;
  searchParams: Promise<{ c?: string }>;
}) {
  const { orgSlug } = await params;
  const { c } = await searchParams;
  const data = await loadChatWorkspaceData(orgSlug, c);

  if (!data) {
    notFound();
  }

  return <ChatClient {...data} />;
}
