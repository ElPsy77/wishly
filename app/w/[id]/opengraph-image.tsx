import { ImageResponse } from "next/og";
import { getPublicWishlist } from "@/lib/supabase/public";

export const alt = "Превью списка желаний Wishly";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const runtime = "edge";
export const dynamic = "force-dynamic";

async function imageDataUrl(imageUrl: string | undefined) {
  if (!imageUrl || !process.env.NEXT_PUBLIC_SUPABASE_URL) return null;
  try {
    const source = new URL(imageUrl);
    const allowedOrigin = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin;
    if (source.origin !== allowedOrigin) return null;
    const response = await fetch(source, { cache: "no-store" });
    if (!response.ok) return null;
    const contentType = response.headers.get("content-type")?.split(";")[0] || "";
    if (!["image/jpeg", "image/png", "image/webp"].includes(contentType)) return null;
    const buffer = new Uint8Array(await response.arrayBuffer());
    if (buffer.byteLength > 10 * 1024 * 1024) return null;
    let binary = "";
    for (let offset = 0; offset < buffer.length; offset += 0x8000) {
      binary += String.fromCharCode(...buffer.subarray(offset, offset + 0x8000));
    }
    return `data:${contentType};base64,${btoa(binary)}`;
  } catch {
    return null;
  }
}

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const wishlist = await getPublicWishlist(id);
  const title = wishlist?.title || "Мой список желаний";
  const description = wishlist?.description || "Всё, что хочется сохранить и разделить с близкими.";
  const previewDescription = description.length > 160 ? `${description.slice(0, 157).trimEnd()}…` : description;
  const [cover, avatar] = await Promise.all([
    imageDataUrl(wishlist?.cover_image_url),
    imageDataUrl(wishlist?.avatar_url),
  ]);

  return new ImageResponse(
    <div style={{ width: "1200px", height: "630px", display: "flex", position: "relative", overflow: "hidden", backgroundColor: "#151619", color: "#f4f4f5", fontFamily: "sans-serif" }}>
      {cover && <img src={cover} alt="" style={{ position: "absolute", inset: 0, width: "1200px", height: "630px", objectFit: "cover" }}/>}
      <div style={{ position: "absolute", inset: 0, display: "flex", background: cover ? "linear-gradient(90deg, rgba(9,9,10,.92), rgba(9,9,10,.48) 58%, rgba(9,9,10,.1))" : "linear-gradient(135deg, #17181a, #24252a 58%, #33251e)" }}/>
      <div style={{ position: "absolute", left: 72, top: 66, display: "flex", alignItems: "center", gap: 18 }}>
        {avatar ? <img src={avatar} alt="" style={{ width: 76, height: 76, borderRadius: 38, objectFit: "cover", border: "3px solid rgba(255,255,255,.85)" }}/> : <div style={{ width: 76, height: 76, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 38, backgroundColor: "#28292c", color: "#ff8a4d", fontSize: 38 }}>✳</div>}
        <div style={{ display: "flex", flexDirection: "column", color: "#f4f4f5", fontSize: 28, fontWeight: 700 }}>wishly<span style={{ color: "#ff8a4d", fontSize: 15 }}>СПИСОК ЖЕЛАНИЙ</span></div>
      </div>
      <div style={{ position: "absolute", left: 78, right: 78, bottom: 72, display: "flex", flexDirection: "column", gap: 18 }}>
        <div style={{ display: "flex", color: "#ffad79", fontSize: 20, letterSpacing: 5 }}>МОЙ СПИСОК ЖЕЛАНИЙ</div>
        <div style={{ display: "flex", maxWidth: 1000, color: "#ffffff", fontSize: 58, lineHeight: 1.08, fontWeight: 700 }}>{title}</div>
        <div style={{ display: "flex", maxWidth: 900, color: "#e4e4e7", fontSize: 25 }}>{previewDescription}</div>
      </div>
    </div>,
    { ...size },
  );
}
