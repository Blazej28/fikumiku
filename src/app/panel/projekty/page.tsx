import Link from "next/link";
import ProjectCard from "@/components/ProjectCard";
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

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-black">Projekty</h1>
        <div className="flex flex-wrap gap-2">
          <Link href="/panel/booki" className="btn-soft">+ Activity book</Link>
          <Link href="/panel/nowa" className="btn-primary">+ Nowa kolorowanka</Link>
        </div>
      </div>

      <div className="flex flex-wrap gap-x-6 border-b border-line">
        {tabs.map((t) => (
          <Link key={t.id} href={t.href} className={`-mb-px flex items-center gap-2 border-b-2 px-1 pb-3 font-bold ${tab === t.id ? "border-grape text-grape" : "border-transparent text-muted"}`}>
            {t.label}
            <span className={`rounded-full px-2 text-xs ${tab === t.id ? "bg-grape-soft" : "bg-line"}`}>{t.count}</span>
          </Link>
        ))}
      </div>

      {kids.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <Link href={base.slice(0, -1)} className={`rounded-full border-2 px-4 py-1.5 text-sm font-bold ${!sp.dziecko ? "border-grape text-grape" : "border-line"}`}>
            Wszystkie <span className="opacity-60">{inTab.length}</span>
          </Link>
          {kids.map((k) => (
            <Link key={k.id} href={`${base}dziecko=${k.id}`} className={`rounded-full border-2 px-4 py-1.5 text-sm font-bold ${sp.dziecko === k.id ? "border-grape text-grape" : "border-line"}`}>
              {k.avatar} {k.name} <span className="opacity-60">{inTab.filter((p) => p.kid_id === k.id).length}</span>
            </Link>
          ))}
        </div>
      )}

      {list.length ? (
        <div className="grid gap-3 lg:grid-cols-2">
          {list.map((p) => <ProjectCard key={p.id} p={p} kid={kids.find((k) => k.id === p.kid_id)} />)}
        </div>
      ) : (
        <div className="card p-10 text-center text-muted">
          Tu jeszcze nic nie ma.
          {tab === "book" && <p className="mt-3"><Link href="/panel/booki" className="btn-primary">🧩 Utwórz pierwszy activity book</Link></p>}
        </div>
      )}
    </div>
  );
}
