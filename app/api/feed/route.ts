import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";

// The posts for /feed, newest first. Mostly-literary posts are hidden unless ?all=1. A post with its own
// clip (media_slug) gets a signed address to play it for 4 hours. Read only.
export async function GET(request: NextRequest) {
  const all = request.nextUrl.searchParams.get("all") === "1";
  const supabase = supabaseAdmin();
  let q = supabase
    .from("feed_posts")
    .select("id, platform, post_id, author, author_name, url, posted_at, ar, translit, he, words, hidden, media_slug, cues, embed_url")
    .order("posted_at", { ascending: false })
    .limit(150);
  if (!all) q = q.eq("hidden", false);
  const { data, error } = await q;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const posts = data ?? [];
  const slugs = posts.map((p) => p.media_slug).filter(Boolean) as string[];
  const media: Record<string, string> = {};
  if (slugs.length) {
    const { data: items } = await supabase.from("media_items").select("slug, storage_path").in("slug", slugs);
    await Promise.all((items ?? []).map(async (i) => {
      if (!i.storage_path) return;
      if (i.storage_path.startsWith("http")) return void (media[i.slug] = i.storage_path);
      const { data: s } = await supabase.storage.from("recordings").createSignedUrl(i.storage_path, 60 * 60 * 4);
      if (s) media[i.slug] = s.signedUrl;
    }));
  }
  return NextResponse.json({ posts: posts.map((p) => ({ ...p, media_url: p.media_slug ? media[p.media_slug] ?? null : null })) });
}
