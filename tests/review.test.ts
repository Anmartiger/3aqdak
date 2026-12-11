import { test } from "node:test";
import assert from "node:assert/strict";
import { finalize, summary } from "../lib/review.ts";
import { parseAnswer, questionLang } from "../lib/ask.ts";
import { contractLaw, searchLaw } from "../lib/laws.ts";

const unit = (id: number, unreadable = false) => ({ id, page: 1, text: "نص", unreadable });

test("a risk level needs a citation the model was actually given", () => {
  const raw = { kind: "operative", risk: "low", explanation: "x", concern: "", citations: ["civil-999", "civil-1"] };
  assert.equal(finalize(unit(0), raw, ["civil-364"]).status, "incomplete"); // only invented / foreign ids
  assert.equal(finalize(unit(0), raw, ["civil-1"]).status, "low");
  assert.deepEqual(finalize(unit(0), raw, ["civil-1"]).citations, ["civil-1"]);
  assert.equal(finalize(unit(0, true), raw, ["civil-1"]).reason, "unreadable");
  assert.equal(finalize(unit(0), null, []).status, "incomplete");
  assert.equal(finalize(unit(0), { ...raw, kind: "descriptive" }, []).status, "descriptive");
});

test("summary: highest supported risk and coverage", () => {
  const s = summary({
    pages: [{ page: 1, text: "a" }, { page: 2, text: "", error: true }],
    units: [unit(0), unit(1), unit(2), unit(3)],
    findings: [
      { unit: 0, status: "descriptive", explanation: "", concern: "", citations: [] },
      { unit: 1, status: "medium", explanation: "", concern: "", citations: ["a"] },
      { unit: 2, status: "low", explanation: "", concern: "", citations: ["a"] },
      { unit: 3, status: "incomplete", explanation: "", concern: "", citations: [] },
    ],
  });
  assert.deepEqual(s, { pagesRead: 1, units: 4, done: 4, operative: 3, assessed: 2, incomplete: 1, highest: "medium" });
});

test("answers keep only given citations; language follows the question", () => {
  const allowed = { clauses: new Set([2]), articles: new Map([["civil-364", { id: "civil-364", label: "l", text: "t", source: "s" }]]) };
  const r = parseAnswer("يجوز ذلك [civil-364] وفق [C2] و[C9] و[labour-999] [ملاحظة]", allowed);
  assert.equal(r.text, "يجوز ذلك [civil-364] وفق [C2] و و [ملاحظة]");
  assert.deepEqual(r.sources.map((s) => s.id), ["civil-364"]);
  assert.equal(questionLang("What is the notice period?"), "en");
  assert.equal(questionLang("ما مدة الإشعار؟ notice"), "ar");
});

test("retrieval finds the governing articles", () => {
  assert.equal(contractLaw("عقد عمل بين صاحب العمل والعامل براتب شهري"), "labour");
  assert.equal(contractLaw("يلتزم المستأجر بدفع بدل الإيجار للمؤجر عن العقار"), "rent");
  assert.ok(searchLaw("يدفع غرامة قدرها 3000 دينار شرط جزائي", 4).some((a) => a.id === "civil-364"));
  assert.ok(searchLaw("مدة التجربة ستة أشهر", 4, "labour").some((a) => a.id === "labour-35"));
  assert.ok(searchLaw("ساعات العمل عشر ساعات يوميا", 4, "labour").some((a) => a.id === "labour-56"));
});

test("a known contract type keeps other special laws out", () => {
  const arts = searchLaw("تختص محاكم عمان بالنظر في أي نزاع ينشأ عن هذا العقد", 4, "rent");
  assert.ok(arts.every((a) => a.law === "rent" || a.law === "civil"));
});
