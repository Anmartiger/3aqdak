import { notFound, redirect } from "next/navigation";
import { currentLang, currentUser } from "@/lib/session.ts";
import { getContract } from "@/lib/db.ts";
import { summary } from "@/lib/review.ts";
import { T } from "@/lib/i18n.ts";
import { ReviewLayout } from "@/components/review-view.tsx";
import { Chat } from "@/components/chat.tsx";
import { ContractActions } from "@/components/contract-actions.tsx";

export const dynamic = "force-dynamic";

// Reopens a saved review from its stored text and result: no new image analysis.
export default async function SavedContract({ params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  const id = Number((await params).id);
  if (!user) redirect(`/login?next=/contracts/${id}`);
  const c = Number.isInteger(id) ? await getContract(user.id, id) : null;
  if (!c) notFound();
  const lang = await currentLang();
  const t = T[lang];
  const data = { ...c.review, summary: summary(c.review) };
  const top = (
    <div className="mb-5">
      <h1 className="text-3xl font-bold text-white">{c.title}</h1>
      <p className="mt-1 text-sm text-slate-400">{t.savedOn(c.createdAt.slice(0, 10))}</p>
    </div>
  );
  const side = (
    <>
      <ContractActions lang={lang} id={c.id} endDate={c.endDate} />
      <Chat lang={lang} target={{ contractId: c.id }} />
    </>
  );
  return <div className="pt-4"><ReviewLayout data={data} lang={lang} docLang={c.review.lang} pagesTotal={c.review.pages.length} top={top} side={side} /></div>;
}
