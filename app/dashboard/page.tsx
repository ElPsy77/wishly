"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ArrowLeft, Copy, LogOut, Plus } from "lucide-react";

type Wishlist = { id: string; title: string; description: string };

export default function DashboardPage() {
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [wishlist, setWishlist] = useState<Wishlist | null>(null);
  const [error, setError] = useState("");
  const router = useRouter();

  useEffect(() => {
    async function load() {
      try {
        const supabase = createClient();
        const { data: { user }, error: userError } = await supabase.auth.getUser();
        if (userError) throw userError;
        if (!user) { router.replace("/auth"); return; }
        setEmail(user.email ?? "");
        const { data: existing, error: readError } = await supabase
          .from("wishlists").select("id,title,description").eq("owner_id", user.id).maybeSingle();
        if (readError) throw readError;
        if (existing) setWishlist(existing);
        else {
          const { data: created, error: createError } = await supabase
            .from("wishlists").insert({ owner_id: user.id, title: "My wishlist", description: "" })
            .select("id,title,description").single();
          if (createError) throw createError;
          setWishlist(created);
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "Unable to load your wishlist.");
      } finally { setLoading(false); }
    }
    load();
  }, [router]);

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
  }

  async function copyLink() {
    if (!wishlist) return;
    const url = window.location.origin + "/w/" + wishlist.id;
    try { await navigator.clipboard.writeText(url); setError("Wishlist link copied."); }
    catch { setError("Copy this link: " + url); }
  }

  return (
    <main className="dashboardShell">
      <nav className="dashboardNav"><Link href="/" className="authBack"><ArrowLeft size={16}/> Wishly</Link><button className="dashboardSignout" onClick={signOut}><LogOut size={15}/> Sign out</button></nav>
      <section className="dashboardMain">
        <p className="authEyebrow">YOUR PERSONAL SPACE</p>
        <h1>Little things,<br/><em>big happiness.</em></h1>
        <p className="dashboardWelcome">Signed in as {email}</p>
        {loading ? <div className="dashboardLoading">Loading your wishlist…</div> : error ? <div className="authMessage">{error}</div> : wishlist && <div className="wishlistPanel">
          <div className="wishlistLabel">YOUR WISHLIST</div><h2>{wishlist.title}</h2><p>{wishlist.description || "Your list is ready for all the things you love."}</p>
          <div className="dashboardActions"><button onClick={copyLink}><Copy size={15}/> Copy share link</button><button className="dashboardAdd" disabled><Plus size={15}/> Add a wish <span>Coming next</span></button></div>
          <small>Reservation status will never be visible to you as the wishlist owner.</small>
        </div>}
        <div className="dashboardNote">Your wishlist is yours to curate. Friends can reserve gifts privately, so surprises stay surprises.</div>
      </section>
    </main>
  );
}
