import type { Metadata } from "next";
import { Readex_Pro, Noto_Naskh_Arabic } from "next/font/google";
import { currentLang } from "@/lib/session.ts";
import "./globals.css";

const readex = Readex_Pro({ subsets: ["arabic", "latin"], weight: "variable", variable: "--font-readex" });
const naskh = Noto_Naskh_Arabic({ subsets: ["arabic"], weight: ["400", "600", "700"], variable: "--font-naskh" });

export const metadata: Metadata = { title: "عقدك | 3aqdak", description: "Understand your contract before you sign" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await currentLang();
  return (
    <html lang={lang} dir={lang === "ar" ? "rtl" : "ltr"} className={`${readex.variable} ${naskh.variable}`}>
      <body>{children}</body>
    </html>
  );
}
