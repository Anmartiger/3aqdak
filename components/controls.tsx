"use client";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";

export function LangToggle({ lang, wide = false }: { lang: "ar" | "en"; wide?: boolean }) {
  const router = useRouter();
  const toggle = () => { document.cookie = `lang=${lang === "ar" ? "en" : "ar"}; path=/; max-age=31536000; samesite=lax`; router.refresh(); };
  return (
    <button onClick={toggle} className={`btn btn-line ${wide ? "" : "w-11 px-0"}`} lang={lang === "ar" ? "en" : "ar"} aria-label={lang === "ar" ? "English" : "العربية"}>
      {wide ? (lang === "ar" ? "English" : "العربية") : lang === "ar" ? "EN" : "ع"}
    </button>
  );
}

export function LogoutButton({ label }: { label: string }) {
  const router = useRouter();
  const logout = async () => { await fetch("/api/auth", { method: "POST", body: JSON.stringify({ action: "logout" }) }); router.push("/"); router.refresh(); };
  return <button onClick={logout} className="btn btn-line w-11 px-0" aria-label={label} title={label}><LogOut size={16} className="rtl:-scale-x-100" /></button>;
}
