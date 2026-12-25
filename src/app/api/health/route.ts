import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/client";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    service: "organization-management-system",
    supabaseConfigured: isSupabaseConfigured(),
    aiProvider: process.env.AI_PROVIDER ?? "none",
    timestamp: new Date().toISOString(),
  });
}
