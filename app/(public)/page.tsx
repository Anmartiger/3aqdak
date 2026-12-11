import Link from "next/link";
import { redirect } from "next/navigation";
import { currentLang, currentUser } from "@/lib/session.ts";
import { getArticle, lawStats, LAWS } from "@/lib/laws.ts";
import { T } from "@/lib/i18n.ts";
import { HeroFilm } from "@/components/hero-film.tsx";
import { Pipeline } from "@/components/pipeline.tsx";

export const dynamic = "force-dynamic";

const DEMO = `/login?mode=signup&next=${encodeURIComponent("/review?demo=1")}`;
const TILT = ["-rotate-[1.4deg]", "rotate-[0.9deg]", "-rotate-[0.6deg]", "rotate-[1.2deg]"];

export default async function Landing() {
  const [lang, user] = await Promise.all([currentLang(), currentUser()]);
  if (user) redirect("/review");
  const t = T[lang];
  const example = getArticle("civil-364")!;
  return (
    <>
      <section className="grid items-center gap-16 pt-6 pb-28 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:pt-14">
        <div>
          <h1 className="film-rise max-w-[13ch] text-5xl font-bold leading-[1.12] tracking-tight text-white sm:text-[4.25rem]">{t.heroTitle}</h1>
          <p className="film-rise mt-6 max-w-[50ch] text-lg leading-8 text-slate-300" style={{ animationDelay: "0.12s" }}>{t.heroSub}</p>
          <div className="film-rise mt-10 flex flex-wrap items-center gap-3" style={{ animationDelay: "0.24s" }}>
            <Link href={DEMO} className="btn btn-teal px-7 py-3.5 text-base">{t.tryCta}</Link>
            <Link href="/login" className="btn btn-line px-6 py-3.5 text-base">{t.login}</Link>
          </div>
          <p className="film-rise mt-4 text-sm text-slate-500" style={{ animationDelay: "0.36s" }}>{t.heroNote}</p>
        </div>
        <HeroFilm lang={lang} />
      </section>

      <section className="border-t border-white/[0.07] py-20">
        <h2 className="text-3xl font-bold text-white">{t.forWhom}</h2>
        <ul className="mt-12 grid gap-x-8 gap-y-12 sm:grid-cols-2 xl:grid-cols-4">
          {t.audiences.map((a, i) => (
            <li key={a.what}>
              <div className={`sheet ${TILT[i]} p-5 transition-transform duration-300 hover:rotate-0 hover:-translate-y-1`}>
                <p className="font-doc text-lg font-bold" lang={lang}>{a.what}</p>
                <p className="doc mt-2 text-[0.95rem] leading-[2]" dir="rtl" lang="ar"><span className="mark" data-status={a.status}>{a.clause}</span></p>
                <p className="mt-3 border-t border-ink/10 pt-3 text-sm leading-6 text-ink-soft">{a.note}</p>
              </div>
              <p className="mt-4 text-sm text-slate-400">{a.who}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="border-t border-white/[0.07] py-20">
        <h2 className="mb-14 text-3xl font-bold text-white">{t.howTitle}</h2>
        <Pipeline steps={t.steps} />
      </section>

      <section className="grid items-center gap-12 border-t border-white/[0.07] py-20 lg:grid-cols-2">
        <div>
          <h2 className="text-3xl font-bold text-white">{t.trustTitle}</h2>
          <p className="mt-4 max-w-[52ch] text-lg leading-8 text-slate-300">{t.trustBody}</p>
          <Link href="/law/civil-364" className="mt-6 inline-block text-teal underline decoration-teal/40 underline-offset-[6px] hover:decoration-teal">{t.trustLink}</Link>
        </div>
        <div className="sheet ruled -rotate-[0.8deg] py-8 pe-8 ps-[4.5rem]" dir="rtl" lang="ar">
          <p className="font-doc text-ink-soft">{LAWS.civil.nameAr}</p>
          <p className="mt-1 font-doc text-3xl font-bold">المادة {example.n}</p>
          <p className="doc mt-4 whitespace-pre-wrap">{example.text}</p>
          <p className="mt-5 border-t border-ink/10 pt-3 font-sans text-xs text-ink-soft" dir="ltr">{new URL(LAWS.civil.source).hostname}, {LAWS.civil.retrieved}</p>
        </div>
      </section>

      <section className="border-t border-white/[0.07] py-20">
        <h2 className="text-3xl font-bold text-white">{t.lawsTitle}</h2>
        <ul className="mt-8 divide-y divide-white/[0.07]">
          {lawStats().map((l) => (
            <li key={l.id} className="flex items-baseline justify-between gap-6 py-5">
              <span className="font-doc text-xl text-slate-100" lang="ar">{l.nameAr}</span>
              <span className="shrink-0 text-sm tabular-nums text-slate-400">{t.articlesN(l.count)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-16 flex flex-col items-center gap-3 text-center">
          <p className="max-w-[30ch] text-2xl font-semibold text-white">{t.heroTitle}</p>
          <Link href={DEMO} className="btn btn-teal mt-3 px-7 py-3.5 text-base">{t.getStarted}</Link>
        </div>
      </section>
    </>
  );
}
