import Link from "next/link";
import { redirect } from "next/navigation";
import { currentLang, currentUser } from "@/lib/session.ts";
import { listContracts } from "@/lib/db.ts";
import { T } from "@/lib/i18n.ts";

export const dynamic = "force-dynamic";

const daysLeft = (end: string) => Math.ceil((Date.parse(end) - Date.parse(new Date().toISOString().slice(0, 10))) / 86_400_000);

export default async function Contracts() {
  const user = await currentUser();
  if (!user) redirect("/login?next=/contracts");
  const lang = await currentLang();
  const t = T[lang];
  const rows = await listContracts(user.id);
  const due = rows.filter((r) => r.endDate && Math.abs(daysLeft(r.endDate)) <= 30).length;
  return (
    <div className="mx-auto max-w-3xl pt-10">
      <h1 className="text-4xl font-bold text-white">{t.myContracts}</h1>
      {due > 0 && (
        <p role="status" className="mt-6 flex items-center gap-3 rounded-2xl bg-med/10 px-5 py-4 text-med ring-1 ring-med/25">
          <span className="size-2.5 rounded-full bg-med" aria-hidden="true" />{t.dueBanner(due)}
        </p>
      )}
      {rows.length === 0 ? (
        <div className="mt-10 rounded-2xl border-2 border-dashed border-white/10 p-10 text-center">
          <p className="text-slate-300">{t.emptyContracts}</p>
          <Link href="/" className="btn btn-teal mt-5">{t.review}</Link>
        </div>
      ) : (
        <ul className="mt-8 space-y-4">
          {rows.map((r) => {
            const d = r.endDate ? daysLeft(r.endDate) : null;
            return (
              <li key={r.id}>
                <Link href={`/contracts/${r.id}`} className="sheet group flex items-center gap-5 px-6 py-5 transition-transform hover:-translate-y-0.5">
                  <span className={`h-12 w-1.5 shrink-0 rounded-full ${d === null ? "bg-paper-2" : d < 0 ? "bg-hi" : d <= 30 ? "bg-med" : "bg-low"}`} aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-doc text-xl font-semibold">{r.title}</span>
                    <span className={`mt-0.5 block text-sm ${d === null || d > 30 ? "text-ink-soft" : d < 0 ? "text-rose-700" : "text-amber-700"}`}>
                      {d === null ? t.noEnd : d < 0 ? t.ended(r.endDate!) : d <= 30 ? t.endsIn(d) : t.ends(r.endDate!)}
                    </span>
                  </span>
                  <span className="text-xs text-ink-soft">{t.savedOn(r.createdAt.slice(0, 10))}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
