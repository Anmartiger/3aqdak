import { startReview, activeJobs } from "@/lib/review.ts";
import { currentUser } from "@/lib/session.ts";

export const dynamic = "force-dynamic";

const IMAGE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const MAX_IMAGE = 6_000_000; // characters of base64 per page
const PER_HOUR = 12;
const hits = new Map<string, number[]>(); // ponytail: in-memory per-user limit; move to the DB if running several VMs

// {images: dataURL[], lang} -> the job (poll GET /api/review/:id). Pages are rendered to JPEG in the browser.
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const images: unknown = body?.images;
  const lang = body?.lang === "en" ? "en" : "ar";
  if (!Array.isArray(images) || images.length < 1 || images.length > 8 || !images.every((i) => typeof i === "string" && i.length < MAX_IMAGE && IMAGE.test(i)))
    return Response.json({ error: "bad pages" }, { status: 400 });

  const key = String(user.id);
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < 3_600_000);
  if (recent.length >= PER_HOUR) return Response.json({ error: "rate" }, { status: 429 });
  if (activeJobs() >= 3) return Response.json({ error: "busy" }, { status: 503 });

  const { job, reused } = startReview(images as string[], lang, user.id);
  if (!reused) hits.set(key, [...recent, now]);
  return Response.json({ id: job.id, reused });
}
