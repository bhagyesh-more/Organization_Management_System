import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Organization Snapshot Export (Data Portability — brief Section 11).
 * Restricted to workspace admins and scoped strictly to the caller's organization
 * via both server auth checks and RLS. Returns 401/403 JSON (never login redirect).
 */
export async function GET(
  _request: Request,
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

  const { data: org } = await supabase
    .from("organizations")
    .select("*")
    .eq("slug", orgSlug)
    .maybeSingle();

  if (!org) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { data: canExport } = await supabase.rpc("has_org_permission", {
    target_org_id: org.id,
    perm_key: "org.export",
  });

  if (!canExport) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const [statuses, units, projects, tasks, documents, decisions, contributions, handovers] =
    await Promise.all([
      supabase.from("workflow_statuses").select("*").eq("org_id", org.id),
      supabase.from("org_units").select("*").eq("org_id", org.id),
      supabase.from("projects").select("*").eq("org_id", org.id),
      supabase.from("tasks").select("*").eq("org_id", org.id),
      supabase
        .from("documents")
        .select("id, org_id, title, doc_type, visibility, body_markdown, unit_id, project_id, created_at, updated_at")
        .eq("org_id", org.id),
      supabase.from("decisions").select("*").eq("org_id", org.id),
      supabase.from("contributions").select("*").eq("org_id", org.id),
      supabase.from("handovers").select("*").eq("org_id", org.id),
    ]);

  await supabase.from("audit_logs").insert({
    org_id: org.id,
    actor_user_id: user.id,
    action: "org.exported",
    entity_type: "organization",
    entity_id: org.id,
    metadata: { format: "json" },
  });

  const snapshot = {
    exportedAt: new Date().toISOString(),
    schemaVersion: 1,
    organization: org,
    workflowStatuses: statuses.data ?? [],
    units: units.data ?? [],
    projects: projects.data ?? [],
    tasks: tasks.data ?? [],
    documents: documents.data ?? [],
    decisions: decisions.data ?? [],
    contributions: contributions.data ?? [],
    handovers: handovers.data ?? [],
  };

  return new NextResponse(JSON.stringify(snapshot, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${org.slug}-snapshot.json"`,
      "Cache-Control": "no-store",
    },
  });
}
