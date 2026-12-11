import { currentLang, currentUser } from "@/lib/session.ts";
import { Workspace } from "@/components/workspace.tsx";

export const dynamic = "force-dynamic";

export default async function ReviewPage({ searchParams }: { searchParams: Promise<{ demo?: string; new?: string }> }) {
  const [lang, user, sp] = await Promise.all([currentLang(), currentUser(), searchParams]);
  return <Workspace lang={lang} name={user?.username ?? ""} autoDemo={sp.demo === "1"} fresh={sp.new === "1"} />;
}
