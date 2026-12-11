import { currentUser } from "@/lib/session.ts";
import { saveContract, validDate } from "@/lib/db.ts";
import { getJob } from "@/lib/review.ts";

// Explicit save of a finished review: its text and result, never the photos.
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const job = typeof body?.jobId === "string" ? getJob(body.jobId, user.id) : null;
  if (!job || job.stage !== "done") return Response.json({ error: "not found" }, { status: 404 });
  const title = typeof body.title === "string" && body.title.trim() ? body.title.trim().slice(0, 120) : "—";
  const endDate = body.endDate || null;
  if (!validDate(endDate)) return Response.json({ error: "date" }, { status: 400 });
  const { lang, law, pages, units, findings, articles } = job;
  const id = await saveContract(user.id, title, endDate, { lang, law, pages, units, findings, articles });
  return Response.json({ id });
}
