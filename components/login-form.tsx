"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { T } from "@/lib/i18n.ts";
import type { Lang } from "@/lib/review.ts";

export function LoginForm({ lang, initialMode, next }: { lang: Lang; initialMode: "login" | "signup"; next: string }) {
  const t = T[lang];
  const router = useRouter();
  const [mode, setMode] = useState(initialMode);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await fetch("/api/auth", { method: "POST", body: JSON.stringify({ action: mode, username, password }) }).catch(() => null);
    if (res?.ok) { router.push(next); router.refresh(); return; }
    setBusy(false);
    const key = (await res?.json().catch(() => null))?.error as "badLogin" | "taken" | "weak" | undefined;
    setError(key ? t[key] : t.stageError);
  }
  return (
    <form onSubmit={submit} className="sheet ruled w-full py-10 pe-8 ps-[4.5rem]">
      <h1 className="font-doc text-3xl font-bold">{mode === "login" ? t.login : t.signup}</h1>
      <p className="mt-2 text-sm leading-6 text-ink-soft">{mode === "login" ? t.loginLead : t.signupLead}</p>
      <label className="mt-7 block text-sm font-medium">{t.username}<input className="field field-paper mt-1.5" dir="ltr" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required minLength={3} maxLength={40} autoFocus /></label>
      <label className="mt-4 block text-sm font-medium">{t.password}<input className="field field-paper mt-1.5" dir="ltr" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} /></label>
      {error && <p role="alert" className="mt-4 text-sm text-rose-700">{error}</p>}
      <button className="btn btn-ink mt-7 w-full py-3" disabled={busy}>{mode === "login" ? t.login : t.signup}</button>
      <button type="button" className="mt-4 w-full text-center text-sm text-teal-deep underline-offset-4 hover:underline" onClick={() => { setMode(mode === "login" ? "signup" : "login"); setError(""); }}>
        {mode === "login" ? t.noAccount : t.haveAccount}
      </button>
    </form>
  );
}
