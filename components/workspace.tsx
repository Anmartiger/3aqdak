"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, FileStack, FileUp, Loader2, X } from "lucide-react";
import { T } from "@/lib/i18n.ts";
import type { Lang } from "@/lib/review.ts";
import { ReviewLayout, type ReviewData } from "./review-view.tsx";
import { Chat } from "./chat.tsx";

type Job = ReviewData & { id: string; stage: "reading" | "assessing" | "done" | "error"; pagesTotal: number; lang: Lang };
const MAX_PAGES = 8;
const MAX_SIDE = 1600;
const KEY = "aqdak_job"; // the same tab can return to its review for 45 minutes

function toJpeg(src: CanvasImageSource, w: number, h: number) {
  const k = Math.min(1, MAX_SIDE / Math.max(w, h));
  const c = document.createElement("canvas");
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(src, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.85);
}

async function pdfPages(file: Blob, limit: number): Promise<string[]> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const out: string[] = [];
  for (let n = 1; n <= Math.min(doc.numPages, limit); n++) {
    const page = await doc.getPage(n);
    const base = page.getViewport({ scale: 1 });
    const vp = page.getViewport({ scale: MAX_SIDE / Math.max(base.width, base.height) });
    const c = document.createElement("canvas");
    c.width = vp.width;
    c.height = vp.height;
    await page.render({ canvas: c, viewport: vp }).promise;
    out.push(toJpeg(c, c.width, c.height));
  }
  return out;
}

async function imagePage(file: Blob): Promise<string> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  return toJpeg(bmp, bmp.width, bmp.height);
}

export function Workspace({ lang, name, autoDemo, fresh }: { lang: Lang; name: string; autoDemo: boolean; fresh: boolean }) {
  const t = T[lang];
  const router = useRouter();
  const [pages, setPages] = useState<string[]>([]);
  const [job, setJob] = useState<Job | null>(null);
  const [reused, setReused] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [drag, setDrag] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);

  // Poll the running review (or resume this tab's last one).
  useEffect(() => {
    const id = job?.id ?? sessionStorage.getItem(KEY);
    if (!id || job?.stage === "done" || job?.stage === "error") return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      const res = await fetch(`/api/review/${id}`).catch(() => null);
      if (stop) return;
      if (res?.status === 404) { sessionStorage.removeItem(KEY); setJob(null); return; }
      if (res?.ok) setJob(await res.json());
      timer = setTimeout(tick, 1500);
    };
    timer = setTimeout(tick, job ? 1500 : 0);
    return () => { stop = true; clearTimeout(timer); };
  }, [job?.id, job?.stage]);

  // "New review" in the side panel: drop the open review and start over.
  useEffect(() => {
    if (!fresh) return;
    reset();
    router.replace("/review");
  }, [fresh]); // eslint-disable-line react-hooks/exhaustive-deps

  // Arriving from "try it on a sample contract": load the sample once, then clean the URL.
  const demoStarted = useRef(false);
  useEffect(() => {
    if (!autoDemo || demoStarted.current || sessionStorage.getItem(KEY)) return;
    demoStarted.current = true;
    router.replace("/review");
    demo();
  }, [autoDemo]); // eslint-disable-line react-hooks/exhaustive-deps

  async function add(files: Blob[], base = pages) {
    if (!files.length) return;
    setError("");
    setLoading(true);
    const next = [...base];
    try {
      for (const f of files) {
        const room = MAX_PAGES - next.length;
        if (room <= 0) { setError(t.tooMany); break; }
        if (f.type === "application/pdf") {
          try { next.push(...(await pdfPages(f, room))); } catch { setError(t.pdfFail); }
        } else if (/^image\//.test(f.type)) next.push(await imagePage(f));
      }
    } finally {
      setPages(next);
      setLoading(false);
      if (fileRef.current) fileRef.current.value = "";
      if (camRef.current) camRef.current.value = "";
    }
  }

  async function demo() {
    const blob = await fetch("/samples/rent-contract.pdf").then((r) => r.blob()).catch(() => null);
    if (blob) await add([blob], []);
  }

  async function start() {
    setError("");
    setLoading(true);
    const res = await fetch("/api/review", { method: "POST", body: JSON.stringify({ images: pages, lang }) }).catch(() => null);
    setLoading(false);
    if (!res?.ok) { setError(res?.status === 429 ? t.rate : res?.status === 503 ? t.busy : t.stageError); return; }
    const { id, reused } = await res.json();
    sessionStorage.setItem(KEY, id);
    setReused(reused);
    setJob({ id, lang, stage: "reading", pagesTotal: pages.length, pages: [], units: [], findings: [], articles: {}, summary: { pagesRead: 0, units: 0, done: 0, operative: 0, assessed: 0, incomplete: 0, highest: null } });
  }

  function reset() {
    sessionStorage.removeItem(KEY);
    setJob(null);
    setPages([]);
    setReused(false);
    setError("");
  }

  if (job) {
    const elapsed = <Elapsed key={job.id} lang={lang} running={job.stage === "reading" || job.stage === "assessing"} />;
    const status = job.stage === "reading" ? t.stageReading : job.stage === "assessing" ? t.stageAssessing(job.summary.done, job.summary.units) : job.stage === "done" ? t.stageDone : t.stageError;
    const top = (
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2.5 text-lg font-semibold" aria-live="polite">
          {(job.stage === "reading" || job.stage === "assessing") && <Loader2 size={18} className="animate-spin text-teal" aria-hidden="true" />}
          {status}
          <span className="text-sm font-normal text-slate-500">{elapsed}</span>
        </p>
        <button className="btn btn-line" onClick={reset}>{t.newReview}</button>
        {reused && <p className="w-full text-sm text-teal">{t.reused}</p>}
      </div>
    );
    if (!job.units.length) {
      return (
        <div className="mx-auto max-w-3xl pt-6">
          {top}
          {job.stage === "error" ? <p role="alert" className="slab p-5 text-rose-200">{t.stageError}</p> : (
            <div className="sheet p-6">
              <div className="flex flex-wrap justify-center gap-4">
                {(pages.length ? pages : [null]).map((p, i) => (
                  <div key={i} className="relative h-56 w-40 overflow-hidden rounded bg-paper-2 ring-1 ring-black/10">
                    {p && <img src={p} alt={`${t.page} ${i + 1}`} className="size-full object-cover opacity-80" />}
                    <span className="scanline" style={{ animationDelay: `${i * 0.3}s` }} />
                  </div>
                ))}
              </div>
              <p className="mt-6 text-center text-sm text-ink-soft">{t.readingHint}</p>
            </div>
          )}
        </div>
      );
    }
    const side = (
      <>
        {job.stage === "done" && <SaveForm lang={lang} jobId={job.id} onSaved={(id) => { sessionStorage.removeItem(KEY); router.push(`/contracts/${id}`); router.refresh(); }} />}
        {job.stage === "done" ? <Chat lang={lang} target={{ jobId: job.id }} /> : <p className="slab p-5 text-sm text-slate-400">{t.askLocked}</p>}
      </>
    );
    return <div className="pt-4"><ReviewLayout data={job} lang={lang} docLang={job.lang} pagesTotal={job.pagesTotal} top={top} side={side} /></div>;
  }

  return (
    <div className="pt-2">
      <p className="text-slate-400">{t.greeting(name)}</p>
      <h1 className="mt-1 text-4xl font-bold tracking-tight text-white sm:text-5xl">{t.stageTitle}</h1>

      <div className="mt-8 grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div
          className={`sheet ruled relative min-h-[26rem] transition-shadow ${drag ? "ring-4 ring-teal" : ""}`}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); add(Array.from(e.dataTransfer.files)); }}
        >
          <div className="flex min-h-[26rem] flex-col justify-center py-10 pe-8 ps-[4.5rem]">
            {pages.length === 0 ? (
              <div className="mx-auto max-w-md text-center">
                <FileStack size={44} strokeWidth={1.4} className="mx-auto text-ink-soft" aria-hidden="true" />
                <p className="mt-4 font-doc text-2xl font-bold">{t.dropTitle}</p>
                <p className="mt-2 text-sm leading-6 text-ink-soft">{t.dropHint}</p>
                <p className="mt-1 text-xs text-ink-soft/80">{t.addHint}</p>
                <div className="mt-7 flex flex-wrap justify-center gap-2.5">
                  <button className="btn btn-ink" onClick={() => fileRef.current?.click()} disabled={loading}><FileUp size={17} aria-hidden="true" />{t.chooseFile}</button>
                  <button className="btn border border-ink/20 text-ink hover:bg-paper-2" onClick={() => camRef.current?.click()} disabled={loading}><Camera size={17} aria-hidden="true" />{t.takePhoto}</button>
                </div>
                <button onClick={demo} disabled={loading} className="mt-6 text-sm text-teal-deep underline decoration-teal-deep/30 underline-offset-[6px] hover:decoration-teal-deep">{t.tryDemo}</button>
                {loading && <Loader2 className="mx-auto mt-5 animate-spin text-teal-deep" aria-label="…" />}
              </div>
            ) : (
              <div>
                <ol className="flex flex-wrap gap-4">
                  {pages.map((p, i) => (
                    <li key={i} className="relative">
                      <img src={p} alt={`${t.page} ${i + 1}`} className="h-44 w-32 rounded-sm object-cover shadow-md ring-1 ring-black/10" />
                      <span className="absolute bottom-1.5 start-1.5 rounded bg-ink/85 px-1.5 text-[11px] text-paper">{i + 1}</span>
                      <button onClick={() => setPages(pages.filter((_, j) => j !== i))} aria-label={t.removePage(i + 1)} className="absolute end-1.5 top-1.5 rounded-full bg-ink/85 p-1 text-paper hover:bg-rose-600"><X size={12} /></button>
                    </li>
                  ))}
                  {pages.length < MAX_PAGES && (
                    <li>
                      <button onClick={() => fileRef.current?.click()} disabled={loading} aria-label={t.chooseFile} className="grid h-44 w-32 place-items-center rounded-sm border-2 border-dashed border-ink/20 text-ink-soft hover:border-teal-deep hover:text-teal-deep">
                        {loading ? <Loader2 className="animate-spin" /> : <FileUp size={22} />}
                      </button>
                    </li>
                  )}
                </ol>
                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <button className="btn btn-ink px-7 py-3 text-base" onClick={start} disabled={loading}>{t.start}</button>
                  <span className="text-sm text-ink-soft">{pages.length} / {MAX_PAGES} {t.pages}</span>
                  <button onClick={() => setPages([])} className="text-sm text-ink-soft underline-offset-4 hover:text-rose-700 hover:underline">{t.clear}</button>
                </div>
              </div>
            )}
            {error && <p role="alert" className="mt-5 text-center text-sm text-rose-700">{error}</p>}
          </div>
          <input ref={fileRef} type="file" hidden multiple accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => add(Array.from(e.target.files ?? []))} />
          <input ref={camRef} type="file" hidden accept="image/*" capture="environment" onChange={(e) => add(Array.from(e.target.files ?? []))} />
        </div>

        <aside className="slab p-6">
          <h2 className="font-semibold text-white">{t.whatHappens}</h2>
          <ol className="mt-5 space-y-5">
            {t.steps.map(([title, body], i) => (
              <li key={title} className="flex gap-4">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-desk-3 font-doc font-bold text-teal">{i + 1}</span>
                <span>
                  <span className="block font-medium text-white">{title}</span>
                  <span className="mt-0.5 block text-sm leading-6 text-slate-400">{body}</span>
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-6 border-t border-white/[0.07] pt-5 text-xs leading-6 text-slate-500">{t.privacy}</p>
        </aside>
      </div>
    </div>
  );
}

/** Seconds since the review started; stops when it finishes. */
function Elapsed({ lang, running }: { lang: Lang; running: boolean }) {
  const [s, setS] = useState(0);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setS((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, [running]);
  return s > 0 ? <>{T[lang].readingFor(s)}</> : null;
}

function SaveForm({ lang, jobId, onSaved }: { lang: Lang; jobId: string; onSaved: (id: number) => void }) {
  const t = T[lang];
  const [title, setTitle] = useState("");
  const [endDate, setEndDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch("/api/contracts", { method: "POST", body: JSON.stringify({ jobId, title, endDate: endDate || null }) }).catch(() => null);
    setBusy(false);
    if (res?.ok) onSaved((await res.json()).id); else setErr(true);
  }
  return (
    <form onSubmit={save} className="slab space-y-4 p-5">
      <p className="font-semibold">{t.saveTitle}</p>
      <label className="block text-sm text-slate-300">{t.titleLabel}<input className="field mt-1.5" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required /></label>
      <label className="block text-sm text-slate-300">{t.endLabel}<input type="date" className="field mt-1.5 [color-scheme:dark]" value={endDate} onChange={(e) => setEndDate(e.target.value)} /></label>
      {endDate && <p className="text-xs text-med">{t.endConfirm}</p>}
      {err && <p role="alert" className="text-sm text-rose-300">{t.stageError}</p>}
      <button className="btn btn-teal w-full" disabled={busy}>{t.save}</button>
    </form>
  );
}
