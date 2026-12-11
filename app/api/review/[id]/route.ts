import { getJob, publicJob } from "@/lib/review.ts";
import { currentUser } from "@/lib/session.ts";

export const dynamic = "force-dynamic";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  const job = getJob((await params).id, user.id);
  return job ? Response.json(publicJob(job)) : Response.json({ error: "expired" }, { status: 404 });
}
