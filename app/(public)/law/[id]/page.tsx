import { notFound } from "next/navigation";
import { getArticle, LAWS } from "@/lib/laws.ts";
import { currentLang } from "@/lib/session.ts";
import { T } from "@/lib/i18n.ts";

// The actual article text a review relied on, with where it came from.
export default async function LawArticle({ params }: { params: Promise<{ id: string }> }) {
  const a = getArticle((await params).id);
  if (!a) notFound();
  const lang = await currentLang();
  const t = T[lang];
  const law = LAWS[a.law];
  return (
    <div className="mx-auto max-w-3xl pt-8">
      <article className="sheet ruled py-12 pe-8 ps-[4.5rem] sm:pe-14" dir="rtl" lang="ar">
        <p className="font-doc text-lg text-ink-soft">{law.nameAr}</p>
        <h1 className="mt-1 font-doc text-4xl font-bold">المادة {a.n}</h1>
        {a.section && <p className="mt-2 text-sm text-ink-soft">{a.section}</p>}
        <p className="doc mt-8 whitespace-pre-wrap text-lg">{a.text}</p>
      </article>
      <dl className="mt-6 space-y-2 px-1 text-sm text-slate-400">
        <div className="flex gap-2"><dt>{t.source}:</dt><dd><a href={law.source} target="_blank" rel="noreferrer" className="text-teal underline-offset-4 hover:underline">{new URL(law.source).hostname}</a></dd></div>
        {law.official && <div className="flex gap-2"><dt>{t.officialCopy}:</dt><dd><a href={law.official} target="_blank" rel="noreferrer" className="text-teal underline-offset-4 hover:underline">{new URL(law.official).hostname}</a></dd></div>}
        <div className="flex gap-2"><dt>{t.retrieved}:</dt><dd>{law.retrieved}</dd></div>
        <p className="pt-2 leading-6">{lang === "ar" ? law.noteAr : law.noteEn}</p>
        <p className="leading-6 text-med/90">{t.lawNote}</p>
      </dl>
    </div>
  );
}
