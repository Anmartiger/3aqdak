"use client";
import { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import type { Lang, Status } from "@/lib/review.ts";
import { CountUp } from "./count-up.tsx";

// Real clauses from the sample rental contract (samples/rent-contract.pdf), marked the way the app marks them.
const LINES: { n: number; text: string; status?: Status }[] = [
  { n: 2, text: "المادة 2: مدة العقد سنة واحدة تبدأ في 1/1/2027 وتنتهي في 31/12/2027." },
  { n: 3, text: "المادة 3: بدل الإيجار السنوي 4800 دينار تدفع على أقساط شهرية قيمة كل منها 400 دينار.", status: "medium" },
  { n: 4, text: "المادة 4: إذا تأخر المستأجر عن دفع أي قسط أكثر من خمسة أيام يلتزم بدفع غرامة قدرها 50 ديناراً عن كل يوم تأخير.", status: "high" },
  { n: 6, text: "المادة 6: يتجدد هذا العقد تلقائياً ما لم يُشعر المستأجر المؤجر خطياً قبل ستة أشهر من انتهاء المدة.", status: "medium" },
  { n: 7, text: "المادة 7: يحق للمؤجر زيادة بدل الإيجار في أي وقت خلال مدة العقد بإرادته المنفردة.", status: "high" },
  { n: 8, text: "المادة 8: يدفع المستأجر تأميناً قدره 800 دينار لا يُسترد في جميع الأحوال.", status: "incomplete" },
  { n: 9, text: "المادة 9: لا يجوز للمستأجر تأجير المأجور من الباطن دون موافقة خطية من المؤجر.", status: "low" },
];
const STRIP: Status[] = ["descriptive", "descriptive", "descriptive", "medium", "high", "high", "medium", "high", "incomplete", "low", "descriptive"];

const COPY = {
  ar: {
    phases: ["نقرأ الصفحة", "نراجع البنود مقابل القانون", "نُحيل إلى المواد", "نلخّص ما يحتاج انتباهك", "الآن تعرف ما ستوقّع عليه"],
    notes: [
      { text: "غرامة يومية قد تتجاوز قيمة القسط نفسه.", cite: "المادة 364، القانون المدني", at: "34%" },
      { text: "لم نجد مادة تدعم تقييم هذا البند، فتركناه دون مستوى.", cite: "دون تقييم", at: "68%" },
    ],
    verdict: "أعلى مستوى انتباه", high: "مرتفع", assessed: (a: React.ReactNode, b: number) => <>قُيّم {a} من {b} بنود فيها التزام</>,
    replay: "أعد العرض",
  },
  en: {
    phases: ["Reading the page", "Checking clauses against the law", "Citing the articles", "Summing up what needs attention", "Now you know what you're signing"],
    notes: [
      { text: "A daily penalty that can exceed the instalment itself.", cite: "Article 364, Civil Code", at: "34%" },
      { text: "No article supports an assessment of this clause, so it gets no level.", cite: "Not assessed", at: "68%" },
    ],
    verdict: "Highest attention level", high: "High", assessed: (a: React.ReactNode, b: number) => <>{a} of {b} clauses with obligations assessed</>,
    replay: "Replay",
  },
};

// When each phase starts (ms): scan, highlight, notes, verdict, signature.
const CUES = [0, 1700, 4300, 5500, 6900];

export function HeroFilm({ lang }: { lang: Lang }) {
  const c = COPY[lang];
  const [run, setRun] = useState(0);
  const [phase, setPhase] = useState(-1);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setPhase(4); return; }
    setPhase(-1);
    const timers = CUES.map((ms, i) => setTimeout(() => setPhase(i), ms + 300));
    return () => timers.forEach(clearTimeout);
  }, [run]);

  return (
    <div className="relative isolate mx-auto w-full max-w-[42rem] sm:pe-36 lg:pe-44" dir="rtl" key={run}>
      <div className="desk-glow" />

      <p className="mb-4 flex h-8 items-center gap-2.5 text-sm text-teal" dir={lang === "ar" ? "rtl" : "ltr"} aria-live="off">
        <span className={`size-2 rounded-full bg-teal ${phase < 4 ? "animate-pulse" : ""}`} />
        <span key={phase} className="film-rise">{c.phases[Math.max(phase, 0)]}</span>
      </p>

      <div className="sheet ruled relative overflow-hidden pb-9 pt-8" aria-hidden="true">
        {phase === 0 && <span className="film-beam" />}
        <p className="pe-8 ps-[4.5rem] font-doc text-xl font-bold">عقد إيجار شقة سكنية</p>
        <ol className="doc mt-3 text-[0.96rem] leading-[2.05]">
          {LINES.map((l, i) => (
            <li key={l.n} className="relative py-0.5 pe-8 ps-[4.5rem]">
              <span className="absolute start-0 top-1.5 w-[3.25rem] text-center font-sans text-xs text-ink-soft">{l.n}</span>
              <span className="mark" data-status={phase >= 1 ? l.status : undefined} style={{ transitionDelay: `${i * 0.3}s` }}>{l.text}</span>
            </li>
          ))}
        </ol>
        <div className="mt-5 flex items-end gap-3 pe-8 ps-[4.5rem] font-doc text-sm text-ink-soft">
          <span className="shrink-0">توقيع الطرف الثاني</span>
          <span className="relative mb-1.5 h-10 flex-1 border-b border-dashed border-ink-soft/50">
            {phase >= 4 && (
              <svg viewBox="0 0 150 46" className="absolute bottom-0 start-2 h-11 w-40" fill="none">
                <path
                  className="film-draw"
                  style={{ ["--len" as string]: 420, ["--dur" as string]: "1.6s" }}
                  d="M6 34c8-14 14-26 22-24s-6 26 2 26 12-22 20-20-2 18 6 18 10-16 18-14-4 14 4 13c10-1 14-18 24-18 8 0 2 12 10 11 9-1 14-10 22-12M30 40c30-4 70-6 112-6"
                  stroke="#16212e" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                />
              </svg>
            )}
          </span>
        </div>
      </div>

      {phase >= 2 && c.notes.map((n, i) => (
        <div key={i} className="film-slide absolute end-0 hidden w-44 sm:block lg:w-52" style={{ top: n.at, animationDelay: `${i * 0.35}s` }} dir={lang === "ar" ? "rtl" : "ltr"}>
          <div className="relative rounded-xl bg-desk-3 p-3.5 text-[0.8rem] leading-6 text-slate-100 shadow-2xl ring-1 ring-white/10">
            {n.text}
            <p className="mt-1.5 text-xs text-teal">{n.cite}</p>
          </div>
        </div>
      ))}

      {phase >= 3 && (
        <div className="film-rise mt-5 w-full rounded-2xl bg-desk-2 p-4 shadow-2xl ring-1 ring-white/10 sm:absolute sm:-bottom-8 sm:end-0 sm:mt-0 sm:w-64 lg:-bottom-10" dir={lang === "ar" ? "rtl" : "ltr"}>
          <p className="text-xs text-slate-400">{c.verdict}</p>
          <p className="mt-1 flex items-center gap-2 text-xl font-bold text-white"><span className="h-5 w-1.5 rounded-sm swatch-high" />{c.high}</p>
          <div className="mt-3 flex h-6 items-end gap-[3px]">
            {STRIP.map((s, i) => <span key={i} className={`film-grow h-full flex-1 rounded-[2px] swatch-${s}`} style={{ animationDelay: `${i * 0.05}s` }} />)}
          </div>
          <p className="mt-2 text-xs text-slate-300">{c.assessed(<CountUp to={6} />, 7)}</p>
        </div>
      )}

      {phase >= 4 && (
        <button onClick={() => setRun(run + 1)} className="film-rise mt-3 flex items-center gap-1.5 text-xs text-slate-400 hover:text-teal sm:absolute sm:-bottom-8 sm:start-0 sm:mt-0 lg:-bottom-10" style={{ animationDelay: "1.8s" }}>
          <RotateCcw size={13} aria-hidden="true" />{c.replay}
        </button>
      )}
    </div>
  );
}
