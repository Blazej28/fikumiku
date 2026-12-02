import Link from "next/link";
import Logo from "@/components/Logo";
import PanelNav, { AccountLinks } from "@/components/PanelNav";
import CreditsBadge from "@/components/CreditsBadge";
import Fiku from "@/components/Fiku";
import Icon from "@/components/Icon";
import { getStore, requireUser } from "@/lib/auth";

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
}

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const isAdmin = await (await getStore(user)).isAdmin().catch(() => false);
  return (
    <div className="mx-auto grid min-h-dvh max-w-[90rem] gap-6 px-4 py-4 md:grid-cols-[17.5rem_minmax(0,1fr)] md:gap-10 md:px-6 md:py-4 lg:gap-12">
      <aside className="min-w-0 md:sticky md:top-4 md:h-[calc(100dvh-2rem)]">
        <div className="flex h-full flex-col gap-4 md:gap-3.5 md:overflow-y-auto md:[scrollbar-width:none] short:gap-2.5 md:rounded-[2rem] md:border md:border-white md:bg-white/60 md:p-5 short:p-4 md:shadow-[var(--shadow-soft)] md:backdrop-blur-md">
          <div className="flex items-center justify-between gap-3 md:justify-center">
            <Logo href="/panel" className="h-16 md:h-[5.5rem] short:h-16 tiny:h-12" />
            <Link href="/dziecko" className="btn-primary px-4 py-2 text-sm md:hidden">
              <Icon name="mic" size={16} strokeWidth={2.2} /> Tryb dziecka
            </Link>
          </div>

          <PanelNav isAdmin={isAdmin} />
          <CreditsBadge isAdmin={isAdmin} />

          <div className="mt-auto hidden flex-col gap-2.5 md:flex">
            <Link
              href="/dziecko"
              className="group relative isolate flex items-center gap-3 overflow-hidden rounded-2xl py-2 pl-3.5 pr-2 text-white shadow-[var(--shadow-glow-grape)] transition duration-300 hover:-translate-y-0.5"
              style={{ background: "linear-gradient(135deg, #9a7dff 0%, #7c5cff 45%, #5b3fe0 100%)" }}
            >
              <span aria-hidden className="absolute -right-6 -top-8 -z-10 h-20 w-20 rounded-full bg-white/15" />
              <span className="min-w-0 flex-1">
                <span className="block font-display text-base font-bold leading-tight">Tryb dziecka</span>
                <span className="block text-xs text-white/80 tiny:hidden">Mówi, a Fiku rysuje</span>
              </span>
              <span className="-my-1 transition duration-300 group-hover:-translate-y-0.5 group-hover:rotate-3">
                <Fiku size={30} />
              </span>
            </Link>

            <div className="rounded-2xl border border-line/70 bg-paper/80 p-2">
              <div className="flex items-center gap-2.5 short:hidden">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-orange to-berry text-xs font-black text-white">
                  {initials(user.name)}
                </span>
                <div className="min-w-0 flex-1 text-sm leading-tight">
                  <p className="truncate font-bold">{user.name}</p>
                  <p className="truncate text-xs text-muted">{user.email}</p>
                </div>
              </div>
              <div className="mt-1.5 flex items-center gap-1 border-t border-line/60 pt-1.5 short:mt-0 short:border-0 short:pt-0">
                <span title={`${user.name} · ${user.email}`} className="hidden h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-orange to-berry text-[0.7rem] font-black text-white short:grid">
                  {initials(user.name)}
                </span>
                <AccountLinks isAdmin={isAdmin} />
                <form action="/api/auth/logout" method="post" className="flex flex-1">
                  <button className="grid h-9 flex-1 place-items-center rounded-xl text-muted transition hover:bg-berry/10 hover:text-berry" title="Wyloguj" aria-label="Wyloguj">
                    <Icon name="logout" size={18} />
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      </aside>
      <main className="rise-in min-w-0 pb-16 md:pt-2">{children}</main>
    </div>
  );
}
