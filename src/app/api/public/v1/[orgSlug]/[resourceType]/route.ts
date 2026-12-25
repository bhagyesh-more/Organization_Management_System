import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  extractBearerToken,
  hashApiToken,
  isValidPublicResourceType,
} from "@/modules/publishing/tokens";
import { checkRateLimit } from "@/lib/rate-limit";

/**
 * Controlled Read-Only Public Publishing API (brief Section 7).
 * External public websites authenticate with a scoped, hashed `oms_pub_*` token
 * and receive ONLY explicitly approved & published items.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ orgSlug: string; resourceType: string }> }
) {
  const { orgSlug, resourceType } = await params;
  const clientIp = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const rate = checkRateLimit(`pub:${orgSlug}:${clientIp}`, 60, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Try again shortly." },
      { status: 429, headers: { "Retry-After": String(Math.ceil((rate.resetAt - Date.now()) / 1000)) } }
    );
  }

  if (!isValidPublicResourceType(resourceType)) {
    return NextResponse.json(
      { error: "Unsupported resource type. Allowed: announcement, event, achievement." },
      { status: 400 }
    );
  }

  const rawToken = extractBearerToken(request.headers.get("authorization"));
  if (!rawToken) {
    return NextResponse.json({ error: "Missing Bearer token." }, { status: 401 });
  }

  const tokenHash = hashApiToken(rawToken);
  const supabase = await createSupabaseServerClient();

  const { data: valid } = await supabase.rpc("verify_public_api_token", {
    p_org_slug: orgSlug,
    p_token_hash: tokenHash,
  });

  if (!valid) {
    return NextResponse.json({ error: "Invalid or revoked API token." }, { status: 401 });
  }

  const { data: items, error } = await supabase.rpc("get_published_public_items", {
    p_org_slug: orgSlug,
    p_resource_type: resourceType,
    p_token_hash: tokenHash,
  });

  if (error) {
    return NextResponse.json({ error: "Failed to load published items." }, { status: 500 });
  }

  return NextResponse.json(
    {
      org: orgSlug,
      resourceType,
      count: (items ?? []).length,
      items: items ?? [],
    },
    {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    }
  );
}
