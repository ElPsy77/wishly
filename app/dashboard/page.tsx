"use client";

import { DragEvent, FormEvent, KeyboardEvent, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { safeHttpUrl, shopLinkLabel } from "@/lib/validation";
import { Copy, LogOut, Plus, Pencil, Trash2, X, ExternalLink, Eye, Gift, Lock, Heart, ImagePlus, UserRound } from "lucide-react";

type Wishlist = { id: string; title: string; description: string; cover_image_url: string; avatar_url: string };
type GiftItem = { id: string; wishlist_id: string; title: string; description: string; image_url: string; price: number | null; currency: string; shop_url: string; shop_urls?: string[]; category: string };
type GiftForm = { title: string; description: string; image_url: string; price: string; shop_urls: string[]; category: string };
type WishlistDraft = { title: string; description: string; cover_image_url: string; avatar_url: string };
type ImageSlot = "gift" | "cover" | "avatar";
const blank: GiftForm = { title: "", description: "", image_url: "", price: "", shop_urls: [""], category: "Other" };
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

function getShopUrls(item: Pick<GiftItem, "shop_url" | "shop_urls">) {
  const urls = Array.isArray(item.shop_urls) ? item.shop_urls.filter(Boolean) : [];
  return urls.length ? urls : item.shop_url ? [item.shop_url] : [];
}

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

function validateImageFile(file: File, slot: ImageSlot) {
  const previewSafeTypes = ["image/jpeg", "image/png", "image/webp"];
  if (!IMAGE_EXTENSIONS[file.type] || (slot !== "gift" && !previewSafeTypes.includes(file.type))) {
    return slot === "gift"
      ? "Выберите изображение в формате JPEG, PNG, WebP, GIF или AVIF."
      : "Для обложки и аватара подходят JPEG, PNG или WebP. Эти форматы также показываются в превью ссылки.";
  }
  if (file.size > MAX_IMAGE_SIZE) return "Размер изображения не должен превышать 10 МБ.";
  return "";
}

async function uploadWishlistImage(supabase: ReturnType<typeof createClient>, userId: string, file: File) {
  const extension = IMAGE_EXTENSIONS[file.type];
  const path = `${userId}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage.from(IMAGE_BUCKET).upload(path, file, {
    cacheControl: "3600",
    contentType: file.type,
    upsert: false,
  });
  if (error) throw error;
  return { path, url: supabase.storage.from(IMAGE_BUCKET).getPublicUrl(path).data.publicUrl };
}

function useObjectUrl(file: File | null) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!file) { setUrl(""); return; }
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);
  return url;
}

function ImageDropZone({
  label,
  preview,
  fileName,
  className = "",
  onFile,
  onClear,
}: {
  label: string;
  preview: string;
  fileName?: string;
  className?: string;
  onFile: (file: File) => void;
  onClear: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const accept = Object.keys(IMAGE_EXTENSIONS).join(",");

  function takeFile(file?: File) {
    if (file) onFile(file);
  }
  function onDrop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    setDragActive(false);
    takeFile(event.dataTransfer.files?.[0]);
  }
  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      inputRef.current?.click();
    }
  }

  return <div className="imageUploadField">
    <button
      type="button"
      className={`imageDropZone ${className} ${preview ? "hasPreview" : ""} ${dragActive ? "isDragging" : ""}`}
      onClick={() => inputRef.current?.click()}
      onKeyDown={onKeyDown}
      onDragOver={event => { event.preventDefault(); setDragActive(true); }}
      onDragLeave={() => setDragActive(false)}
      onDrop={onDrop}
      aria-label={`${label}: выберите или перетащите изображение`}
    >
      {preview ? <img src={preview} alt={`Предпросмотр: ${label}`}/> : <span className="imageDropPrompt"><ImagePlus size={22}/><strong>{label}</strong><small>Перетащите сюда изображение или нажмите, чтобы выбрать</small></span>}
    </button>
    <input ref={inputRef} className="imageDropInput" type="file" accept={accept} onChange={event => { takeFile(event.currentTarget.files?.[0]); event.currentTarget.value = ""; }} aria-label={label}/>
    {(fileName || preview) && <div className="imageFileSelection"><span>{fileName || "Текущее фото"}</span><button type="button" onClick={onClear}>Убрать фото</button></div>}
  </div>;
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
  const [saving, setSaving] = useState(false);
  const [wishlistEditModal, setWishlistEditModal] = useState(false);
  const [wishlistDraft, setWishlistDraft] = useState<WishlistDraft>({ title: "", description: "", cover_image_url: "", avatar_url: "" });
  const [wishlistSaving, setWishlistSaving] = useState(false);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const giftPreviewUrl = useObjectUrl(imageFile);
  const coverPreviewUrl = useObjectUrl(coverFile);
  const avatarPreviewUrl = useObjectUrl(avatarFile);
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
        const { data: existing, error: readError } = await supabase.from("wishlists").select("id,title,description,cover_image_url,avatar_url").eq("owner_id", user.id).maybeSingle();
        if (readError) throw readError;
        let list = existing as Wishlist | null;
        if (!list) {
          const { data: created, error: createError } = await supabase.from("wishlists").insert({ owner_id: user.id, title: "Мой список желаний", description: "" }).select("id,title,description,cover_image_url,avatar_url").single();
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
    setForm(current => ({ ...current, image_url: "" }));
  }
  function receiveImage(file: File, slot: ImageSlot) {
    const fileError = validateImageFile(file, slot);
    if (fileError) { setError(fileError); return; }
    setError("");
    if (slot === "gift") setImageFile(file);
    else if (slot === "cover") setCoverFile(file);
    else setAvatarFile(file);
  }
  function openNew() { setEditing(null); setForm(blank); setError(""); clearSelectedImage(); setModal(true); }
  function openEdit(item: GiftItem) {
    const shopUrls = getShopUrls(item);
    setEditing(item);
    setError("");
    clearSelectedImage();
    setForm({ title: item.title, description: item.description || "", image_url: item.image_url || "", price: item.price == null ? "" : String(item.price), shop_urls: shopUrls.length ? shopUrls : [""], category: item.category || "Other" });
    setModal(true);
  }
  function updateShopUrl(index: number, value: string) {
    setForm(current => ({ ...current, shop_urls: current.shop_urls.map((url, itemIndex) => itemIndex === index ? value : url) }));
  }
  function addShopUrl() {
    setForm(current => ({ ...current, shop_urls: [...current.shop_urls, ""] }));
  }
  function removeShopUrl(index: number) {
    setForm(current => ({ ...current, shop_urls: current.shop_urls.filter((_, itemIndex) => itemIndex !== index) }));
  }
  function openWishlistEditor() {
    if (!wishlist) return;
    setWishlistDraft({ title: wishlist.title, description: wishlist.description || "", cover_image_url: wishlist.cover_image_url || "", avatar_url: wishlist.avatar_url || "" });
    setCoverFile(null);
    setAvatarFile(null);
    setWishlistEditModal(true);
  }
  async function saveWishlist(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!wishlist) return;
    const title = wishlistDraft.title.trim();
    if (!title) { setError("Укажите название списка."); return; }
    setWishlistSaving(true); setError("");
    const supabase = createClient();
    const uploadedPaths: string[] = [];
    let wishlistSaved = false;
    try {
      let coverUrl = wishlistDraft.cover_image_url;
      let avatarUrl = wishlistDraft.avatar_url;
      if (coverFile || avatarFile) {
        const { data: { user }, error: userError } = await supabase.auth.getUser();
        if (userError) throw userError;
        if (!user) throw new Error("Войдите в аккаунт снова, чтобы загрузить изображение.");
        if (coverFile) {
          const coverUpload = await uploadWishlistImage(supabase, user.id, coverFile);
          uploadedPaths.push(coverUpload.path);
          coverUrl = coverUpload.url;
        }
        if (avatarFile) {
          const avatarUpload = await uploadWishlistImage(supabase, user.id, avatarFile);
          uploadedPaths.push(avatarUpload.path);
          avatarUrl = avatarUpload.url;
        }
      }
      const oldImagePaths = [getStoredImagePath(wishlist.cover_image_url), getStoredImagePath(wishlist.avatar_url)].filter((path): path is string => !!path);
      const { data, error: updateError } = await supabase.from("wishlists").update({ title, description: wishlistDraft.description.trim(), cover_image_url: coverUrl, avatar_url: avatarUrl }).eq("id", wishlist.id).select("id,title,description,cover_image_url,avatar_url").single();
      if (updateError) throw updateError;
      setWishlist(data as Wishlist);
      wishlistSaved = true;
      setWishlistEditModal(false);
      setCoverFile(null);
      setAvatarFile(null);
      const nextImagePaths = [getStoredImagePath(coverUrl), getStoredImagePath(avatarUrl)];
      const stalePaths = oldImagePaths.filter(path => !nextImagePaths.includes(path));
      if (stalePaths.length) {
        const { error: removeError } = await supabase.storage.from(IMAGE_BUCKET).remove(stalePaths);
        if (removeError) setError("Список сохранён, но старые изображения не удалось удалить.");
      }
    } catch (e) {
      if (!wishlistSaved && uploadedPaths.length) await supabase.storage.from(IMAGE_BUCKET).remove(uploadedPaths);
      setError(e instanceof Error ? e.message : "Не удалось сохранить список.");
    }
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
    const shopUrls: string[] = [];
    for (const [index, value] of form.shop_urls.entries()) {
      if (!value.trim()) continue;
      const url = safeHttpUrl(value);
      if (url === null) { setError(`Ссылка ${index + 1} должна начинаться с http:// или https://.`); return; }
      shopUrls.push(url);
    }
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

        const upload = await uploadWishlistImage(supabase, user.id, imageFile);
        uploadedPath = upload.path;
        savedImageUrl = upload.url;
      }

      const payload = { wishlist_id: wishlist.id, title: form.title.trim(), description: form.description.trim(), image_url: savedImageUrl, price: form.price ? Number(form.price) : null, currency: "KZT", shop_url: shopUrls[0] ?? "", shop_urls: shopUrls, category: form.category };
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
      <nav className="dashboardNav"><Link href="/" className="logo">wishly<span>✳︎</span></Link><div className="appNavLinks"><Link href="/dashboard" className="appNavActive"><Heart size={15}/> Мой список</Link><Link href={wishlist ? "/w/" + wishlist.id : "/dashboard"} target="_blank"><Eye size={15}/> Просмотр</Link></div><div className="dashboardNavRight"><span className="dashboardAvatar">{safeHttpUrl(wishlist?.avatar_url) ? <img src={safeHttpUrl(wishlist?.avatar_url)!} alt="Ваш аватар"/> : <UserRound size={17}/>}</span><span className="dashboardWelcome">{email}</span><button className="dashboardSignout" onClick={signOut}><LogOut size={15}/> Выйти</button></div></nav>
      <section className="wishlistWorkspace dashboardMain dashboardWide">
        <aside className="wishlistSidebar"><div className="wishlistSidebarCard">
          <div className={`wishlistSidebarVisual ${safeHttpUrl(wishlist?.cover_image_url) ? "hasCover" : ""}`}>{safeHttpUrl(wishlist?.cover_image_url) && <img className="wishlistCoverImage" src={safeHttpUrl(wishlist?.cover_image_url)!} alt="Обложка списка"/>}<span>wishly<span>✳︎</span></span>{safeHttpUrl(wishlist?.avatar_url) ? <img className="wishlistAvatarBadge" src={safeHttpUrl(wishlist?.avatar_url)!} alt="Аватар владельца"/> : <span className="wishlistBrandMark" aria-hidden="true">✳︎</span>}</div>
          <span className="wishlistLabel">ВАШ СПИСОК</span><h1>{wishlist?.title || "Мой список желаний"}</h1>
          <p>{wishlist?.description || "Соберите здесь то, что хочется сохранить и разделить с близкими."}</p>
          <div className="wishlistSidebarStats"><div><strong>{items.length}</strong><span>желаний</span></div><div><strong><Lock size={14}/></strong><span>бронь скрыта</span></div></div>
          <div className="wishlistSidebarActions"><button className="dashboardAdd" onClick={openNew}><Plus size={15}/> Добавить желание</button><button onClick={copyLink}><Copy size={15}/> Скопировать ссылку</button><button onClick={openWishlistEditor}><Pencil size={15}/> Настроить список</button></div>
          <small><Lock size={13}/> Бронирования видят друзья, владелец списка их не видит.</small>
        </div><div className="wishlistSidebarMeta"><span className="wishlistLabel">ВАШ АККАУНТ</span><strong>{email}</strong><span>Ссылки на магазины помогут близким найти нужную вещь.</span></div></aside>
        <div className="wishlistFeed">
          <header className="feedHeader"><div><span className="wishlistLabel">ВАШИ НАХОДКИ</span><h2>Желания <span>{items.length}</span></h2><p>Сохраняйте идеи и добавляйте варианты из разных магазинов.</p></div><button className="ownerAddButton" onClick={openNew}><Plus size={16}/> Добавить</button></header>
          {loading && <div className="dashboardLoading">Загружаем ваш список…</div>}
          {error && <div className="authMessage dashboardError">{error}</div>}
          {!loading && items.length === 0 && <div className="emptyGifts"><span className="emptyGiftIcon"><Gift size={24}/></span><p>Пока здесь пусто</p><span>Добавьте первое желание — и поделитесь списком.</span><button className="emptyAddButton" onClick={openNew}><Plus size={15}/> Добавить желание</button></div>}
        <div className="ownerGiftGrid">{items.map(item=><article className="ownerGiftCard" key={item.id}>
          <div className="ownerGiftPhoto">{safeHttpUrl(item.image_url) ? <img src={safeHttpUrl(item.image_url)!} alt={item.title}/> : <div className="giftPlaceholder"><Gift size={28}/></div>}<span className="ownerCategory">{categoryLabels[item.category] || item.category}</span></div>
          <div className="ownerGiftBody"><h3>{item.title}</h3>{item.description && <p>{item.description}</p>}{item.price != null && <div className="ownerPrice">{Number(item.price).toLocaleString("ru-RU")} ₸</div>}
          <div className="ownerGiftButtons">{getShopUrls(item).map((url,index)=>{const safeUrl=safeHttpUrl(url);return safeUrl?<a key={`${item.id}-shop-${index}`} href={safeUrl} target="_blank" rel="noreferrer"><ExternalLink size={14}/> {shopLinkLabel(safeUrl,index)}</a>:null})}<button onClick={()=>openEdit(item)} aria-label="Редактировать желание"><Pencil size={14}/> Изменить</button><button onClick={()=>deleteGift(item)} aria-label="Удалить желание"><Trash2 size={14}/> Удалить</button></div></div>
        </article>)}</div>
        <div className="dashboardNote"><Lock size={15}/> Друзья могут тайно бронировать подарки. Вы не увидите, что уже выбрали.</div>
        </div>
      </section>
      {wishlistEditModal && <div className="giftModalBackdrop" onClick={()=>setWishlistEditModal(false)}><section className="giftModal" onClick={e=>e.stopPropagation()}><button className="giftModalClose" onClick={()=>setWishlistEditModal(false)} aria-label="Закрыть"><X size={18}/></button><span className="wishlistLabel">НАСТРОЙКИ СПИСКА</span><h2>Добавьте своё</h2><form className="giftForm" onSubmit={saveWishlist}>
        <label>Название списка *<input required maxLength={100} value={wishlistDraft.title} onChange={e=>setWishlistDraft({...wishlistDraft,title:e.target.value})} placeholder="Например, «Мои желания»"/></label>
        <label>Короткое описание<textarea rows={4} maxLength={1000} value={wishlistDraft.description} onChange={e=>setWishlistDraft({...wishlistDraft,description:e.target.value})} placeholder="Расскажите близким, что вам нравится"/></label>
        <div className="imageSettingsGrid"><div><span className="shopLinksTitle">Обложка и превью ссылки</span><ImageDropZone label="Обложка списка" preview={coverPreviewUrl || safeHttpUrl(wishlistDraft.cover_image_url) || ""} fileName={coverFile?.name} onFile={file=>receiveImage(file,"cover")} onClear={()=>{setCoverFile(null);setWishlistDraft(current=>({...current,cover_image_url:""}));}}/><small className="giftImageHelp">Показывается в верхней карточке и в превью общего списка.</small></div><div><span className="shopLinksTitle">Аватар</span><ImageDropZone label="Ваш аватар" className="avatarDropZone" preview={avatarPreviewUrl || safeHttpUrl(wishlistDraft.avatar_url) || ""} fileName={avatarFile?.name} onFile={file=>receiveImage(file,"avatar")} onClear={()=>{setAvatarFile(null);setWishlistDraft(current=>({...current,avatar_url:""}));}}/><small className="giftImageHelp">Будет виден вам и всем, кому вы отправите список.</small></div></div>
        <p className="giftImageHelp">Фото подарка: JPEG, PNG, WebP, GIF или AVIF · до 10 МБ. Обложка и аватар для превью ссылки: JPEG, PNG или WebP.</p>
        {error && <div className="authMessage" role="status">{error}</div>}
        <button className="authSubmit" disabled={wishlistSaving}>{wishlistSaving?"Сохраняем…":"Сохранить список"}<Pencil size={15}/></button>
      </form></section></div>}
      {modal && <div className="giftModalBackdrop" onClick={()=>setModal(false)}><section className="giftModal" onClick={e=>e.stopPropagation()}><button className="giftModalClose" onClick={()=>setModal(false)} aria-label="Закрыть"><X size={18}/></button><span className="wishlistLabel">{editing ? "РЕДАКТИРОВАТЬ ЖЕЛАНИЕ" : "НОВОЕ ЖЕЛАНИЕ"}</span><h2>{editing ? "Обновить желание" : "Что вам хочется?"}</h2>
        <form className="giftForm" onSubmit={saveGift}>
          {error && <div className="authMessage" role="status">{error}</div>}
          <label>Название *<input required maxLength={100} value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="Что бы вас порадовало?"/></label>
          <label>Подробности<textarea rows={3} maxLength={1000} value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder="Цвет, размер или небольшая подсказка"/></label>
          <div className="giftImageUpload"><span className="shopLinksTitle">Фото подарка</span><ImageDropZone label="Фото подарка" preview={giftPreviewUrl || safeHttpUrl(form.image_url) || ""} fileName={imageFile?.name} onFile={file=>receiveImage(file,"gift")} onClear={clearSelectedImage}/></div>
          <p className="giftImageHelp" id="giftImageHelp">JPEG, PNG, WebP, GIF или AVIF · до 10 МБ. Фото заменит ссылку ниже.</p>
          <label>Или ссылка на фото<input type="url" value={form.image_url} onChange={e=>setForm({...form,image_url:e.target.value})} placeholder="https://…"/></label>
          <label>Цена, ₸<input type="number" min="0" step="1" value={form.price} onChange={e=>setForm({...form,price:e.target.value})} placeholder="Можно не указывать"/></label>
          <div className="shopLinksField"><span className="shopLinksTitle">Ссылки на магазины</span>{form.shop_urls.map((url,index)=><div className="shopLinkRow" key={`shop-link-${index}`}><input type="url" aria-label={`Ссылка ${index + 1} на магазин`} value={url} onChange={e=>updateShopUrl(index,e.target.value)} placeholder="https://…"/>{form.shop_urls.length>1&&<button type="button" className="shopLinkRemove" onClick={()=>removeShopUrl(index)} aria-label={`Убрать ссылку ${index + 1}`}><X size={15}/></button>}</div>)}<button type="button" className="shopLinkAdd" onClick={addShopUrl}><Plus size={14}/> Добавить ещё ссылку</button><p className="giftImageHelp">Добавьте магазины, где можно найти этот подарок.</p></div>
          <label>Категория<select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{categories.map(({ value, label })=><option key={value} value={value}>{label}</option>)}</select></label>
          <button className="authSubmit" disabled={saving}>{saving ? "Сохраняем…" : editing ? "Сохранить изменения" : "Добавить желание"}<Plus size={15}/></button>
        </form>
      </section></div>}
    </main>
  );
}
