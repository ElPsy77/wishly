import { createClient as createSupabaseClient } from "@supabase/supabase-js";

export type PublicWishlist = {
  title: string;
  description: string;
  cover_image_url: string;
  avatar_url: string;
};

export async function getPublicWishlist(id: string): Promise<PublicWishlist | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;

  const supabase = createSupabaseClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
  const { data, error } = await supabase
    .from("wishlists")
    .select("title,description,cover_image_url,avatar_url")
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return null;
  return data as PublicWishlist;
}
