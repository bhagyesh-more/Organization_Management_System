import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ orgSlug: string }> }
) {
  const { orgSlug } = await params;
  const { searchParams } = new URL(request.url);
  const path = searchParams.get("path") ?? "";

  if (!path || path.includes("..")) {
    return NextResponse.json({ error: "Invalid attachment path." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: org } = await supabase
    .from("organizations")
    .select("id")
    .eq("slug", orgSlug)
    .maybeSingle();

  if (!org || !path.startsWith(`${org.id}/`)) {
    return NextResponse.json({ error: "Attachment not found." }, { status: 404 });
  }

  const { data: signed, error } = await supabase.storage
    .from("oms-chat-files")
    .createSignedUrl(path, 3600);

  if (error || !signed?.signedUrl) {
    return NextResponse.json({ error: "Access denied or file missing." }, { status: 403 });
  }

  return NextResponse.json({ signedUrl: signed.signedUrl });
}
