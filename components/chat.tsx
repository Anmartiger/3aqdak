"use client";
import { useRef, useState, type ReactNode } from "react";
import { Send } from "lucide-react";
import { T } from "@/lib/i18n.ts";
import type { ArticleRef, Lang } from "@/lib/review.ts";

type Msg = { role: "user" | "assistant"; content: string; sources?: ArticleRef[]; lang?: Lang; error?: boolean };

/** [C3] scrolls to the clause; [civil-364] opens the article. */
function withCitations(text: string, sources: ArticleRef[] = [], clause = ""): ReactNode[] {
  return text.replaceAll("**", "").split(/(\[(?:C\d+|(?:civil|labour|rent|consumer)-\d+)\])/).map((part, i) => {
    const c = /^\[C(\d+)\]$/.exec(part);
    if (c) return <a key={i} href={`#clause-${c[1]}`} className="mx-0.5 rounded-md bg-teal/10 px-1.5 py-0.5 text-xs text-teal hover:bg-teal/20">{clause} {c[1]}</a>;
    const a = /^\[([a-z]+-\d+)\]$/.exec(part);
    if (a) {
      const s = sources.find((x) => x.id === a[1]);
      return <a key={i} href={`/law/${a[1]}`} target="_blank" title={s?.label} className="mx-0.5 rounded-md bg-teal/10 px-1.5 py-0.5 text-xs text-teal hover:bg-teal/20">{s?.label.split(" — ")[0] ?? a[1]}</a>;
    }
    return part;
  });
}

export function Chat({ lang, target }: { lang: Lang; target: { jobId: string } | { contractId: number } }) {
  const t = T[lang];
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    const question = input.trim();
    if (!question || busy) return;
    const history = msgs.filter((m) => !m.error).map(({ role, content }) => ({ role, content }));
    setMsgs((m) => [...m, { role: "user", content: question }, { role: "assistant", content: "" }]);
    setInput("");
    setBusy(true);
    const patch = (p: Partial<Msg>) => setMsgs((m) => [...m.slice(0, -1), { ...m.at(-1)!, ...p }]);
    try {
      const res = await fetch("/api/ask", { method: "POST", body: JSON.stringify({ ...target, question, history }) });
      if (!res.ok || !res.body) throw new Error();
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buf = "", text = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += value;
        let nl: number;
        while ((nl = buf.indexOf("\n")) !== -1) {
          const ev = JSON.parse(buf.slice(0, nl));
          buf = buf.slice(nl + 1);
          if (ev.t === "token") patch({ content: (text += ev.v) });
          else if (ev.t === "done") patch({ content: ev.text, sources: ev.sources, lang: ev.lang });
          else if (ev.t === "error") throw new Error();
        }
        end.current?.scrollIntoView({ block: "nearest" });
      }
    } catch {
      patch({ content: t.askError, error: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="slab flex flex-col p-5">
      <h2 className="font-semibold text-white">{t.askTitle}</h2>
      <p className="mt-1 text-sm leading-6 text-slate-400">{t.askHint}</p>
      <div className="mt-4 max-h-[28rem] space-y-3 overflow-y-auto empty:hidden" aria-live="polite">
        {msgs.map((m, i) => (
          <div key={i} dir="auto" lang={m.lang} className={`whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-[0.92rem] leading-7 ${m.role === "user" ? "ms-10 bg-teal/15 text-white" : m.error ? "bg-rose-400/10 text-rose-200" : "me-6 bg-desk text-slate-100"}`}>
            {m.role === "assistant" && !m.content ? <span className="animate-pulse text-slate-400">{t.thinking}…</span> : withCitations(m.content, m.sources, T[m.lang ?? lang].clause)}
          </div>
        ))}
        <div ref={end} />
      </div>
      <form onSubmit={ask} className="mt-4 flex gap-2">
        <input dir="auto" value={input} onChange={(e) => setInput(e.target.value)} placeholder={t.askPlaceholder} aria-label={t.askTitle} className="field" maxLength={1000} />
        <button className="btn btn-teal w-11 shrink-0 px-0" disabled={busy || !input.trim()} aria-label={t.send}><Send size={16} className="rtl:-scale-x-100" /></button>
      </form>
      <p className="mt-2.5 text-xs text-slate-500">{t.askTemp}</p>
    </div>
  );
}
