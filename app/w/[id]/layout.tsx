import { createHash } from "node:crypto";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { getPublicWishlist } from "@/lib/supabase/public";

function safeOrigin(host: string | null, protocol: string | null) {
  const candidate = host?.split(",")[0]?.trim();
  const allowed = candidate && (candidate === "localhost:3000" || candidate === "127.0.0.1:3000" || candidate.endsWith(".vercel.app"));
  if (allowed) return new URL(`${protocol?.split(",")[0]?.trim() === "http" ? "http" : "https"}://${candidate}`);
  return new URL("https://wishly-beryl.vercel.app");
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const requestHeaders = await headers();
  const origin = safeOrigin(requestHeaders.get("x-forwarded-host") || requestHeaders.get("host"), requestHeaders.get("x-forwarded-proto"));
  const wishlist = await getPublicWishlist(id);
  const title = wishlist?.title || "Список желаний";
  const description = wishlist?.description || "Посмотрите желания и помогите сохранить сюрприз.";
  const pageUrl = new URL(`/w/${encodeURIComponent(id)}`, origin).toString();
  const imageUrl = new URL(`/api/wishlist-share/${encodeURIComponent(id)}`, origin);
  const imageVersion = createHash("sha256")
    .update(JSON.stringify([title, description, wishlist?.cover_image_url, wishlist?.avatar_url]))
    .digest("hex")
    .slice(0, 12);
  imageUrl.searchParams.set("v", imageVersion);

  return {
    metadataBase: origin,
    title: `${title} — Wishly`,
    description,
    openGraph: {
      type: "website",
      locale: "ru_KZ",
      siteName: "Wishly",
      title,
      description,
      url: pageUrl,
      images: [{ url: imageUrl.toString(), width: 1200, height: 630, alt: `Обложка списка «${title}»` }],
    },
    twitter: { card: "summary_large_image", title, description, images: [imageUrl.toString()] },
  };
}

export default function PublicWishlistLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
