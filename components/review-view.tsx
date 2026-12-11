"use client";
import { useState } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { T } from "@/lib/i18n.ts";
import { CountUp } from "./count-up.tsx";
import type { ArticleRef, Finding, Lang, Status } from "@/lib/review.ts";
import type { Page, Unit } from "@/lib/segment.ts";

export type ReviewData = {
  pages: Page[]; units: Unit[]; findings: Finding[]; articles: Record<string, ArticleRef>;
  summary: { pagesRead: number; units: number; done: number; operative: number; assessed: number; incomplete: number; highest: Status | null };
};

const LEGEND: Status[] = ["high", "medium", "low", "incomplete", "descriptive"];
const RANK: Status[] = ["high", "medium", "low", "incomplete", "descriptive", "pending"];

/** The first clause worth reading: the highest supported level, else the first assessed one. */
export function firstWorthReading(data: ReviewData): number | null {
  for (const s of RANK) {
    const f = data.findings.find((x) => x.status === s);
    if (f && s !== "pending") return f.unit;
  }
  return null;
}

export function Chip({ status, lang }: { status: Status; lang: Lang }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium">
      <span className={`size-2.5 rounded-sm swatch-${status}`} aria-hidden="true" />
      {T[lang].status[status]}
    </span>
  );
}

/** The contract as a sheet of paper: each clause marked with its highlighter colour. */
export function Sheet({ data, lang, docLang, selected, onSelect, renderNote }: {
  data: ReviewData; lang: Lang; docLang: Lang; selected: number | null; onSelect: (id: number) => void; renderNote?: (id: number) => React.ReactNode;
}) {
  const t = T[lang];
  const all = data.units.map((u) => u.text).join("");
  const active = data.findings.find((f) => f.status === "pending")?.unit; // the clause the model is reading now
  const rtl = (all.match(/[\u0600-\u06FF]/g)?.length ?? 0) >= (all.match(/[A-Za-z]/g)?.length ?? 0);
  return (
    <div className="sheet ruled overflow-hidden" dir={rtl ? "rtl" : "ltr"}>
      <ol className="doc py-8 sm:py-12" lang={rtl ? "ar" : "en"}>
        {data.units.map((u) => {
          const f = data.findings[u.id];
          const on = selected === u.id;
          return (
            <li key={u.id} id={`clause-${u.id + 1}`} className="scroll-mt-24">
              <button
                onClick={() => onSelect(u.id)}
                aria-pressed={on}
                aria-label={`${t.clauseAt(u.id + 1, u.page)}: ${t.status[f.status]}`}
                className={`group relative block w-full py-2.5 pe-6 ps-[4.5rem] text-start transition-colors sm:pe-12 ${on ? "bg-teal/10" : "hover:bg-paper-2"}`}
              >
                <span className={`absolute inset-y-2 start-[3.05rem] w-[5px] rounded-full ${on ? "bg-teal-deep" : "bg-transparent"}`} aria-hidden="true" />
                <span className="absolute start-0 top-3 w-[3.25rem] text-center font-sans text-xs tabular-nums text-ink-soft" aria-hidden="true">{u.id + 1}</span>
                <span className="mark whitespace-pre-wrap" data-status={f.status} data-active={u.id === active ? "" : undefined}>{u.text}</span>
                {f.status === "pending" && <span className="ms-2 inline-block size-1.5 animate-pulse rounded-full bg-ink-soft align-middle" aria-hidden="true" />}
              </button>
              {on && renderNote && <div className="relative z-10 px-4 pb-4 font-sans lg:hidden" dir={docLang === "ar" ? "rtl" : "ltr"}>{renderNote(u.id)}</div>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** One segment per clause, in order: progress, inventory and navigation in one strip. */
export function Strip({ data, lang, selected, onSelect }: { data: ReviewData; lang: Lang; selected: number | null; onSelect: (id: number) => void }) {
  const t = T[lang];
  const present = LEGEND.filter((s) => data.findings.some((f) => f.status === s));
  return (
    <div>
      <div className="flex h-7 gap-[3px]">
        {data.findings.map((f) => (
          <button
            key={f.unit}
            onClick={() => onSelect(f.unit)}
            aria-label={`${t.clause} ${f.unit + 1}: ${t.status[f.status]}`}
            title={`${t.clause} ${f.unit + 1}: ${t.status[f.status]}`}
            className={`min-w-[6px] flex-1 rounded-[3px] transition-[transform,opacity,background-color] duration-500 swatch-${f.status} ${f.status === "pending" ? "animate-pulse" : ""} ${selected === f.unit ? "scale-y-125 ring-2 ring-teal ring-offset-2 ring-offset-desk-2" : "opacity-90 hover:opacity-100"}`}
          />
        ))}
      </div>
      {present.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-300">
          {present.map((s) => (
            <li key={s} className="flex items-center gap-1.5"><span className={`size-2.5 rounded-sm swatch-${s}`} aria-hidden="true" />{t.legend[s as keyof typeof t.legend]}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function Verdict({ data, lang, pagesTotal }: { data: ReviewData; lang: Lang; pagesTotal: number }) {
  const t = T[lang];
  const s = data.summary;
  return (
    <div>
      <p className="text-sm text-slate-400">{t.verdict}</p>
      {s.highest ? (
        <p key={s.highest} className="film-rise mt-1 flex items-center gap-3 text-3xl font-bold">
          <span className={`h-8 w-2.5 rounded-sm swatch-${s.highest}`} aria-hidden="true" />
          {t.status[s.highest]}
        </p>
      ) : <p className="mt-1 text-lg text-slate-500">{t.verdictNone}</p>}
      <p className="mt-3 text-sm text-slate-300">
        {lang === "ar"
          ? <>قُيّم <CountUp to={s.assessed} /> من <CountUp to={s.operative} /> بنداً فيه التزام</>
          : <><CountUp to={s.assessed} /> of <CountUp to={s.operative} /> clauses with obligations assessed</>}
      </p>
      <p className="mt-0.5 text-xs text-slate-500">
        {t.pagesRead(s.pagesRead, pagesTotal)}{s.incomplete > 0 && <>{lang === "ar" ? "، " : ", "}{t.incompleteN(s.incomplete)}</>}
      </p>
    </div>
  );
}

function Article({ a, lang }: { a: ArticleRef; lang: Lang }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-xl border border-white/10">
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center gap-2 px-3.5 py-2.5 text-start text-sm text-teal">
        <span className="flex-1">{a.label}</span>
        <ChevronDown size={16} className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {open && (
        <div className="px-3 pb-3">
          <p dir="rtl" lang="ar" className="sheet whitespace-pre-wrap px-4 py-3 font-doc text-[0.95rem] leading-8">{a.text}</p>
          <Link href={`/law/${a.id}`} target="_blank" className="mt-2 inline-block text-xs text-slate-400 underline-offset-4 hover:text-teal hover:underline">{T[lang].openArticle}</Link>
        </div>
      )}
    </div>
  );
}

/** The margin note for one clause. */
export function Note({ data, id, lang }: { data: ReviewData; id: number; lang: Lang }) {
  const t = T[lang];
  const u = data.units[id];
  const f = data.findings[id];
  return (
    <div className="space-y-4 rounded-2xl bg-desk-2 p-5 text-slate-200 ring-1 ring-white/5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-slate-400">{t.clauseAt(u.id + 1, u.page)}</p>
        <Chip status={f.status} lang={lang} />
      </div>
      {f.status === "pending" && <p className="text-sm text-slate-400">{t.status.pending}</p>}
      {f.explanation && (
        <div>
          <p className="text-xs text-slate-400">{t.whatItMeans}</p>
          <p className="mt-1 leading-7">{f.explanation}</p>
        </div>
      )}
      {f.concern && (
        <div className="border-s-2 border-med ps-3">
          <p className="text-xs text-med">{t.watch}</p>
          <p className="mt-1 leading-7">{f.concern}</p>
        </div>
      )}
      {f.reason && <p className="text-sm leading-6 text-slate-400">{t.reason[f.reason]}</p>}
      {f.citations.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs text-slate-400">{t.sources}</p>
          {f.citations.map((c) => data.articles[c] && <Article key={c} a={data.articles[c]} lang={lang} />)}
        </div>
      )}
    </div>
  );
}

/** Sheet + side panel, shared by a live review and a saved one. */
export function ReviewLayout({ data, lang, docLang, pagesTotal, side, top }: {
  data: ReviewData; lang: Lang; docLang: Lang; pagesTotal: number; side: React.ReactNode; top?: React.ReactNode;
}) {
  const t = T[lang];
  const [picked, setPicked] = useState<number | null>(null);
  const selected = picked ?? firstWorthReading(data);
  const select = (id: number) => {
    setPicked(id);
    document.getElementById(`clause-${id + 1}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  };
  const overview = (
    <>
      <Verdict data={data} lang={lang} pagesTotal={pagesTotal} />
      <Strip data={data} lang={lang} selected={selected} onSelect={select} />
    </>
  );
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_400px]">
      <section className="min-w-0">
        {top}
        <div className="slab mb-6 space-y-5 p-5 lg:hidden">{overview}</div>
        <Sheet data={data} lang={lang} docLang={docLang} selected={selected} onSelect={select} renderNote={(id) => <Note data={data} id={id} lang={docLang} />} />
      </section>
      <aside className="space-y-5 lg:sticky lg:top-5">
        <div className="slab hidden space-y-5 p-5 lg:block">{overview}</div>
        <div className="hidden lg:block">
          {selected !== null ? <Note data={data} id={selected} lang={docLang} /> : <p className="slab p-5 text-sm text-slate-400">{t.pickClause}</p>}
        </div>
        {side}
      </aside>
    </div>
  );
}
