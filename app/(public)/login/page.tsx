import { redirect } from "next/navigation";
import { currentLang, currentUser } from "@/lib/session.ts";
import { LoginForm } from "@/components/login-form.tsx";
import { HeroFilm } from "@/components/hero-film.tsx";

export const dynamic = "force-dynamic";

export default async function Login({ searchParams }: { searchParams: Promise<{ mode?: string; next?: string }> }) {
  const [lang, user, sp] = await Promise.all([currentLang(), currentUser(), searchParams]);
  const next = sp.next?.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "/review";
  if (user) redirect(next);
  return (
    <div className="grid items-center gap-12 pt-6 pb-10 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:gap-20 lg:pt-12">
      <LoginForm lang={lang} initialMode={sp.mode === "signup" ? "signup" : "login"} next={next} />
      <div className="hidden lg:block"><HeroFilm lang={lang} /></div>
    </div>
  );
}
