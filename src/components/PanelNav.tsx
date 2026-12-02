"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/panel", label: "Pulpit", icon: "🏠" },
  { href: "/panel/nowa", label: "Nowa kolorowanka", icon: "✨" },
  { href: "/panel/pakiety", label: "Okazje i pakiety", icon: "📅" },
  { href: "/panel/booki", label: "Activity book", icon: "🧩" },
  { href: "/panel/zdjecia", label: "Z Twoich zdjęć", icon: "📸" },
  { href: "/panel/projekty", label: "Projekty", icon: "📚" },
  { href: "/panel/galeria", label: "Galeria prac", icon: "🖼️" },
  { href: "/panel/dzieci", label: "Dzieci", icon: "🧒" },
  { href: "/panel/style", label: "Style", icon: "🎨" },
  { href: "/panel/portfel", label: "Portfel", icon: "👛" },
  { href: "/panel/ustawienia", label: "Ustawienia", icon: "⚙️" },
];

export default function PanelNav({ isAdmin = false }: { isAdmin?: boolean }) {
  const path = usePathname();
  const items = isAdmin ? [...ITEMS, { href: "/panel/admin", label: "Superadmin", icon: "📊" }] : ITEMS;
  return (
    <nav className="flex gap-1 overflow-x-auto md:flex-col">
      {items.map((it) => {
        const active = it.href === "/panel" ? path === "/panel" : path.startsWith(it.href);
        return (
          <Link
            key={it.href}
            href={it.href}
            className={`flex shrink-0 items-center gap-3 rounded-2xl px-4 py-2.5 font-bold transition ${
              active ? "bg-grape text-white" : "text-ink hover:bg-grape-soft"
            }`}
          >
            <span>{it.icon}</span>
            {it.label}
          </Link>
        );
      })}
    </nav>
  );
}
