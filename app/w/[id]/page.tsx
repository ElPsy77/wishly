"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { safeHttpUrl, shopLinkLabel } from "@/lib/validation";
import { ArrowLeft, ExternalLink, Gift, Heart, Lock, Check, Pencil } from "lucide-react";

type Wishlist = { id: string; owner_id: string; title: string; description: string; cover_image_url: string; avatar_url: string };
type GiftItem = { id: string; wishlist_id: string; title: string; description: string; image_url: string; price: number | null; currency: string; shop_url: string; shop_urls?: string[]; category: string };
type Status = { gift_id: string; is_reserved: boolean; is_reserved_by_me: boolean };
type ReservationStatus = { isReserved: boolean; isReservedByMe: boolean };
const categoryLabels: Record<string, string> = {
  Other: "Другое", Beauty: "Красота", Jewelry: "Украшения", Fashion: "Одежда и аксессуары",
  Home: "Для дома", Tech: "Техника", Books: "Книги", Travel: "Путешествия", Flowers: "Цветы", Experiences: "Впечатления",
};

function getShopUrls(item: Pick<GiftItem, "shop_url" | "shop_urls">) {
  const urls = Array.isArray(item.shop_urls) ? item.shop_urls.filter(Boolean) : [];
  return urls.length ? urls : item.shop_url ? [item.shop_url] : [];
}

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
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setMessage(""); setLoadError(false);
    try {
      const supabase = createClient();
      const { data: { session }, error: authError } = await supabase.auth.getSession();
      if (authError) throw authError;
      const user = session?.user ?? null;
      setUserId(user?.id ?? null);
      const { data: wishlist, error: listError } = await supabase.from("wishlists").select("id,owner_id,title,description,cover_image_url,avatar_url").eq("id", id).maybeSingle();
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
    } catch {
      setLoadError(true);
      setMessage("Не удалось загрузить список. Проверьте подключение и попробуйте ещё раз.");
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
      setMessage(reservedByMe ? "Бронирование отменено." : "Подарок забронирован — спасибо!");
    } catch {
      setMessage("Не удалось изменить бронирование. Возможно, этот подарок уже выбрали.");
    } finally { setBusy(null); }
  }

  return <main className="publicWishlistShell">
    <nav className="publicWishNav"><Link href="/" className="logo">wishly<span>✳︎</span></Link><div className="appNavLinks"><Link href="/" className="appNavActive"><Gift size={15}/> Желания</Link><Link href="/auth"><Heart size={15}/> Создать список</Link></div><Link href={userId ? "/dashboard" : "/auth"} className="publicSignIn">{userId ? "Мой список" : "Войти"} <Heart size={15}/></Link></nav>
    {loading ? <div className="publicLoading"><span className="loadingMark"><Gift size={20}/></span>Открываем ваш список…</div> : !list ? <section className="publicEmpty"><span className="emptyGiftIcon"><Gift size={26}/></span><h1>{loadError ? "Не удалось открыть список" : "Список не найден"}</h1><p>{loadError ? message : "Возможно, ссылка устарела или в ней допущена ошибка."}</p>{!loadError && <Link className="primary" href="/">На главную <ArrowLeft size={16}/></Link>}</section> : <>
      <section className="wishlistWorkspace publicWorkspace">
        <aside className="wishlistSidebar"><div className="wishlistSidebarCard">
          <div className={`wishlistSidebarVisual ${safeHttpUrl(list.cover_image_url) ? "hasCover" : ""}`}>{safeHttpUrl(list.cover_image_url) && <img className="wishlistCoverImage" src={safeHttpUrl(list.cover_image_url)!} alt="Обложка списка"/>}<span>wishly<span>✳︎</span></span>{safeHttpUrl(list.avatar_url) ? <img className="wishlistAvatarBadge" src={safeHttpUrl(list.avatar_url)!} alt="Аватар владельца"/> : <span className="wishlistBrandMark" aria-hidden="true">✳︎</span>}</div>
          <span className="wishlistLabel">СПИСОК ЖЕЛАНИЙ</span><h1>{list.title}</h1>
          <p>{list.description || "То, что хочется сохранить и разделить с близкими."}</p>
          <div className="wishlistSidebarStats"><div><strong>{items.length}</strong><span>желаний</span></div><div><strong><Lock size={14}/></strong><span>бронь тайная</span></div></div>
          {isOwner ? <div className="publicOwnerNotice"><Lock size={14}/> Бронирования друзей скрыты от владельца списка.</div> : <div className="publicOwnerNotice"><Heart size={14}/> Выберите подарок и посмотрите варианты магазинов.</div>}
          {isOwner && <Link href="/dashboard" className="sidebarAction"><Pencil size={15}/> Управлять списком</Link>}
        </div><div className="wishlistSidebarMeta"><span className="wishlistLabel">КАК ЭТО РАБОТАЕТ</span><strong>Дарить стало проще</strong><span>Выберите удобный магазин. Бронь помогает друзьям не повториться, а вам сохранить сюрприз.</span></div></aside>
        <div className="wishlistFeed">
          <header className="feedHeader"><div><span className="wishlistLabel">ЧТО БЫЛО БЫ ПРИЯТНО</span><h2>Желания <span>{items.length}</span></h2><p>Идеи подарков и ссылки на магазины — всё в одном месте.</p></div></header>
          {message && <div className="publicMessage" role="status">{message}</div>}
          <section className="publicWishSection">
        {items.length===0 ? <div className="publicEmpty publicNoItems"><span className="emptyGiftIcon"><Gift size={23}/></span><p>Пока в списке нет желаний.</p></div> : <div className="publicGiftGrid">{items.map(item=><article className="publicGiftCard" key={item.id}>
          <div className="publicGiftPhoto">{safeHttpUrl(item.image_url) ? <img src={safeHttpUrl(item.image_url)!} alt={item.title}/> : <div className="giftPlaceholder"><Gift size={28}/></div>}<span className="ownerCategory">{categoryLabels[item.category] || item.category}</span>{!isOwner && statuses[item.id]?.isReserved && <span className="reservedBadge"><Check size={13}/> {statuses[item.id].isReservedByMe ? "Выбрали" : "Забронировано"}</span>}</div>
          <div className="publicGiftBody"><h3>{item.title}</h3>{item.description && <p>{item.description}</p>}{item.price != null && <div className="ownerPrice">{Number(item.price).toLocaleString("ru-RU")} {item.currency==="KZT"?"₸":item.currency}</div>}
          {!isOwner && <div className="publicGiftActions">{getShopUrls(item).map((url,index)=>{const safeUrl=safeHttpUrl(url);return safeUrl?<a key={`${item.id}-shop-${index}`} href={safeUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={14}/> {shopLinkLabel(safeUrl,index)}</a>:null})}<button disabled={busy===item.id || (!!statuses[item.id]?.isReserved && !statuses[item.id]?.isReservedByMe)} className={statuses[item.id]?.isReserved?"isReserved":""} onClick={()=>toggleReservation(item)}>{busy===item.id?"Подождите…":statuses[item.id]?.isReserved?(statuses[item.id]?.isReservedByMe?"Отменить бронь":"Уже выбрали"):"Забронировать"}</button></div>}
          </div>
        </article>)}</div>}
          </section>
        </div>
      </section>
    </>}
    <footer className="publicWishFooter"><Link href="/" className="logo">wishly<span>✳︎</span></Link><p>Список желаний — не обещание ✦</p></footer>
  </main>;
}
