import Link from "next/link";
import { currentLang, currentUser } from "@/lib/session.ts";
import { T } from "@/lib/i18n.ts";
import { LangToggle } from "@/components/controls.tsx";
import { Wordmark } from "@/components/logo.tsx";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const [lang, user] = await Promise.all([currentLang(), currentUser()]);
  const t = T[lang];
  return (
    <div className="overflow-x-clip">
      <header className="mx-auto flex max-w-7xl items-center gap-4 px-5 pt-6 pb-4 sm:px-8">
        <Link href="/" aria-label={t.brand}><Wordmark lang={lang} animate /></Link>
        <div className="ms-auto flex items-center gap-2">
          <LangToggle lang={lang} />
          {user
            ? <Link href="/review" className="btn btn-teal">{t.review}</Link>
            : <>
                <Link href="/login" className="btn btn-line">{t.login}</Link>
                <Link href="/login?mode=signup" className="btn btn-teal hidden sm:inline-flex">{t.signup}</Link>
              </>}
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-5 pb-10 sm:px-8">{children}</main>
      <footer className="border-t border-white/[0.07] bg-desk-2/40">
        <div className="mx-auto grid max-w-7xl gap-8 px-5 py-12 sm:px-8 md:grid-cols-[auto_1fr]">
          <Wordmark lang={lang} size={34} />
          <div className="space-y-1 text-sm text-slate-400 md:text-end">
            <p className="text-slate-200">{t.team}</p>
            <p>{t.event}</p>
            <p>{t.track}</p>
          </div>
          <p className="text-xs leading-6 text-slate-500 md:col-span-2">{t.disclaimer}</p>
        </div>
      </footer>
    </div>
  );
}
