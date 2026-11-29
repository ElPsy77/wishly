"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { safeHttpUrl } from "@/lib/validation";
import { ArrowLeft, ExternalLink, Gift, Heart, Lock, Check } from "lucide-react";

type Wishlist = { id: string; owner_id: string; title: string; description: string };
type GiftItem = { id: string; wishlist_id: string; title: string; description: string; image_url: string; price: number | null; currency: string; shop_url: string; category: string };
type Status = { gift_id: string; is_reserved: boolean; is_reserved_by_me: boolean };
type ReservationStatus = { isReserved: boolean; isReservedByMe: boolean };

export default function PublicWishlistPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const router = useRouter();
  const [list, setList] = useState<Wishlist | null>(null);
  const [items, setItems] = useState<GiftItem[]>([]);
  const [statuses, setStatuses] = useState<Record<string, ReservationStatus>>({});
  const [userId, setUserId] = useState<string | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setMessage("");
    try {
      const supabase = createClient();
      const { data: { session }, error: authError } = await supabase.auth.getSession();
      if (authError) throw authError;
      const user = session?.user ?? null;
      setUserId(user?.id ?? null);
      const { data: wishlist, error: listError } = await supabase.from("wishlists").select("id,owner_id,title,description").eq("id", id).maybeSingle();
      if (listError) throw listError;
      if (!wishlist) { setList(null); setItems([]); return; }
      setList(wishlist as Wishlist);
      const owner = !!user && user.id === wishlist.owner_id;
      setIsOwner(owner);
      const { data: gifts, error: giftsError } = await supabase.from("gifts").select("*").eq("wishlist_id", id).order("created_at", { ascending: false });
      if (giftsError) throw giftsError;
      setItems((gifts ?? []) as GiftItem[]);
      // Crucially, never request reservation statuses for the owner.
      if (!owner) {
        const { data: statusRows, error: statusError } = await supabase.rpc("gift_reservation_status", { p_wishlist_id: id });
        if (statusError) throw statusError;
        const map: Record<string, ReservationStatus> = {};
        ((statusRows ?? []) as Status[]).forEach(row => {
          map[row.gift_id] = { isReserved: row.is_reserved, isReservedByMe: row.is_reserved_by_me };
        });
        setStatuses(map);
      } else setStatuses({});
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Could not load this wishlist.");
    } finally { setLoading(false); }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  async function toggleReservation(item: GiftItem) {
    if (!userId) { router.push("/auth?next=" + encodeURIComponent("/w/" + id)); return; }
    if (isOwner) return;
    setBusy(item.id); setMessage("");
    try {
      const supabase = createClient();
      const reservedByMe = !!statuses[item.id]?.isReservedByMe;
      const { error } = await supabase.rpc(reservedByMe ? "release_gift" : "reserve_gift", { p_gift_id: item.id });
      if (error) throw error;
      await load();
      setMessage(reservedByMe ? "Reservation released." : "Gift reserved — thank you!");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Reservation could not be changed. It may already be reserved.");
    } finally { setBusy(null); }
  }

  return <main className="publicWishlistShell">
    <nav className="publicWishNav"><Link href="/" className="authBack"><ArrowLeft size={16}/> Wishly</Link><Link href={userId ? "/dashboard" : "/auth"} className="publicSignIn">{userId ? "My wishlist" : "Sign in"} <Heart size={15}/></Link></nav>
    {loading ? <div className="publicLoading">Opening this little wishlist…</div> : !list ? <section className="publicEmpty"><Gift size={28}/><h1>Wishlist not found</h1><p>This list may have been removed or the link is incorrect.</p></section> : <>
      <header className="publicWishHero"><span className="wishlistLabel">A LITTLE COLLECTION OF LOVELY THINGS</span><h1>{list.title}</h1><p>{list.description || "A collection of things that make life lovely."}</p>{isOwner && <div className="publicOwnerNotice"><Lock size={14}/> You are viewing your own wishlist. Reservation details are hidden.</div>}</header>
      {message && <div className="publicMessage" role="status">{message}</div>}
      <section className="publicWishSection"><div className="publicWishTitle"><div><span className="wishlistLabel">THE WISHES</span><h2>Little wishes <span>({items.length})</span></h2></div></div>
        {items.length===0 ? <div className="publicEmpty"><Gift size={24}/><p>There are no wishes here yet.</p></div> : <div className="publicGiftGrid">{items.map(item=><article className="publicGiftCard" key={item.id}>
          <div className="publicGiftPhoto">{safeHttpUrl(item.image_url) ? <img src={safeHttpUrl(item.image_url)!} alt={item.title}/> : <div className="giftPlaceholder"><Gift size={28}/></div>}<span className="ownerCategory">{item.category}</span>{!isOwner && statuses[item.id]?.isReserved && <span className="reservedBadge"><Check size={13}/> {statuses[item.id].isReservedByMe ? "Reserved by you" : "Reserved"}</span>}</div>
          <div className="publicGiftBody"><h3>{item.title}</h3>{item.description && <p>{item.description}</p>}{item.price != null && <div className="ownerPrice">{Number(item.price).toLocaleString("ru-RU")} {item.currency==="KZT"?"₸":item.currency}</div>}
          {!isOwner && <div className="publicGiftActions">{safeHttpUrl(item.shop_url) && <a href={safeHttpUrl(item.shop_url)!} target="_blank" rel="noopener noreferrer"><ExternalLink size={14}/> View in shop</a>}<button disabled={busy===item.id || (!!statuses[item.id]?.isReserved && !statuses[item.id]?.isReservedByMe)} className={statuses[item.id]?.isReserved?"isReserved":""} onClick={()=>toggleReservation(item)}>{busy===item.id?"Please wait…":statuses[item.id]?.isReserved?(statuses[item.id]?.isReservedByMe?"Release reservation":"Already reserved"):"Reserve this gift"}</button></div>}
          </div>
        </article>)}</div>}
      </section>
    </>}
    <footer className="publicWishFooter"><div className="logo">wishly<span>✳</span></div><p>A wishlist, not a promise ✦</p></footer>
  </main>;
}
