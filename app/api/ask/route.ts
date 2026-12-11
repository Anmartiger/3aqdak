import { currentUser } from "@/lib/session.ts";
import { getContract } from "@/lib/db.ts";
import { getJob, type Review } from "@/lib/review.ts";
import { buildAsk, parseAnswer, type Turn } from "@/lib/ask.ts";
import { LOCAL, stream } from "@/lib/llm.ts";

export const dynamic = "force-dynamic";

// {jobId | contractId, question, history} -> NDJSON {t:"token",v} … {t:"done",text,sources,lang} | {t:"error"}.
// The conversation is temporary: the client keeps it, nothing is stored.
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const question = typeof body?.question === "string" ? body.question.trim().slice(0, 1000) : "";
  if (!question) return Response.json({ error: "empty" }, { status: 400 });
  const history: Turn[] = (Array.isArray(body?.history) ? body.history : [])
    .filter((t: any) => (t?.role === "user" || t?.role === "assistant") && typeof t.content === "string")
    .slice(-6).map((t: Turn) => ({ role: t.role, content: t.content.slice(0, 2000) }));

  const user = await currentUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  let review: Review | null = null;
  if (Number.isInteger(body?.contractId)) {
    review = (await getContract(user.id, body.contractId))?.review ?? null;
  } else if (typeof body?.jobId === "string") {
    const job = getJob(body.jobId, user.id);
    review = job?.stage === "done" ? job : null;
  }
  if (!review) return Response.json({ error: "not found" }, { status: 404 });

  const { lang, messages, allowed } = buildAsk(review, question, history);
  const enc = new TextEncoder();
  const line = (o: unknown) => enc.encode(JSON.stringify(o) + "\n");
  return new Response(new ReadableStream({
    async start(ctrl) {
      let full = "";
      try {
        for await (const tok of stream(LOCAL, messages, req.signal)) {
          full += tok;
          ctrl.enqueue(line({ t: "token", v: tok }));
        }
        ctrl.enqueue(line({ t: "done", lang, ...parseAnswer(full, allowed) }));
      } catch (e) {
        if (!req.signal.aborted) { console.error("ask failed", e); ctrl.enqueue(line({ t: "error" })); }
      } finally {
        try { ctrl.close(); } catch {}
      }
    },
  }), { headers: { "content-type": "application/x-ndjson", "cache-control": "no-store" } });
}
