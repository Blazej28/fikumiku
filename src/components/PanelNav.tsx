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

export default function PanelNav({ isAdmin = false }: { isAdmin?: boolean }) {
  const path = usePathname();
  const groups = isAdmin
    ? GROUPS.map((g) => (g.title === "Konto" ? { ...g, items: [...g.items, { href: "/panel/admin", label: "Superadmin", icon: "chart" as const }] } : g))
    : GROUPS;
  return (
    <nav aria-label="Panel" className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:flex-col md:gap-3 md:overflow-visible md:px-0 md:pb-0">
      {groups.map((g) => (
        <div key={g.title} className="contents md:flex md:flex-col md:gap-1">
          <p className="eyebrow hidden px-3 pb-1 md:block">{g.title}</p>
          {g.items.map((it) => {
            const active = it.href === "/panel" ? path === "/panel" : path.startsWith(it.href);
            return (
              <Link
                key={it.href}
                href={it.href}
                aria-current={active ? "page" : undefined}
                className={`group flex shrink-0 items-center gap-3 rounded-2xl px-3 py-1.5 text-[0.95rem] md:py-1 font-bold transition duration-200 ${
                  active
                    ? "text-white shadow-[var(--shadow-glow-grape)]"
                    : "border border-line/70 bg-paper/70 text-ink/80 hover:bg-grape-soft/70 hover:text-ink md:border-transparent md:bg-transparent"
                }`}
                style={active ? { background: "linear-gradient(135deg, #8f72ff 0%, #6e4ff5 100%)" } : undefined}
              >
                <span
                  className={`grid h-8 w-8 md:h-7 md:w-7 place-items-center rounded-[0.7rem] transition duration-300 ease-[var(--ease-spring)] group-hover:-rotate-6 group-hover:scale-110 ${
                    active ? "bg-white/20" : "bg-cream-deep/70 text-grape group-hover:bg-white"
                  }`}
                >
                  <Icon name={it.icon} size={18} />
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
