"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon, { type IconName } from "./Icon";

type Item = { href: string; label: string; icon: IconName };

const GROUPS: { title: string; items: Item[] }[] = [
  {
    title: "Twórz",
    items: [
      { href: "/panel", label: "Pulpit", icon: "home" },
      { href: "/panel/nowa", label: "Nowa kolorowanka", icon: "sparkles" },
      { href: "/panel/bajka", label: "Bajka", icon: "book" },
      { href: "/panel/pakiety", label: "Okazje i pakiety", icon: "star" },
      { href: "/panel/booki", label: "Activity book", icon: "puzzle" },
      { href: "/panel/zdjecia", label: "Z Twoich zdjęć", icon: "camera" },
    ],
  },
  {
    title: "Biblioteka",
    items: [
      { href: "/panel/projekty", label: "Projekty", icon: "books" },
      { href: "/panel/galeria", label: "Galeria prac", icon: "image" },
      { href: "/panel/dzieci", label: "Dzieci", icon: "smile" },
      { href: "/panel/style", label: "Style", icon: "palette" },
    ],
  },
  {
    title: "Konto",
    items: [
      { href: "/panel/piornik", label: "Piórnik", icon: "pencil" },
      { href: "/panel/ustawienia", label: "Ustawienia", icon: "settings" },
    ],
  },
];

function isActive(path: string, href: string) {
  return href === "/panel" ? path === "/panel" : path.startsWith(href);
}

function accountItems(isAdmin: boolean): Item[] {
  const items = GROUPS.find((g) => g.title === "Konto")!.items;
  return isAdmin ? [...items, { href: "/panel/admin", label: "Superadmin", icon: "chart" }] : items;
}

export default function PanelNav({ isAdmin = false }: { isAdmin?: boolean }) {
  const path = usePathname();
  const groups = GROUPS.map((g) => (g.title === "Konto" ? { ...g, items: accountItems(isAdmin) } : g));
  return (
    <nav aria-label="Panel" className={`-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:flex-col md:gap-2.5 md:overflow-visible md:px-0 md:pb-0 short:gap-1.5`}>
      {groups.map((g) => (
        // On computers the account links live in the account card at the bottom of the sidebar.
        <div key={g.title} className={g.title === "Konto" ? "contents md:hidden" : "contents md:flex md:flex-col md:gap-px"}>
          <p className={`eyebrow hidden px-3 pb-0.5 text-[0.65rem] md:block short:hidden`}>{g.title}</p>
          {g.items.map((it) => {
            const active = isActive(path, it.href);
            return (
              <Link
                key={it.href}
                href={it.href}
                aria-current={active ? "page" : undefined}
                className={`group flex shrink-0 items-center gap-3 rounded-2xl px-3 py-1.5 text-[0.95rem] font-bold transition duration-200 md:rounded-xl md:border-0 md:px-2.5 md:py-[0.3rem] md:text-[0.9rem] short:py-[0.2rem] ${
                  active
                    ? "text-white shadow-[var(--shadow-glow-grape)]"
                    : "border border-line/70 bg-paper/70 text-ink/80 hover:bg-grape-soft/70 hover:text-ink md:border-transparent md:bg-transparent"
                }`}
                style={active ? { background: "linear-gradient(135deg, #8f72ff 0%, #6e4ff5 100%)" } : undefined}
              >
                <span
                  className={`grid h-8 w-8 place-items-center rounded-[0.7rem] transition duration-300 ease-[var(--ease-spring)] group-hover:-rotate-6 group-hover:scale-110 md:h-[1.6rem] md:w-[1.6rem] md:rounded-lg ${
                    active ? "bg-white/20" : "bg-cream-deep/70 text-grape group-hover:bg-white"
                  }`}
                >
                  <Icon name={it.icon} size={16} />
                </span>
                {it.label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

/** Compact account links (wallet, settings, admin) as icon buttons for the sidebar's account card. */
export function AccountLinks({ isAdmin = false }: { isAdmin?: boolean }) {
  const path = usePathname();
  return (
    <>
      {accountItems(isAdmin).map((it) => {
        const active = isActive(path, it.href);
        return (
          <Link
            key={it.href}
            href={it.href}
            title={it.label}
            aria-label={it.label}
            aria-current={active ? "page" : undefined}
            className={`grid h-9 flex-1 place-items-center rounded-xl transition ${active ? "bg-grape text-white shadow-[var(--shadow-glow-grape)]" : "text-muted hover:bg-grape-soft hover:text-grape"}`}
          >
            <Icon name={it.icon} size={18} />
          </Link>
        );
      })}
    </>
  );
}
