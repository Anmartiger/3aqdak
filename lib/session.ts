import { cookies } from "next/headers";
import { sessionUser, type User } from "./db.ts";
import type { Lang } from "./review.ts";

export const COOKIE = "aqdak_session";

export async function currentUser(): Promise<User | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return null;
  // Reviews work without a database; only accounts and saving need one.
  return sessionUser(token).catch((e) => { console.error("session lookup failed", e.message); return null; });
}

export async function currentLang(): Promise<Lang> {
  return (await cookies()).get("lang")?.value === "en" ? "en" : "ar";
}
