import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "Wishly — a little list of lovely things", description: "A thoughtful wishlist for the things you love." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }