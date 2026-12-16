import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Cards pushed into today's daily queue (table daily_push) that are still
 * waiting: pushed since local midnight and not reviewed after the push.
 * Oldest push first. Reads only.
 */
export async function pendingPushes(sb: SupabaseClient): Promise<{ ids: string[]; error?: string }> {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const { data: pushes, error } = await sb
    .from("daily_push")
    .select("card_srs_id, pushed_at")
    .gte("pushed_at", startOfDay.toISOString())
    .order("pushed_at", { ascending: true })
    .order("card_srs_id", { ascending: true });
  if (error) return { ids: [], error: error.message };
  if (!pushes?.length) return { ids: [] };

  const lastReview = new Map<string, string>();
  const ids = pushes.map((p) => p.card_srs_id as string);
  for (let i = 0; i < ids.length; i += 300) {
    const { data: logs, error: e2 } = await sb
      .from("review_log")
      .select("card_srs_id, reviewed_at")
      .in("card_srs_id", ids.slice(i, i + 300))
      .gte("reviewed_at", startOfDay.toISOString());
    if (e2) return { ids: [], error: e2.message };
    for (const l of logs ?? []) {
      const prev = lastReview.get(l.card_srs_id);
      if (!prev || l.reviewed_at > prev) lastReview.set(l.card_srs_id, l.reviewed_at);
    }
  }
  return {
    ids: pushes
      .filter((p) => {
        const r = lastReview.get(p.card_srs_id);
        return !r || new Date(r).getTime() < new Date(p.pushed_at).getTime();
      })
      .map((p) => p.card_srs_id as string),
  };
}
