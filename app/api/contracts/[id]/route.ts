import { currentUser } from "@/lib/session.ts";
import { deleteContract, setEndDate, validDate } from "@/lib/db.ts";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const endDate = body?.endDate || null;
  if (!validDate(endDate)) return Response.json({ error: "date" }, { status: 400 });
  return (await setEndDate(user.id, Number((await params).id), endDate)) ? Response.json({ ok: true }) : Response.json({ error: "not found" }, { status: 404 });
}

export async function DELETE(_: Request, { params }: Ctx) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  return (await deleteContract(user.id, Number((await params).id))) ? Response.json({ ok: true }) : Response.json({ error: "not found" }, { status: 404 });
}
