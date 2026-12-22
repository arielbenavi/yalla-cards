import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { isAdminRequest } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase";

// A report from the button on every screen (components/ReportButton.tsx): an open
// note with tag "דיווח", the screen it came from (context) and a screenshot.
// Read them with: npx tsx scripts/reports.ts
const JPEG = "data:image/jpeg;base64,";
const MAX_IMAGE = 3_000_000; // Vercel refuses a request body over 4.5MB
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  if (!(await isAdminRequest())) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const { id, body, context, screenshot } = (await request.json()) as {
    id?: string;
    body?: string;
    context?: Record<string, unknown>;
    screenshot?: string | null;
  };
  if (!body?.trim()) return NextResponse.json({ error: "body required" }, { status: 400 });

  const supabase = supabaseAdmin();
  // The id comes from the device, so a retry after a lost answer is not saved twice
  const noteId = id && UUID.test(id) ? id : randomUUID();

  let screenshot_path: string | null = null;
  if (screenshot?.startsWith(JPEG) && screenshot.length < MAX_IMAGE) {
    const path = `${noteId}.jpg`;
    const { error } = await supabase.storage
      .from("reports")
      .upload(path, Buffer.from(screenshot.slice(JPEG.length), "base64"), { contentType: "image/jpeg", upsert: true });
    // The words matter more than the picture: without it the report is still saved
    if (error) console.error("report screenshot:", error.message);
    else screenshot_path = path;
  }

  const { error } = await supabase.from("notes").upsert(
    {
      id: noteId,
      body: body.trim(),
      tag: "דיווח",
      context: { ...context, build: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local" },
      screenshot_path,
    },
    { onConflict: "id", ignoreDuplicates: true }
  );
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, id: noteId, screenshot: Boolean(screenshot_path) });
}
