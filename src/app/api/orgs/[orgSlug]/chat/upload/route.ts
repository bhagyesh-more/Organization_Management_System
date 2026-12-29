import crypto from "crypto";
import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  ALLOWED_CHAT_MIME_TYPES,
  CHAT_MAX_FILE_BYTES,
  matchesChatFileMagicBytes,
  sanitizeAttachmentFilename,
} from "@/modules/chat/helpers";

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

  const rate = checkRateLimit(`chat-upload:${user.id}:${orgSlug}`, 20, 60_000);
  if (!rate.allowed) {
    return NextResponse.json({ error: "Too many uploads. Please wait a moment." }, { status: 429 });
  }

  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ error: "Invalid multipart form data." }, { status: 400 });
  }

  const channelId = String(formData.get("channelId") ?? "").trim();
  const file = formData.get("file");

  if (!/^[0-9a-f-]{36}$/i.test(channelId)) {
    return NextResponse.json({ error: "Invalid channel ID." }, { status: 400 });
  }

  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: "Select a non-empty file to upload." }, { status: 400 });
  }

  if (file.size > CHAT_MAX_FILE_BYTES) {
    return NextResponse.json({ error: "Attachment must be 5 MB or smaller." }, { status: 400 });
  }

  const ext = ALLOWED_CHAT_MIME_TYPES[file.type];
  if (!ext) {
    return NextResponse.json(
      {
        error:
          "Unsupported file type. Allowed: PNG, JPEG, WebP, GIF, PDF, TXT, CSV, DOCX, XLSX (SVG/HTML blocked for safety).",
      },
      { status: 400 }
    );
  }

  const { data: org } = await supabase
    .from("organizations")
    .select("id")
    .eq("slug", orgSlug)
    .maybeSingle();

  if (!org) {
    return NextResponse.json({ error: "Workspace not found." }, { status: 404 });
  }

  const { data: canPost } = await supabase.rpc("can_post_chat_channel", {
    target_channel_id: channelId,
  });

  if (!canPost) {
    return NextResponse.json({ error: "You cannot upload files to this channel." }, { status: 403 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (!matchesChatFileMagicBytes(buffer, ext)) {
    return NextResponse.json(
      { error: "File contents do not match the declared file format." },
      { status: 400 }
    );
  }

  const safeName = sanitizeAttachmentFilename(file.name);
  const path = `${org.id}/${channelId}/${crypto.randomUUID()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from("oms-chat-files")
    .upload(path, buffer, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    return NextResponse.json({ error: `Upload failed: ${uploadError.message}` }, { status: 500 });
  }

  const { data: signed } = await supabase.storage
    .from("oms-chat-files")
    .createSignedUrl(path, 3600);

  return NextResponse.json({
    path,
    name: safeName,
    mime: file.type,
    size: file.size,
    signedUrl: signed?.signedUrl ?? null,
  });
}
