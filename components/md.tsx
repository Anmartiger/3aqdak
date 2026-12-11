import { Fragment, type ReactNode } from "react";

// Minimal markdown for chat replies and document previews: headings, lists, tables, bold.
function inline(s: string): ReactNode[] {
  return s.split(/(\*\*[^*]+\*\*)/g).map((p, i) =>
    p.startsWith("**") && p.endsWith("**") ? <strong key={i}>{p.slice(2, -2)}</strong> : <Fragment key={i}>{p.replaceAll("**", "")}</Fragment>, // unpaired markers are hidden
  );
}

export function Md({ text }: { text: string }) {
  const lines = text.split("\n");
  const out: ReactNode[] = [];
  for (let i = 0; i < lines.length; ) {
    const l = lines[i].trim();
    if (!l) { i++; continue; }
    if (l.startsWith("|")) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        const cells = lines[i].trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
        if (!cells.every((c) => /^:?-{2,}:?$/.test(c))) rows.push(cells);
        i++;
      }
      const [head, ...body] = rows;
      out.push(
        <div key={i} className="my-2 overflow-x-auto rounded-lg border border-gold-500/15">
          <table className="w-full text-sm">
            <thead className="bg-ink-700/60 text-gold-300"><tr>{head.map((c, j) => <th key={j} className="px-3 py-2 text-start font-semibold">{inline(c)}</th>)}</tr></thead>
            <tbody>{body.map((r, k) => <tr key={k} className="border-t border-white/5">{r.map((c, j) => <td key={j} className="px-3 py-1.5">{inline(c)}</td>)}</tr>)}</tbody>
          </table>
        </div>,
      );
      continue;
    }
    const isUl = (x: string) => /^[-*•]\s+/.test(x.trim());
    const isOl = (x: string) => /^\d+[.)]\s+/.test(x.trim());
    if (isUl(l) || isOl(l)) {
      const ordered = isOl(l);
      const items: string[] = [];
      while (i < lines.length && (ordered ? isOl(lines[i]) : isUl(lines[i]))) {
        items.push(lines[i].trim().replace(ordered ? /^\d+[.)]\s+/ : /^[-*•]\s+/, ""));
        i++;
      }
      const L = ordered ? "ol" : "ul";
      out.push(<L key={i}>{items.map((t, k) => <li key={k}>{inline(t)}</li>)}</L>);
      continue;
    }
    const h = l.match(/^(#{1,4})\s+(.*)$/);
    out.push(h ? <h3 key={i}>{inline(h[2])}</h3> : <p key={i}>{inline(l)}</p>);
    i++;
  }
  return <div className="prose-ar">{out}</div>;
}
