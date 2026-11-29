import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Wishly — список желаний",
  description: "Соберите желания в одном месте и поделитесь ими с близкими.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ru"><body>{children}</body></html>;
}
