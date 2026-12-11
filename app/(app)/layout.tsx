import Link from "next/link";
import { redirect } from "next/navigation";
import { FilePlus2, FolderOpen } from "lucide-react";
import { currentLang, currentUser } from "@/lib/session.ts";
import { dueSoon, listContracts } from "@/lib/db.ts";
import { T } from "@/lib/i18n.ts";
import { LangToggle, LogoutButton } from "@/components/controls.tsx";
import { Wordmark } from "@/components/logo.tsx";

const daysLeft = (end: string) => Math.ceil((Date.parse(end) - Date.parse(new Date().toISOString().slice(0, 10))) / 86_400_000);

// Everything in this group needs an account: uploads, reviews, saved contracts and questions.
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const lang = await currentLang();
  const t = T[lang];
  const [contracts, due] = await Promise.all([listContracts(user.id).catch(() => []), dueSoon(user.id).catch(() => 0)]);
  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[17.5rem_minmax(0,1fr)]">
      <aside className="flex flex-col gap-6 border-white/[0.06] bg-desk-2/70 px-5 py-5 lg:sticky lg:top-0 lg:h-dvh lg:border-e lg:py-7">
        <div className="flex items-center gap-3">
          <Link href="/review" aria-label={t.brand}><Wordmark lang={lang} size={36} animate /></Link>
          <div className="ms-auto flex gap-2 lg:hidden">
            <Link href="/contracts" className="btn btn-line px-3.5">{t.myContracts}{due > 0 && <span className="grid size-5 place-items-center rounded-full bg-med text-[11px] font-bold text-desk">{due}</span>}</Link>
            <LangToggle lang={lang} />
            <LogoutButton label={t.logout} />
          </div>
        </div>

        <nav className="hidden flex-col gap-1 lg:flex">
          <Link href="/review?new=1" className="btn btn-teal mb-3 w-full"><FilePlus2 size={17} aria-hidden="true" />{t.startNew}</Link>
          <Link href="/contracts" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-slate-200 hover:bg-white/5">
            <FolderOpen size={18} className="text-slate-400" aria-hidden="true" />
            <span className="flex-1">{t.myContracts}</span>
            {due > 0 && <span className="grid size-5 place-items-center rounded-full bg-med text-[11px] font-bold text-desk" title={t.dueBanner(due)}>{due}</span>}
          </Link>
        </nav>

        <section className="hidden min-h-0 flex-1 flex-col lg:flex">
          <h2 className="px-3 text-xs text-slate-500">{t.recent}</h2>
          {contracts.length === 0 ? <p className="mt-2 px-3 text-sm leading-6 text-slate-500">{t.noRecent}</p> : (
            <ul className="mt-2 space-y-0.5 overflow-y-auto">
              {contracts.slice(0, 8).map((c) => {
                const d = c.endDate ? daysLeft(c.endDate) : null;
                return (
                  <li key={c.id}>
                    <Link href={`/contracts/${c.id}`} className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-white/5 hover:text-white">
                      <span className={`h-4 w-1 shrink-0 rounded-full ${d === null ? "bg-white/15" : d < 0 ? "bg-hi" : d <= 30 ? "bg-med" : "bg-low"}`} aria-hidden="true" />
                      <span className="truncate">{c.title}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <div className="hidden items-center gap-2 border-t border-white/[0.06] pt-5 lg:flex">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-desk-3 font-semibold uppercase text-teal" aria-hidden="true">{user.username[0]}</span>
          <span className="min-w-0 flex-1 truncate text-sm text-slate-300" dir="ltr">{user.username}</span>
          <LangToggle lang={lang} />
          <LogoutButton label={t.logout} />
        </div>
      </aside>
      <div className="min-w-0">
        <main className="mx-auto max-w-[90rem] px-5 py-6 sm:px-8 lg:py-8">{children}</main>
        <footer className="px-5 pb-8 text-center text-xs leading-6 text-slate-500 sm:px-8"><p className="mx-auto max-w-3xl">{t.disclaimer}</p></footer>
      </div>
    </div>
  );
}
