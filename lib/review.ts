import { createHash, randomUUID } from "node:crypto";
import { complete, LOCAL, VISION } from "./llm.ts";
import { segment, UNREADABLE, type Page, type Unit } from "./segment.ts";
import { contractLaw, LAWS, searchLaw, type Article, type LawId } from "./laws.ts";

export type Lang = "ar" | "en";
export type Status = "pending" | "descriptive" | "low" | "medium" | "high" | "incomplete";
export type Finding = { unit: number; status: Status; explanation: string; concern: string; citations: string[]; reason?: "unreadable" | "unsupported" | "error" };
export type ArticleRef = { id: string; label: string; text: string; source: string };
export type Review = { lang: Lang; law: LawId | null; pages: Page[]; units: Unit[]; findings: Finding[]; articles: Record<string, ArticleRef> };
export type Job = Review & { id: string; userId: number; hash: string; stage: "reading" | "assessing" | "done" | "error"; pagesTotal: number; createdAt: number; error?: string };

const TTL = 45 * 60_000;
const jobs = new Map<string, Job>(); // ponytail: in-memory, one VM; results survive only until restart (saving persists them)

/** A review is visible only to the user who started it. */
export const getJob = (id: string, userId: number) => { const j = jobs.get(id); return j && j.userId === userId ? j : null; };
export const activeJobs = () => [...jobs.values()].filter((j) => j.stage === "reading" || j.stage === "assessing").length;

function sweep() {
  for (const [id, j] of jobs) if (Date.now() - j.createdAt > TTL) jobs.delete(id);
}

/** Starts a review, or reuses a finished one for the same photos, in the same order and language, within 45 minutes. */
export function startReview(images: string[], lang: Lang, userId: number): { job: Job; reused: boolean } {
  sweep();
  const hash = createHash("sha256").update(lang).update(images.join("|")).digest("hex");
  const prior = [...jobs.values()].find((j) => j.hash === hash && j.userId === userId && j.stage !== "error");
  if (prior) return { job: prior, reused: true };
  const job: Job = { id: randomUUID(), userId, hash, lang, law: null, stage: "reading", pagesTotal: images.length, pages: [], units: [], findings: [], articles: {}, createdAt: Date.now() };
  jobs.set(job.id, job);
  run(job, images).catch((e) => { job.stage = "error"; job.error = String(e?.message ?? e); console.error("review failed", e); });
  return { job, reused: false };
}

const OCR_PROMPT = `You transcribe photographed or scanned contract pages.
Output only the text on the page, exactly as written, in reading order. Keep line breaks, clause numbers and the original language.
Do not translate, summarise, correct or add anything. Do not use markdown.
Where a word or passage cannot be read with confidence, write ${UNREADABLE} in its place.
If the image is not a document page or nothing can be read, output only ${UNREADABLE}.`;

async function readPage(image: string, page: number): Promise<Page> {
  try {
    const text = await complete(VISION, [
      { role: "system", content: OCR_PROMPT },
      { role: "user", content: [{ type: "image_url", image_url: { url: image, detail: "high" } }] },
    ], { maxTokens: 4000, timeoutMs: 120_000 });
    return { page, text: text.trim() || UNREADABLE };
  } catch (e) {
    console.error(`page ${page} could not be read`, e);
    return { page, text: "", error: true };
  }
}

async function run(job: Job, images: string[]) {
  job.pages = await Promise.all(images.map((img, i) => readPage(img, i + 1)));
  job.units = segment(job.pages);
  job.law = contractLaw(job.pages.map((p) => p.text).join("\n"));
  job.findings = job.units.map((u) => ({ unit: u.id, status: "pending", explanation: "", concern: "", citations: [] }));
  job.stage = "assessing";
  for (const u of job.units) job.findings[u.id] = await assess(u, job);
  job.stage = "done";
}

// Property order is generation order: describe the clause, pick the support, then judge.
const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["kind", "explanation", "citations", "risk", "concern"],
  properties: {
    kind: { type: "string", enum: ["descriptive", "operative"] },
    explanation: { type: "string" },
    citations: { type: "array", items: { type: "string" } },
    risk: { type: "string", enum: ["low", "medium", "high"] },
    concern: { type: "string" },
  },
};

const RULES = (language: string) => `You help a person in Jordan understand a contract before signing. You receive some articles of Jordanian law, each with an ID in square brackets, and then ONE passage of the contract.
Return JSON:
- kind: "descriptive" if the passage only gives a title, names or addresses the parties, dates, signatures or definitions. A passage that names the parties is descriptive even if it mentions a company or a job. Otherwise "operative".
- explanation: what THE CONTRACT PASSAGE says, in plain ${language}, at most 2 short sentences. Explain the passage, not the articles.
- citations: the IDs of the given articles that deal with the subject of this passage (for example termination, penalties, renewal, wages). Use only the IDs given. Return [] only if no article is related.
- risk: how much attention the reader should give the passage before signing. Most passages are "low" or "medium".
  "high" only for: a penalty or fee the reader must pay, giving up a legal right, one side alone may end or change the contract, automatic renewal, or wording that contradicts a cited article.
  "medium": the reader's main obligations, such as payments, deadlines, notice periods, working hours or deposits.
  "low": an ordinary, balanced term.
- concern: for "medium" or "high", one short sentence in ${language} on what to check before signing; otherwise "".
Never invent a law or an article number. You explain; you do not give legal advice.`;
// Fixed prefix, so llama-server reuses its cached prompt across clauses.
const SYSTEM: Record<Lang, string> = { ar: RULES("Arabic"), en: RULES("English") };

export function ref(a: Article, lang: Lang): ArticleRef {
  return { id: a.id, label: lang === "ar" ? `المادة ${a.n} — ${LAWS[a.law].nameAr}` : `Art. ${a.n} — ${LAWS[a.law].nameEn}`, text: a.text, source: LAWS[a.law].source };
}

/** The honesty rules, kept out of the model: unreadable or unsupported wording is never given a risk level. */
export function finalize(unit: Unit, raw: { kind?: string; risk?: string; explanation?: string; concern?: string; citations?: unknown } | null, allowed: string[]): Finding {
  const base = { unit: unit.id, explanation: String(raw?.explanation ?? ""), concern: "", citations: [] as string[] };
  if (unit.unreadable) return { ...base, explanation: "", status: "incomplete", reason: "unreadable" };
  if (!raw) return { ...base, status: "incomplete", reason: "error" };
  if (raw.kind === "descriptive") return { ...base, status: "descriptive" };
  const citations = [...new Set(Array.isArray(raw.citations) ? raw.citations.map(String) : [])].filter((c) => allowed.includes(c));
  const risk = raw.risk === "high" || raw.risk === "medium" || raw.risk === "low" ? raw.risk : null;
  if (!citations.length || !risk) return { ...base, status: "incomplete", reason: "unsupported" };
  return { ...base, status: risk, concern: risk === "low" ? "" : String(raw.concern ?? ""), citations };
}

export async function assess(u: Unit, job: Job): Promise<Finding> {
  if (u.unreadable) return finalize(u, null, []);
  const arts = searchLaw(u.text, 4, job.law);
  for (const a of arts) job.articles[a.id] ??= ref(a, job.lang);
  const library = arts.map((a) => `[${a.id}] ${ref(a, "en").label}\n${a.text.slice(0, 700)}`).join("\n\n");
  try {
    const out = await complete(LOCAL, [
      { role: "system", content: SYSTEM[job.lang] },
      { role: "user", content: `Articles:\n${library}\n\nContract passage:\n${u.text}` },
    ], { schema: SCHEMA, maxTokens: 400 });
    return finalize(u, JSON.parse(out), arts.map((a) => a.id));
  } catch (e) {
    console.error(`clause ${u.id} not assessed`, e);
    return finalize(u, null, []);
  }
}

const RANK: Status[] = ["low", "medium", "high"];
export function summary(r: Pick<Review, "pages" | "units" | "findings">) {
  const operative = r.findings.filter((f) => f.status !== "descriptive" && f.status !== "pending");
  const assessed = operative.filter((f) => RANK.includes(f.status));
  return {
    pagesRead: r.pages.filter((p) => !p.error).length,
    units: r.units.length,
    done: r.findings.filter((f) => f.status !== "pending").length,
    operative: operative.length,
    assessed: assessed.length,
    incomplete: operative.length - assessed.length,
    highest: assessed.reduce<Status | null>((m, f) => (m && RANK.indexOf(m) >= RANK.indexOf(f.status) ? m : f.status), null),
  };
}

/** What the client sees of a job (no hash). */
export const publicJob = ({ hash, userId, ...j }: Job) => ({ ...j, summary: summary(j) });
