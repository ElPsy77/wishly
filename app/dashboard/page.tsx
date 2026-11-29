"use client";

import { ChangeEvent, FormEvent, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { safeHttpUrl } from "@/lib/validation";
import { Copy, LogOut, Plus, Pencil, Trash2, X, ExternalLink, Eye, Gift, Lock, Heart } from "lucide-react";

type Wishlist = { id: string; title: string; description: string };
type GiftItem = { id: string; wishlist_id: string; title: string; description: string; image_url: string; price: number | null; currency: string; shop_url: string; category: string };
type GiftForm = { title: string; description: string; image_url: string; price: string; shop_url: string; category: string };
const blank: GiftForm = { title: "", description: "", image_url: "", price: "", shop_url: "", category: "Other" };
const categories = [
  { value: "Other", label: "Другое" },
  { value: "Beauty", label: "Красота" },
  { value: "Jewelry", label: "Украшения" },
  { value: "Fashion", label: "Одежда и аксессуары" },
  { value: "Home", label: "Для дома" },
  { value: "Tech", label: "Техника" },
  { value: "Books", label: "Книги" },
  { value: "Travel", label: "Путешествия" },
  { value: "Flowers", label: "Цветы" },
  { value: "Experiences", label: "Впечатления" },
];
const categoryLabels = Object.fromEntries(categories.map(({ value, label }) => [value, label]));
const IMAGE_BUCKET = "gift-images";
const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const IMAGE_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};

function getStoredImagePath(imageUrl: string) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl || !imageUrl) return null;

  try {
    const image = new URL(imageUrl);
    if (image.origin !== new URL(supabaseUrl).origin) return null;
    const prefix = `/storage/v1/object/public/${IMAGE_BUCKET}/`;
    if (!image.pathname.startsWith(prefix)) return null;
    return image.pathname.slice(prefix.length).split("/").map(decodeURIComponent).join("/");
  } catch {
    return null;
  }
}

export default function DashboardPage() {
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [wishlist, setWishlist] = useState<Wishlist | null>(null);
  const [items, setItems] = useState<GiftItem[]>([]);
  const [error, setError] = useState("");
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<GiftItem | null>(null);
  const [form, setForm] = useState<GiftForm>(blank);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);
  const [wishlistEditModal, setWishlistEditModal] = useState(false);
  const [wishlistDraft, setWishlistDraft] = useState({ title: "", description: "" });
  const [wishlistSaving, setWishlistSaving] = useState(false);
  const router = useRouter();

  const loadItems = useCallback(async (wishlistId: string) => {
    const supabase = createClient();
    const { data, error: loadError } = await supabase.from("gifts").select("*").eq("wishlist_id", wishlistId).order("created_at", { ascending: false });
    if (loadError) throw loadError;
    setItems((data ?? []) as GiftItem[]);
  }, []);

  useEffect(() => {
    async function load() {
      try {
        const supabase = createClient();
        const { data: { user }, error: userError } = await supabase.auth.getUser();
        if (userError) throw userError;
        if (!user) { router.replace("/auth"); return; }
        setEmail(user.email ?? "");
        const { data: existing, error: readError } = await supabase.from("wishlists").select("id,title,description").eq("owner_id", user.id).maybeSingle();
        if (readError) throw readError;
        let list = existing as Wishlist | null;
        if (!list) {
          const { data: created, error: createError } = await supabase.from("wishlists").insert({ owner_id: user.id, title: "Мой список желаний", description: "" }).select("id,title,description").single();
          if (createError) throw createError;
          list = created as Wishlist;
        }
        setWishlist(list);
        await loadItems(list.id);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Unable to load your wishlist.");
      } finally { setLoading(false); }
    }
    load();
  }, [router, loadItems]);

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
  }
  async function copyLink() {
    if (!wishlist) return;
    const url = window.location.origin + "/w/" + wishlist.id;
    try { await navigator.clipboard.writeText(url); setError("Ссылка скопирована — отправьте её близким."); }
    catch { setError("Скопируйте ссылку вручную: " + url); }
  }
  function clearSelectedImage() {
    setImageFile(null);
    if (imageInputRef.current) imageInputRef.current.value = "";
  }
  function openNew() { setEditing(null); setForm(blank); setError(""); clearSelectedImage(); setModal(true); }
  function openEdit(item: GiftItem) {
    setEditing(item);
    setError("");
    clearSelectedImage();
    setForm({ title: item.title, description: item.description || "", image_url: item.image_url || "", price: item.price == null ? "" : String(item.price), shop_url: item.shop_url || "", category: item.category || "Other" });
    setModal(true);
  }
  function selectImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    if (!IMAGE_EXTENSIONS[file.type]) {
      setImageFile(null);
      setError("Выберите изображение в формате JPEG, PNG, WebP, GIF или AVIF.");
      event.currentTarget.value = "";
      return;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      setImageFile(null);
      setError("Размер изображения не должен превышать 10 МБ.");
      event.currentTarget.value = "";
      return;
    }
    setError("");
    setImageFile(file);
  }
  function openWishlistEditor() {
    if (!wishlist) return;
    setWishlistDraft({ title: wishlist.title, description: wishlist.description || "" });
    setWishlistEditModal(true);
  }
  async function saveWishlist(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!wishlist) return;
    const title = wishlistDraft.title.trim();
    if (!title) { setError("Укажите название списка."); return; }
    setWishlistSaving(true); setError("");
    try {
      const supabase = createClient();
      const { data, error: updateError } = await supabase.from("wishlists").update({ title, description: wishlistDraft.description.trim() }).eq("id", wishlist.id).select("id,title,description").single();
      if (updateError) throw updateError;
      setWishlist(data as Wishlist);
      setWishlistEditModal(false);
    } catch (e) { setError(e instanceof Error ? e.message : "Не удалось сохранить список."); }
    finally { setWishlistSaving(false); }
  }
  async function saveGift(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!wishlist) return;
    let imageUrl = "";
    if (!imageFile && form.image_url.trim()) {
      const validatedImageUrl = safeHttpUrl(form.image_url);
      if (validatedImageUrl === null) { setError("Ссылка на изображение должна начинаться с http:// или https://."); return; }
      imageUrl = validatedImageUrl;
    }
    const shopUrl = form.shop_url.trim() ? safeHttpUrl(form.shop_url) : "";
    if (shopUrl === null) { setError("Ссылка на магазин должна начинаться с http:// или https://."); return; }
    setSaving(true); setError("");
    const supabase = createClient();
    let uploadedPath: string | null = null;
    let giftSaved = false;
    try {
      let savedImageUrl = imageUrl;
      if (imageFile) {
        const { data: { user }, error: userError } = await supabase.auth.getUser();
        if (userError) throw userError;
        if (!user) throw new Error("Войдите в аккаунт снова, чтобы загрузить изображение.");

        const extension = IMAGE_EXTENSIONS[imageFile.type];
        uploadedPath = `${user.id}/${crypto.randomUUID()}.${extension}`;
        const { error: uploadError } = await supabase.storage.from(IMAGE_BUCKET).upload(uploadedPath, imageFile, {
          cacheControl: "3600",
          contentType: imageFile.type,
          upsert: false,
        });
        if (uploadError) throw uploadError;
        savedImageUrl = supabase.storage.from(IMAGE_BUCKET).getPublicUrl(uploadedPath).data.publicUrl;
      }

      const payload = { wishlist_id: wishlist.id, title: form.title.trim(), description: form.description.trim(), image_url: savedImageUrl, price: form.price ? Number(form.price) : null, currency: "KZT", shop_url: shopUrl, category: form.category };
      const previousImagePath = editing ? getStoredImagePath(editing.image_url) : null;
      if (editing) {
        const { error: updateError } = await supabase.from("gifts").update(payload).eq("id", editing.id);
        if (updateError) throw updateError;
      } else {
        const { error: insertError } = await supabase.from("gifts").insert(payload);
        if (insertError) throw insertError;
      }
      giftSaved = true;
      const nextImagePath = uploadedPath ?? getStoredImagePath(savedImageUrl);
      if (previousImagePath && previousImagePath !== nextImagePath) {
        const { error: removeError } = await supabase.storage.from(IMAGE_BUCKET).remove([previousImagePath]);
        if (removeError) setError("Желание сохранено, но старое изображение не удалось удалить.");
      }
      await loadItems(wishlist.id);
      setModal(false); setForm(blank); setEditing(null); setImageFile(null);
      if (imageInputRef.current) imageInputRef.current.value = "";
    } catch (e) {
      if (uploadedPath && !giftSaved) await supabase.storage.from(IMAGE_BUCKET).remove([uploadedPath]);
      setError(e instanceof Error ? e.message : "Не удалось сохранить желание.");
    }
    finally { setSaving(false); }
  }
  async function deleteGift(item: GiftItem) {
    if (!confirm("Удалить это желание?")) return;
    try {
      const supabase = createClient();
      const { error: deleteError } = await supabase.from("gifts").delete().eq("id", item.id);
      if (deleteError) throw deleteError;
      setItems(current => current.filter(g => g.id !== item.id));
      const imagePath = getStoredImagePath(item.image_url);
      if (imagePath) {
        const { error: removeError } = await supabase.storage.from(IMAGE_BUCKET).remove([imagePath]);
        if (removeError) setError("Желание удалено, но его изображение не удалось удалить.");
      }
    } catch (e) { setError(e instanceof Error ? e.message : "Не удалось удалить желание."); }
  }

  return (
    <main className="dashboardShell">
      <nav className="dashboardNav"><Link href="/" className="logo">wishly<span>✳</span></Link><button className="dashboardSignout" onClick={signOut}><LogOut size={15}/> Выйти</button></nav>
      <section className="dashboardMain dashboardWide">
        <div className="dashboardIntro"><div><p className="authEyebrow">ВАШ ЛИЧНЫЙ СПИСОК</p><h1>То, что хочется.<br/><em>Без лишних слов.</em></h1></div><p className="dashboardWelcome">Вы вошли как<br/><strong>{email}</strong></p></div>
        {loading ? <div className="dashboardLoading">Загружаем ваш список…</div> : <div className="wishlistPanel">
          <div className="wishlistPanelTop"><div><div className="wishlistLabel">ВАША ПОДБОРКА</div><h2>{wishlist?.title || "Мой список желаний"}</h2><p>{wishlist?.description || "Здесь собраны вещи, которые делают вас счастливее."}</p></div><span className="wishlistPanelMark"><Heart size={22} /></span></div>
          <div className="dashboardActions"><button onClick={copyLink}><Copy size={15}/> Скопировать ссылку</button><Link href={"/w/" + wishlist?.id} target="_blank" className="dashboardLink"><Eye size={15}/> Открыть как гость</Link><button onClick={openWishlistEditor}><Pencil size={15}/> Настроить список</button><button className="dashboardAdd" onClick={openNew}><Plus size={15}/> Добавить желание</button></div>
          <small><Lock size={13}/> Бронирование видно друзьям, а не владельцу списка.</small></div>
        }
        {error && <div className="authMessage dashboardError">{error}</div>}
        {!loading && <div className="ownerGiftHeader"><div><span className="wishlistLabel">ВАШИ НАХОДКИ</span><h2>Желания <span>({items.length})</span></h2></div><button className="ownerAddButton" onClick={openNew}><Plus size={16}/> Добавить</button></div>}
        {!loading && items.length === 0 && <div className="emptyGifts"><span className="emptyGiftIcon"><Gift size={24}/></span><p>Пока здесь пусто</p><span>Добавьте первое желание — и поделитесь списком.</span><button className="emptyAddButton" onClick={openNew}><Plus size={15}/> Добавить желание</button></div>}
        <div className="ownerGiftGrid">{items.map(item=><article className="ownerGiftCard" key={item.id}>
          <div className="ownerGiftPhoto">{safeHttpUrl(item.image_url) ? <img src={safeHttpUrl(item.image_url)!} alt={item.title}/> : <div className="giftPlaceholder"><Gift size={28}/></div>}<span className="ownerCategory">{categoryLabels[item.category] || item.category}</span></div>
          <div className="ownerGiftBody"><h3>{item.title}</h3>{item.description && <p>{item.description}</p>}{item.price != null && <div className="ownerPrice">{Number(item.price).toLocaleString("ru-RU")} ₸</div>}
          <div className="ownerGiftButtons"><button onClick={()=>openEdit(item)} aria-label="Редактировать желание"><Pencil size={14}/> Изменить</button><button onClick={()=>deleteGift(item)} aria-label="Удалить желание"><Trash2 size={14}/> Удалить</button>{safeHttpUrl(item.shop_url) && <a href={safeHttpUrl(item.shop_url)!} target="_blank" rel="noreferrer"><ExternalLink size={14}/> Магазин</a>}</div></div>
        </article>)}</div>
        <div className="dashboardNote"><Lock size={15}/> Друзья могут тайно бронировать подарки. Вы не увидите, что уже выбрали.</div>
      </section>
      {wishlistEditModal && <div className="giftModalBackdrop" onClick={()=>setWishlistEditModal(false)}><section className="giftModal" onClick={e=>e.stopPropagation()}><button className="giftModalClose" onClick={()=>setWishlistEditModal(false)} aria-label="Закрыть"><X size={18}/></button><span className="wishlistLabel">НАСТРОЙКИ СПИСКА</span><h2>Добавьте своё</h2><form className="giftForm" onSubmit={saveWishlist}><label>Название списка *<input required maxLength={100} value={wishlistDraft.title} onChange={e=>setWishlistDraft({...wishlistDraft,title:e.target.value})} placeholder="Например, «Мои желания»"/></label><label>Короткое описание<textarea rows={4} maxLength={1000} value={wishlistDraft.description} onChange={e=>setWishlistDraft({...wishlistDraft,description:e.target.value})} placeholder="Расскажите близким, что вам нравится"/></label><button className="authSubmit" disabled={wishlistSaving}>{wishlistSaving?"Сохраняем…":"Сохранить список"}<Pencil size={15}/></button></form></section></div>}
      {modal && <div className="giftModalBackdrop" onClick={()=>setModal(false)}><section className="giftModal" onClick={e=>e.stopPropagation()}><button className="giftModalClose" onClick={()=>setModal(false)} aria-label="Закрыть"><X size={18}/></button><span className="wishlistLabel">{editing ? "РЕДАКТИРОВАТЬ ЖЕЛАНИЕ" : "НОВОЕ ЖЕЛАНИЕ"}</span><h2>{editing ? "Обновить желание" : "Что вам хочется?"}</h2>
        <form className="giftForm" onSubmit={saveGift}>
          {error && <div className="authMessage" role="status">{error}</div>}
          <label>Название *<input required maxLength={100} value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="Что бы вас порадовало?"/></label>
          <label>Подробности<textarea rows={3} maxLength={1000} value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder="Цвет, размер или небольшая подсказка"/></label>
          <label className="giftFileLabel">Добавить фото<input ref={imageInputRef} type="file" accept={Object.keys(IMAGE_EXTENSIONS).join(",")} onChange={selectImage} aria-describedby="giftImageHelp"/></label>
          {imageFile && <div className="giftImageSelection"><span>{imageFile.name}</span><button type="button" onClick={clearSelectedImage}>Убрать фото</button></div>}
          <p className="giftImageHelp" id="giftImageHelp">JPEG, PNG, WebP, GIF или AVIF · до 10 МБ. Фото заменит ссылку ниже.</p>
          <label>Или ссылка на фото<input type="url" value={form.image_url} onChange={e=>setForm({...form,image_url:e.target.value})} placeholder="https://…"/></label>
          <label>Цена, ₸<input type="number" min="0" step="1" value={form.price} onChange={e=>setForm({...form,price:e.target.value})} placeholder="Можно не указывать"/></label>
          <label>Ссылка на магазин<input type="url" value={form.shop_url} onChange={e=>setForm({...form,shop_url:e.target.value})} placeholder="https://…"/></label>
          <label>Категория<select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{categories.map(({ value, label })=><option key={value} value={value}>{label}</option>)}</select></label>
          <button className="authSubmit" disabled={saving}>{saving ? "Сохраняем…" : editing ? "Сохранить изменения" : "Добавить желание"}<Plus size={15}/></button>
        </form>
      </section></div>}
    </main>
  );
}
