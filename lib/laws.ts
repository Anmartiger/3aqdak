import { readFileSync } from "node:fs";
import { join } from "node:path";

export type LawId = "civil" | "labour" | "rent" | "consumer";
export type Law = { id: LawId; nameAr: string; nameEn: string; source: string; official?: string; noteAr: string; noteEn: string; retrieved: string };
export type Article = { id: string; law: LawId; n: number; section: string; text: string };

const corpus = JSON.parse(readFileSync(join(process.cwd(), "corpus", "laws.json"), "utf8")) as { laws: Law[]; articles: Article[] };
export const LAWS = Object.fromEntries(corpus.laws.map((l) => [l.id, l])) as Record<LawId, Law>;
const BY_ID = new Map(corpus.articles.map((a) => [a.id, a]));
export const getArticle = (id: string) => BY_ID.get(id) ?? null;
export const articleCount = corpus.articles.length;
export const lawStats = () => corpus.laws.map((l) => ({ id: l.id, nameAr: l.nameAr, nameEn: l.nameEn, count: corpus.articles.filter((a) => a.law === l.id).length }));

/** Fold Arabic letter variants (from Wazir's guard) so matching survives spelling differences. */
export function normalizeAr(s: string): string {
  return s
    .replace(/[ً-ْـ]/g, "") // diacritics + tatweel
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .toLowerCase();
}

const STOP = new Set(
  "في من على الي عن او ان ما لا هذا هذه التي الذي الذين اذا كل قد مع بعد قبل اي غير به له لها ذلك تلك عند حتى كان يكون وفق اما ثم بين هو هي هم انه لم لن الا the of and to a in is for on or be by with this that as are".split(" "),
);
const PREFIX = /^(وال|بال|فال|كال|لل|ال|و|ف|ب|ل)(?=...)/;
const SUFFIX = /(ات|ون|ين|ان|ها|هم|يه|ه)$/;

/** Normalised, lightly stemmed terms. ponytail: prefix/suffix stripping, swap for a real Arabic stemmer if recall suffers. */
export function terms(s: string): string[] {
  const out: string[] = [];
  for (const w of normalizeAr(s).split(/[^\p{L}\p{N}]+/u)) {
    if (w.length < 2 || STOP.has(w)) continue;
    let t = w.replace(PREFIX, "");
    if (t.length > 4) t = t.replace(SUFFIX, "");
    if (!STOP.has(t)) out.push(t);
  }
  return out;
}

/** Plain BM25 over a list of texts; search returns indices with scores, best first. */
export function bm25(texts: string[]) {
  const docs = texts.map(terms);
  const avg = docs.reduce((n, d) => n + d.length, 0) / Math.max(docs.length, 1);
  const df = new Map<string, number>();
  const tf = docs.map((d) => {
    const m = new Map<string, number>();
    for (const t of d) m.set(t, (m.get(t) ?? 0) + 1);
    for (const t of m.keys()) df.set(t, (df.get(t) ?? 0) + 1);
    return m;
  });
  const N = docs.length;
  return (query: string, k = 5, weight: (i: number) => number = () => 1) => {
    const q = [...new Set(terms(query))];
    const scored: { i: number; score: number }[] = [];
    tf.forEach((m, i) => {
      let s = 0;
      for (const t of q) {
        const f = m.get(t);
        if (!f) continue;
        const idf = Math.log(1 + (N - df.get(t)! + 0.5) / (df.get(t)! + 0.5));
        s += (idf * f * 2.2) / (f + 1.2 * (0.25 + 0.75 * (docs[i].length / avg)));
      }
      if (s > 0 && weight(i) > 0) scored.push({ i, score: s * weight(i) });
    });
    return scored.sort((a, b) => b.score - a.score).slice(0, k);
  };
}

const lawIndex = bm25(corpus.articles.map((a) => `${a.section} ${a.text}`));

/** Contract type guess from its wording: the matching special law is preferred over the general civil code. */
export function contractLaw(text: string): LawId | null {
  const n = normalizeAr(text);
  const count = (words: string[]) => words.reduce((s, w) => s + (n.split(w).length - 1), 0);
  const scores: [LawId, number][] = [
    ["labour", count(["عقد عمل", "عامل", "صاحب العمل", "راتب", "اجر شهري", "التجربه", "ساعات العمل", "وظيفه", "اجازه", "employee", "employer", "salary"])],
    ["rent", count(["مستاجر", "موجر", "الماجور", "بدل الايجار", "بدل الاجاره", "عقار", "tenant", "landlord", "rent"])],
    ["consumer", count(["مستهلك", "مزود", "اشتراك", "خدمه", "سلعه", "subscriber", "subscription", "provider"])],
  ];
  const [best, score] = scores.sort((a, b) => b[1] - a[1])[0];
  return score >= 2 ? best : null;
}

/**
 * Contract wording often names a concept in words the law never uses ("شرط جزائي" vs "يحددا مقدما قيمة الضمان").
 * These pin the governing articles for common clause types; BM25 fills the rest.
 */
const CONCEPTS: [RegExp, string[]][] = [
  [/يتنازل|تنازل|waive/, ["labour-4", "civil-204"]],
  [/شرط جزائي|الشرط الجزائي|غرامه|تعويض اتفاقي|penalt/, ["civil-364"]],
  [/منفرد|دون الرجوع|يحق للطرف الاول تعديل|حق تعديل|بالاراده المنفرده|unilateral/, ["civil-204", "civil-241"]],
  [/فسخ|اخلال|terminat|breach/, ["civil-246", "civil-241"]],
  [/تجديد|يتجدد|renew/, ["civil-707", "rent-5"]],
  [/ساعات العمل|عمل اضافي|overtime|working hours/, ["labour-56", "labour-57"]],
  [/اجازه سنويه|الاجازه|annual leave/, ["labour-61"]],
  [/خصم|حسم|اقتطاع|deduct/, ["labour-47", "labour-46"]],
  [/نهايه الخدمه|end of service/, ["labour-32"]],
  [/التجربه|probation/, ["labour-35"]],
  [/انهاء|فصل|dismiss/, ["labour-23", "labour-28"]],
];

export function searchLaw(query: string, k = 4, prefer: LawId | null = null): Article[] {
  const arts = corpus.articles;
  const q = normalizeAr(query);
  const pinned = CONCEPTS.filter(([re]) => re.test(q)).flatMap(([, ids]) => ids)
    .map((id) => BY_ID.get(id)!)
    .filter((a) => a.law === "civil" || a.law === prefer || !prefer); // a labour pin is noise in a rental contract
  // Once the contract type is known, only its law and the general civil code are eligible.
  const weight = (i: number) => (!prefer ? 1 : arts[i].law === prefer ? 1.6 : arts[i].law === "civil" ? 1 : 0);
  const found = lawIndex(query, k + pinned.length, weight).map(({ i }) => arts[i]);
  return [...new Map([...pinned.slice(0, 2), ...found].map((a) => [a.id, a])).values()].slice(0, k);
}

export function citeLabel(a: Article, lang: "ar" | "en") {
  return lang === "ar" ? `المادة ${a.n} — ${LAWS[a.law].nameAr}` : `Art. ${a.n} — ${LAWS[a.law].nameEn}`;
}
