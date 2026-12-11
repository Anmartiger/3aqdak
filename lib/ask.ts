import { bm25, searchLaw } from "./laws.ts";
import { ref, type ArticleRef, type Lang, type Review } from "./review.ts";
import type { Msg } from "./llm.ts";

/** Replies follow the language of each question, not the site's. */
export const questionLang = (q: string): Lang => ((q.match(/[؀-ۿ]/g)?.length ?? 0) >= (q.match(/[A-Za-z]/g)?.length ?? 0) ? "ar" : "en");

export type Turn = { role: "user" | "assistant"; content: string };

/** Builds the model input for one question: the most relevant clauses and articles only, so a CPU model stays fast. */
const WHOLE_CONTRACT = 6000; // characters; below this the model sees every clause (keyword search can't match across languages)

export function buildAsk(review: Pick<Review, "units" | "law" | "findings">, question: string, history: Turn[]) {
  const lang = questionLang(question);
  const recent = history.filter((t) => t.role === "user").slice(-1).map((t) => t.content).join(" ");
  const total = review.units.reduce((n, u) => n + u.text.length, 0);
  let idx = total <= WHOLE_CONTRACT ? review.units.map((u) => u.id) : bm25(review.units.map((u) => u.text))(`${question} ${recent}`, 5).map(({ i }) => i);
  if (!idx.length) idx = review.findings.filter((f) => f.status === "high" || f.status === "medium").slice(0, 5).map((f) => f.unit); // e.g. an English question on an Arabic contract
  const clauses = idx.sort((a, b) => a - b).map((i) => review.units[i]);
  const relevant = bm25(clauses.map((c) => c.text))(`${question} ${recent}`, 3).map(({ i }) => clauses[i].text).join(" ") || clauses.map((c) => c.text).join(" ");
  const articles = searchLaw(`${question} ${relevant}`.slice(0, 2000), 4, review.law);
  const system = `You answer questions about one contract for a person in Jordan, using only the contract excerpts and Jordanian law articles below.
Answer in ${lang === "ar" ? "Arabic" : "English"}, plainly and briefly (at most 6 sentences or a short list).
After each statement, cite its basis in square brackets: a contract clause as [C<number>] or a law article by its ID, for example [civil-364].
Use only the IDs listed below. If the excerpts and articles do not answer the question, say so plainly and suggest asking a licensed lawyer.
You explain; you do not give legal advice and you never invent laws, articles or contract terms.

Contract excerpts:
${clauses.map((c) => `[C${c.id + 1}] ${c.text}`).join("\n\n")}

Law articles:
${articles.map((a) => `[${a.id}] ${ref(a, "en").label}\n${a.text.slice(0, 700)}`).join("\n\n")}`;
  const messages: Msg[] = [{ role: "system", content: system }, ...history.slice(-6), { role: "user", content: question }];
  return { lang, messages, allowed: { clauses: new Set(clauses.map((c) => c.id + 1)), articles: new Map(articles.map((a) => [a.id, ref(a, lang)])) } };
}

/** Drops any citation the model was not given; returns the article sources actually cited. */
export function parseAnswer(text: string, allowed: { clauses: Set<number>; articles: Map<string, ArticleRef> }) {
  const cited = new Map<string, ArticleRef>();
  const clean = text.replace(/\[([^\]]{1,40})\]/g, (all, id: string) => {
    const c = /^C(\d+)$/i.exec(id.trim());
    if (c) return allowed.clauses.has(Number(c[1])) ? `[C${c[1]}]` : "";
    const a = allowed.articles.get(id.trim());
    if (a) { cited.set(a.id, a); return `[${a.id}]`; }
    return /^(civil|labour|rent|consumer)-\d+$/.test(id.trim()) ? "" : all; // an invented article id is removed
  });
  return { text: clean.replace(/[ \t]+([.,،])/g, "$1").trim(), sources: [...cited.values()] };
}
