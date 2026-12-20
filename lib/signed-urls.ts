import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Signed links for many files of the "recordings" bucket in one storage request.
 * One request per file made /browse and the review queue slow (19.12.2026).
 */
export async function signRecordings(
  supabase: SupabaseClient,
  paths: (string | null | undefined)[],
  seconds: number
): Promise<Map<string, string>> {
  const unique = [...new Set(paths.filter((p): p is string => !!p))];
  const out = new Map<string, string>();
  if (!unique.length) return out;
  const { data } = await supabase.storage.from("recordings").createSignedUrls(unique, seconds);
  for (const s of data ?? []) if (s.path && s.signedUrl) out.set(s.path, s.signedUrl);
  return out;
}
