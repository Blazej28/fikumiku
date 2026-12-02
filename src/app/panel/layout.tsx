import Link from "next/link";
import Logo from "@/components/Logo";
import PanelNav from "@/components/PanelNav";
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
    <div className="mx-auto grid min-h-dvh max-w-[90rem] gap-6 px-4 py-4 md:grid-cols-[17.5rem_minmax(0,1fr)] md:gap-10 md:px-6 md:py-6 lg:gap-12">
      <aside className="min-w-0 md:sticky md:top-6 md:h-[calc(100dvh-3rem)]">
        <div className="flex h-full flex-col gap-4 md:gap-5 md:overflow-y-auto md:[scrollbar-width:thin] md:rounded-[2rem] md:border md:border-white md:bg-white/60 md:p-5 md:shadow-[var(--shadow-soft)] md:backdrop-blur-md">
          <div className="flex items-center justify-between gap-3 md:justify-center md:pt-1">
            <Logo href="/panel" className="h-16 md:h-24" />
            <Link href="/dziecko" className="btn-primary px-4 py-2 text-sm md:hidden">
              <Icon name="mic" size={16} strokeWidth={2.2} /> Tryb dziecka
            </Link>
          </div>

          <PanelNav isAdmin={isAdmin} />
          <CreditsBadge isAdmin={isAdmin} />

          <div className="mt-auto hidden flex-col gap-4 md:flex">
            <Link
              href="/dziecko"
              className="group relative isolate overflow-hidden rounded-3xl p-4 pr-20 text-white shadow-[var(--shadow-glow-grape)] transition duration-300 hover:-translate-y-0.5"
              style={{ background: "linear-gradient(135deg, #9a7dff 0%, #7c5cff 45%, #5b3fe0 100%)" }}
            >
              <span aria-hidden className="absolute -right-6 -top-8 -z-10 h-28 w-28 rounded-full bg-white/15" />
              <span aria-hidden className="absolute -bottom-10 right-6 -z-10 h-20 w-20 rounded-full bg-orange/40" />
              <span className="eyebrow text-white/70">Dla dziecka</span>
              <p className="mt-1 font-display text-lg font-bold leading-tight">Tryb dziecka</p>
              <p className="mt-0.5 text-xs text-white/80">Mówi, a Fiku rysuje</p>
              <span className="absolute bottom-1 right-2 transition duration-300 group-hover:-translate-y-1 group-hover:rotate-3">
                <Fiku size={52} />
              </span>
            </Link>

            <div className="flex items-center gap-3 rounded-2xl border border-line/70 bg-paper/80 p-2.5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-orange to-berry text-sm font-black text-white">
                {initials(user.name)}
              </span>
              <div className="min-w-0 flex-1 text-sm leading-tight">
                <p className="truncate font-bold">{user.name}</p>
                <p className="truncate text-xs text-muted">{user.email}</p>
              </div>
              <form action="/api/auth/logout" method="post">
                <button className="grid h-9 w-9 place-items-center rounded-full text-muted transition hover:bg-cream hover:text-berry" title="Wyloguj" aria-label="Wyloguj">
                  <Icon name="logout" size={18} />
                </button>
              </form>
            </div>
          </div>
        </div>
      </aside>
      <main className="rise-in min-w-0 pb-16 md:pt-2">{children}</main>
    </div>
  );
}
