import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  getAiProvider,
  type AssistantMessageTurn,
  type CitedSource,
  type WorkspaceAssistantContext,
} from "@/modules/ai/provider";
import { resolveTerminology } from "@/modules/organizations/context";
import { computeDeadlineHealth, type LifecycleCategory } from "@/modules/tasks/lifecycle";
import { parseDraftActionItems } from "@/modules/memory/action-items";
import { checkRateLimit } from "@/lib/rate-limit";

const querySchema = z.object({
  question: z.string().trim().min(1).max(1000),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(2000),
      })
    )
    .max(10)
    .optional(),
});

/**
 * Permission-aware conversational Organizational Assistant endpoint.
 * Combines live RLS-filtered workspace stats with authorized Memory document
 * excerpts (`search_authorized_documents` SECURITY INVOKER).
 * Read-only: NEVER silently creates or assigns tasks.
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

  const rate = checkRateLimit(`assistant:${user.id}:${orgSlug}`, 20, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many assistant messages. Please wait a moment and retry." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = querySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Message must be 1–1000 characters." }, { status: 400 });
  }

  const { data: org } = await supabase
    .from("organizations")
    .select("id, slug, name, terminology")
    .eq("slug", orgSlug)
    .maybeSingle();

  if (!org) {
    return NextResponse.json({ error: "Workspace not found." }, { status: 404 });
  }

  const [
    { data: matches },
    { data: units },
    { data: roles },
    { data: statuses },
    { data: tasks },
    { data: members },
    { count: projectsCount },
    { count: eventsCount },
    { count: docsCount },
    { count: pendingInvitesCount },
    { data: myMembership },
  ] = await Promise.all([
    supabase.rpc("search_authorized_documents", {
      target_org_id: org.id,
      search_query: parsed.data.question,
      max_results: 5,
    }),
    supabase.from("org_units").select("name").eq("org_id", org.id).eq("is_archived", false),
    supabase.from("roles").select("name").eq("org_id", org.id).order("name"),
    supabase.from("workflow_statuses").select("id, lifecycle").eq("org_id", org.id),
    supabase
      .from("tasks")
      .select("status_id, due_at, completed_at")
      .eq("org_id", org.id),
    supabase.from("org_memberships").select("status").eq("org_id", org.id),
    supabase.from("projects").select("id", { count: "exact", head: true }).eq("org_id", org.id),
    supabase.from("events").select("id", { count: "exact", head: true }).eq("org_id", org.id),
    supabase.from("documents").select("id", { count: "exact", head: true }).eq("org_id", org.id),
    supabase
      .from("org_invitations")
      .select("id", { count: "exact", head: true })
      .eq("org_id", org.id)
      .is("accepted_at", null)
      .is("revoked_at", null),
    supabase
      .from("org_memberships")
      .select("title")
      .eq("org_id", org.id)
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  const matchIds = (matches ?? []).map((m) => m.id);
  const { data: matchedDocs } =
    matchIds.length > 0
      ? await supabase
          .from("documents")
          .select("id, body_markdown")
          .eq("org_id", org.id)
          .in("id", matchIds)
      : { data: [] as Array<{ id: string; body_markdown: string }> };

  const bodyMap = new Map((matchedDocs ?? []).map((d) => [d.id, d.body_markdown]));

  const sources: CitedSource[] = (matches ?? []).map((m) => ({
    id: m.id,
    title: m.title,
    docType: m.doc_type,
    visibility: m.visibility,
    excerpt: bodyMap.get(m.id)?.slice(0, 600),
  }));

  const statusMap = new Map((statuses ?? []).map((s) => [s.id, s.lifecycle as LifecycleCategory]));
  let activeTasks = 0;
  let overdueTasks = 0;
  let blockedTasks = 0;
  for (const t of tasks ?? []) {
    const lifecycle = statusMap.get(t.status_id) ?? "backlog";
    if (lifecycle !== "completed" && lifecycle !== "cancelled") activeTasks += 1;
    if (lifecycle === "blocked") blockedTasks += 1;
    if (computeDeadlineHealth({ lifecycle, dueAt: t.due_at, completedAt: t.completed_at }) === "overdue") {
      overdueTasks += 1;
    }
  }

  const terminology = resolveTerminology(org.terminology);
  const workspaceContext: WorkspaceAssistantContext = {
    orgName: org.name,
    orgSlug: org.slug,
    terminology: {
      unitPlural: terminology.unitPlural,
      memberPlural: terminology.memberPlural,
      projectSingular: terminology.projectSingular,
    },
    stats: {
      activeMembers: (members ?? []).filter((m) => m.status === "active").length,
      unitsCount: (units ?? []).length,
      unitNames: (units ?? []).map((u) => u.name),
      roleNames: (roles ?? []).map((r) => r.name),
      totalTasks: (tasks ?? []).length,
      activeTasks,
      overdueTasks,
      blockedTasks,
      projectsCount: projectsCount ?? 0,
      eventsCount: eventsCount ?? 0,
      docsCount: docsCount ?? 0,
      pendingInvitesCount: pendingInvitesCount ?? 0,
    },
    userRoleLabel: myMembership?.title ?? "Member",
  };

  const provider = getAiProvider();
  const history: AssistantMessageTurn[] = parsed.data.history ?? [];
  const result = await provider.answerFromSources(
    parsed.data.question,
    sources,
    workspaceContext,
    history
  );

  // Surface deterministic draft action items from top matched document (read-only)
  let suggestedActionItems: Array<{ title: string; sourceDocId: string; dueDate: string | null }> =
    [];
  if (sources[0]) {
    const topBody = bodyMap.get(sources[0].id);
    if (topBody) {
      suggestedActionItems = parseDraftActionItems(topBody).map((a) => ({
        title: a.title,
        sourceDocId: sources[0]!.id,
        dueDate: a.dueDate,
      }));
    }
  }

  return NextResponse.json({
    ...result,
    suggestedActionItems,
  });
}
