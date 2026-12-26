import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { withFiles } from "./storage";

// Service-role client for server-only code (API routes, server components).
// Never import this from a "use client" file: the key can read and write everything.
//
// Since 26.12.2026 the database is Neon. Its Data API speaks the same protocol as Supabase
// (PostgREST), so supabase-js stays: SUPABASE_URL is the Data API address and
// SUPABASE_SERVICE_ROLE_KEY a token we signed (docs/neon.md). Files go to Neon storage.
export function supabaseAdmin(): SupabaseClient {
  // The cast keeps every helper that takes a SupabaseClient; only the file calls in lib/storage.ts exist
  return withFiles(
    createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
  ) as unknown as SupabaseClient;
}
