"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { T } from "@/lib/i18n.ts";
import type { Lang } from "@/lib/review.ts";

export function ContractActions({ lang, id, endDate }: { lang: Lang; id: number; endDate: string | null }) {
  const t = T[lang];
  const router = useRouter();
  const [date, setDate] = useState(endDate ?? "");
  const [state, setState] = useState<"" | "busy" | "saved" | "error">("");
  async function update(e: React.FormEvent) {
    e.preventDefault();
    setState("busy");
    const res = await fetch(`/api/contracts/${id}`, { method: "PATCH", body: JSON.stringify({ endDate: date || null }) }).catch(() => null);
    setState(res?.ok ? "saved" : "error");
    router.refresh();
  }
  async function remove() {
    if (!confirm(t.confirmDelete)) return;
    const res = await fetch(`/api/contracts/${id}`, { method: "DELETE" }).catch(() => null);
    if (res?.ok) { router.push("/contracts"); router.refresh(); }
  }
  return (
    <form onSubmit={update} className="slab space-y-3 p-5">
      <label className="block text-sm text-slate-300">{t.endLabel}<input type="date" className="field mt-1.5 [color-scheme:dark]" value={date} onChange={(e) => { setDate(e.target.value); setState(""); }} /></label>
      <p className="text-xs text-slate-500">{t.endConfirm}</p>
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn btn-teal" disabled={state === "busy"}>{state === "saved" ? t.saved : t.update}</button>
        <button type="button" onClick={remove} className="ms-auto text-sm text-slate-400 underline-offset-4 hover:text-rose-300 hover:underline">{t.delete}</button>
      </div>
      {state === "error" && <p role="alert" className="text-sm text-rose-300">{t.stageError}</p>}
    </form>
  );
}
