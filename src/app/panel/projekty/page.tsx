import Link from "next/link";
import ProjectCard from "@/components/ProjectCard";
import EmptyState from "@/components/EmptyState";
import Icon from "@/components/Icon";
import { getStore, requireUser } from "@/lib/auth";

export default async function Projects({ searchParams }: { searchParams: Promise<{ dziecko?: string; zrodlo?: string }> }) {
  const sp = await searchParams;
  const store = await getStore(await requireUser());
  const [kids, all] = await Promise.all([store.listKids(), store.listProjects()]);
  const tab = sp.zrodlo === "dzieci" ? "kid" : sp.zrodlo === "zdjecia" ? "mail" : sp.zrodlo === "booki" ? "book" : "panel";
  const inTab = all.filter((p) => p.source === tab);
  const list = sp.dziecko ? inTab.filter((p) => p.kid_id === sp.dziecko) : inTab;

  const tabs = [
    { id: "panel", label: "Książeczki", href: "/panel/projekty", count: all.filter((p) => p.source === "panel").length },
    { id: "kid", label: "Od dzieci", href: "/panel/projekty?zrodlo=dzieci", count: all.filter((p) => p.source === "kid").length },
    { id: "mail", label: "Ze zdjęć", href: "/panel/projekty?zrodlo=zdjecia", count: all.filter((p) => p.source === "mail").length },
    { id: "book", label: "Activity booki", href: "/panel/projekty?zrodlo=booki", count: all.filter((p) => p.source === "book").length },
  ];
  const base = tab === "kid" ? "/panel/projekty?zrodlo=dzieci&" : tab === "mail" ? "/panel/projekty?zrodlo=zdjecia&" : tab === "book" ? "/panel/projekty?zrodlo=booki&" : "/panel/projekty?";

  const empty = {
    panel: { title: "Tu będą Twoje książeczki", text: "Wymyśl temat, a Fiku narysuje całą książeczkę do druku." },
    kid: { title: "Dzieci jeszcze nic nie narysowały", text: "Włącz Tryb dziecka: dziecko mówi, a Fiku rysuje. Gotowe kolorowanki trafią tutaj.", href: "/dziecko", cta: "Tryb dziecka", icon: "mic" as const },
    book: { title: "Jeszcze nie masz activity booków", text: "Łamigłówki, szlaczki i nauka pisania z polskimi literami, gotowe do druku.", href: "/panel/booki", cta: "Utwórz activity book", icon: "puzzle" as const },
    mail: { title: "Brak kolorowanek ze zdjęć", text: "Wgraj zdjęcie albo wyślij je mailem, a Fiku zamieni je w kontury do kolorowania.", href: "/panel/zdjecia", cta: "Wgraj zdjęcie", icon: "camera" as const },
  }[tab];

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Biblioteka</p>
          <h1 className="mt-1 text-4xl font-semibold sm:text-[2.75rem]">Projekty</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/panel/booki" className="btn-soft px-5 py-3"><Icon name="puzzle" size={18} /> Activity book</Link>
          <Link href="/panel/nowa" className="btn-primary px-6 py-3"><Icon name="plus" size={18} strokeWidth={2.4} /> Nowa kolorowanka</Link>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-3">
        <nav aria-label="Rodzaj projektów" className="flex max-w-full gap-1 overflow-x-auto rounded-full border border-line/80 bg-paper/80 p-1 shadow-[var(--shadow-soft)] [scrollbar-width:none]">
          {tabs.map((t) => (
            <Link
              key={t.id}
              href={t.href}
              aria-current={tab === t.id ? "page" : undefined}
              className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition ${tab === t.id ? "bg-ink text-white shadow-sm" : "text-muted hover:bg-cream hover:text-ink"}`}
            >
              {t.label}
              <span className={`min-w-5 rounded-full px-1.5 text-center text-xs ${tab === t.id ? "bg-white/20" : "bg-cream-deep"}`}>{t.count}</span>
            </Link>
          ))}
        </nav>
      </div>

      {kids.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <Link href={base.slice(0, -1)} className={`chip border px-3.5 py-1.5 text-sm transition ${!sp.dziecko ? "border-grape bg-grape-soft text-grape" : "border-line bg-paper hover:border-grape/40"}`}>
            Wszystkie <span className="opacity-60">{inTab.length}</span>
          </Link>
          {kids.map((k) => (
            <Link key={k.id} href={`${base}dziecko=${k.id}`} className={`chip border px-3.5 py-1.5 text-sm transition ${sp.dziecko === k.id ? "border-grape bg-grape-soft text-grape" : "border-line bg-paper hover:border-grape/40"}`}>
              {k.avatar} {k.name} <span className="opacity-60">{inTab.filter((p) => p.kid_id === k.id).length}</span>
            </Link>
          ))}
        </div>
      )}

      {list.length ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-3 2xl:grid-cols-4">
          {list.map((p) => <ProjectCard key={p.id} p={p} kid={kids.find((k) => k.id === p.kid_id)} />)}
        </div>
      ) : (
        <EmptyState {...empty} />
      )}
    </div>
  );
}
