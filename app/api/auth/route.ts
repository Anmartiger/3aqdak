import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createSession, endSession, login, signup, SESSION_DAYS } from "@/lib/db.ts";
import { COOKIE } from "@/lib/session.ts";

// {action: "login" | "signup" | "logout", username, password}. Errors are i18n keys.
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  if (body.action === "logout") {
    const token = (await cookies()).get(COOKIE)?.value;
    if (token) await endSession(token);
    const res = NextResponse.json({ ok: true });
    res.cookies.delete(COOKIE);
    return res;
  }
  const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!/^[\p{L}\p{N}._-]{3,40}$/u.test(username) || password.length < 8 || password.length > 200) return NextResponse.json({ error: "weak" }, { status: 400 });
  const user = body.action === "signup" ? await signup(username, password) : await login(username, password);
  if (!user) return NextResponse.json({ error: body.action === "signup" ? "taken" : "badLogin" }, { status: body.action === "signup" ? 409 : 401 });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, await createSession(user.id), {
    httpOnly: true, sameSite: "lax", path: "/", secure: process.env.NODE_ENV === "production", maxAge: SESSION_DAYS * 86_400,
  });
  return res;
}
