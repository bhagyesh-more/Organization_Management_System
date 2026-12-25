import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function csvCell(value: unknown): string {
  const raw = String(value ?? "");
  // Prevent CSV formula injection in spreadsheet tools
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}

/**
 * Exports authorized Member Contribution Passport rows as formula-safe CSV.
 * RLS enforces that regular members export only their own entries while
 * verifiers/admins export entries within their authorized scope.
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
    .select("id, slug")
    .eq("slug", orgSlug)
    .maybeSingle();

  if (!org) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const [{ data: entries }, { data: categories }] = await Promise.all([
    supabase
      .from("contributions")
      .select("title, category_id, occurred_on, hours_contributed, verification_status, verified_at, evidence_url, summary")
      .eq("org_id", org.id)
      .order("occurred_on", { ascending: false }),
    supabase
      .from("contribution_categories")
      .select("id, name")
      .eq("org_id", org.id),
  ]);

  const catMap = new Map((categories ?? []).map((c) => [c.id, c.name]));

  const header = [
    "Title",
    "Category",
    "Date",
    "Hours",
    "Status",
    "Verified At",
    "Evidence URL",
    "Summary",
  ].join(",");

  const rows = (entries ?? []).map((e) =>
    [
      csvCell(e.title),
      csvCell(catMap.get(e.category_id) ?? ""),
      csvCell(e.occurred_on),
      csvCell(e.hours_contributed ?? ""),
      csvCell(e.verification_status),
      csvCell(e.verified_at ?? ""),
      csvCell(e.evidence_url ?? ""),
      csvCell(e.summary),
    ].join(",")
  );

  const csv = [header, ...rows].join("\r\n");

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${org.slug}-contributions.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
