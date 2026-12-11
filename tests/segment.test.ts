import { test } from "node:test";
import assert from "node:assert/strict";
import { segment, UNREADABLE } from "../lib/segment.ts";

const nonWs = (s: string) => s.replace(/\s+/g, "");

test("keeps every non-whitespace character, in order, past 20 clauses", () => {
  const clauses = Array.from({ length: 27 }, (_, i) => `${i + 1}. يلتزم الطرف الثاني بالبند رقم ${i + 1}.\nأ- تفصيل أول.\nب- تفصيل ثانٍ.`);
  const pages = [
    { page: 1, text: "عقد إيجار\nالطرف الأول: س\n" + clauses.slice(0, 14).join("\n") },
    { page: 2, text: clauses.slice(14).join("\n") + "\nتوقيع الطرفين" },
  ];
  const units = segment(pages);
  assert.equal(units.length, 28); // preamble + 27 clauses
  assert.equal(nonWs(units.map((u) => u.text).join("")), nonWs(pages.map((p) => p.text).join("")));
  assert.deepEqual(segment(pages), units); // repeatable
});

test("article words, ordinals and Arabic-Indic numbers start clauses; letter items do not", () => {
  const u = segment([{ page: 1, text: "المادة الأولى: الأجر\nأ- 500 دينار\nثانياً: المدة سنة\n١- يجوز التجديد\nالبند 4 السرية" }]);
  assert.deepEqual(u.map((x) => x.text.split("\n")[0]), ["المادة الأولى: الأجر", "ثانياً: المدة سنة", "١- يجوز التجديد", "البند 4 السرية"]);
});

test("long passages split without loss; unreadable pages stay visible", () => {
  const long = "يلتزم المستأجر بدفع الأجرة. ".repeat(80);
  const u = segment([{ page: 1, text: long }, { page: 2, text: "", error: true }, { page: 3, text: `1. نص ${UNREADABLE} باقي` }]);
  assert.ok(u.filter((x) => x.page === 1).length > 1);
  assert.ok(u.every((x) => x.text.length <= 900));
  assert.equal(nonWs(u.filter((x) => x.page === 1).map((x) => x.text).join("")), nonWs(long));
  assert.deepEqual(u.filter((x) => x.unreadable).map((x) => x.page), [2, 3]);
});
