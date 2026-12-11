export type Page = { page: number; text: string; error?: boolean };
export type Unit = { id: number; page: number; text: string; unreadable: boolean };

export const UNREADABLE = "[غير مقروء]";
const MAX = 900;

const ORDINALS = "أولا|ثانيا|ثالثا|رابعا|خامسا|سادسا|سابعا|ثامنا|تاسعا|عاشرا|اولا";
/** A clause starts at an article/clause word or a top-level number ("1." "١-" "(3)"). Letter items (أ- ب-) stay with their clause. */
const HEADER = new RegExp(
  `^(?:(?:ال)?(?:مادة|مادّة|بند|فقرة)(?=[\\s:\\-–.(]|$)|(?:${ORDINALS})[ًٌ]?\\s*[:：\\-–.]|(?:article|clause|section)\\s*\\d|\\(?[0-9\\u0660-\\u0669]{1,3}\\s*[\\.\\-\\)–:]\\s)`,
  "i",
);

/** Split at sentence ends so no part exceeds MAX characters; text is never dropped. */
function chunk(text: string): string[] {
  if (text.length <= MAX) return [text];
  const parts: string[] = [];
  let cur = "";
  for (const s of text.split(/(?<=[.!?؟؛;\n])/)) {
    if (cur && cur.length + s.length > MAX) { parts.push(cur); cur = ""; }
    cur += s;
    while (cur.length > MAX) { parts.push(cur.slice(0, MAX)); cur = cur.slice(MAX); } // one huge sentence
  }
  if (cur.trim()) parts.push(cur);
  return parts.map((p) => p.trim()).filter(Boolean);
}

/** Fixed, repeatable segmentation: same transcription in, same units out. */
export function segment(pages: Page[]): Unit[] {
  const blocks: { page: number; lines: string[] }[] = [];
  for (const p of pages) {
    if (p.error) { blocks.push({ page: p.page, lines: [UNREADABLE] }); continue; } // a page that could not be read stays visible
    for (const raw of p.text.split("\n")) {
      const line = raw.trim();
      if (!line) continue;
      const last = blocks.at(-1);
      if (!last || HEADER.test(line)) blocks.push({ page: p.page, lines: [line] });
      else last.lines.push(line); // continuation, also across a page break
    }
  }
  let id = 0;
  return blocks.flatMap((b) => chunk(b.lines.join("\n")).map((text) => ({ id: id++, page: b.page, text, unreadable: text.includes(UNREADABLE) })));
}
