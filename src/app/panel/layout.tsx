import Link from "next/link";
import Logo from "@/components/Logo";
import PanelNav from "@/components/PanelNav";
import CreditsBadge from "@/components/CreditsBadge";
import { getStore, requireUser } from "@/lib/auth";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const isAdmin = await (await getStore(user)).isAdmin().catch(() => false);
  return (
    <div className="mx-auto grid min-h-dvh max-w-7xl gap-6 px-4 py-4 md:grid-cols-[240px_1fr] md:px-6">
      <aside className="md:sticky md:top-4 md:h-[calc(100dvh-2rem)] flex flex-col gap-5">
        <div className="flex items-center justify-between">
          <Logo href="/panel" />
        </div>
        <PanelNav isAdmin={isAdmin} />
        <CreditsBadge isAdmin={isAdmin} />
        <Link href="/dziecko" className="btn-primary">🎙️ Tryb dziecka</Link>
        <div className="mt-auto hidden text-sm text-muted md:block">
          <p className="font-bold text-ink">{user.name}</p>
          <p className="truncate">{user.email}</p>
          <form action="/api/auth/logout" method="post">
            <button className="mt-2 underline">Wyloguj</button>
          </form>
        </div>
      </aside>
      <main className="min-w-0 pb-16">{children}</main>
    </div>
  );
}
