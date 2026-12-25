import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAiProvider } from "@/modules/ai/provider";
import { parseDraftActionItems } from "@/modules/memory/action-items";

const querySchema = z.object({
  question: z.string().trim().min(2).max(500),
});

/**
 * Permission-aware Organizational Assistant endpoint (Phase 4).
 * Uses `search_authorized_documents` (SECURITY INVOKER) so retrieval strictly
 * obeys document-level RLS. Read-only: NEVER silently creates or assigns tasks.
 */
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = querySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Question must be 2–500 characters." }, { status: 400 });
  }

  const { data: org } = await supabase
    .from("organizations")
    .select("id")
    .eq("slug", orgSlug)
    .maybeSingle();

  if (!org) {
    return NextResponse.json({ error: "Workspace not found." }, { status: 404 });
  }

  const { data: matches } = await supabase.rpc("search_authorized_documents", {
    target_org_id: org.id,
    search_query: parsed.data.question,
    max_results: 5,
  });

  const sources = (matches ?? []).map((m) => ({
    id: m.id,
    title: m.title,
    docType: m.doc_type,
    visibility: m.visibility,
  }));

  const provider = getAiProvider();
  const result = await provider.answerFromSources(parsed.data.question, sources);

  // Surface deterministic draft action items from top matched document (read-only)
  let suggestedActionItems: Array<{ title: string; sourceDocId: string; dueDate: string | null }> = [];
  if (sources[0]) {
    const { data: topDoc } = await supabase
      .from("documents")
      .select("id, body_markdown")
      .eq("org_id", org.id)
      .eq("id", sources[0].id)
      .maybeSingle();
    if (topDoc) {
      suggestedActionItems = parseDraftActionItems(topDoc.body_markdown).map((a) => ({
        title: a.title,
        sourceDocId: topDoc.id,
        dueDate: a.dueDate,
      }));
    }
  }

  return NextResponse.json({
    ...result,
    suggestedActionItems,
  });
}
