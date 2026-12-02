import Link from "next/link";
import Fiku from "@/components/Fiku";
import ProjectCard from "@/components/ProjectCard";
import { getStore, requireUser } from "@/lib/auth";
import { imageProviderReady } from "@/lib/config";
import { STYLES } from "@/lib/styles";

export default async function Dashboard() {
  const user = await requireUser();
  const store = await getStore(user);
  const [kids, projects] = await Promise.all([store.listKids(), store.listProjects({ limit: 4 })]);

  const tiles = [
    { href: "/panel/nowa", icon: "✨", title: "Nowa kolorowanka", text: "Książeczka z wieloma stronami albo pojedyncza strona", color: "bg-orange text-white" },
    { href: "/dziecko", icon: "🎙️", title: "Tryb dziecka", text: "Dziecko mówi, Fiku rysuje", color: "bg-grape text-white" },
    { href: "/panel/dzieci", icon: "🧒", title: "Profile dzieci", text: `${kids.length} ${kids.length === 1 ? "profil" : kids.length > 1 && kids.length < 5 ? "profile" : "profili"}`, color: "bg-paper" },
    { href: "/panel/style", icon: "🎨", title: "Biblioteka stylów", text: `${STYLES.length} stylów`, color: "bg-paper" },
  ];

  return (
    <div className="grid gap-8">
      <div className="card flex items-center justify-between gap-4 overflow-hidden p-6">
        <div>
          <h1 className="text-3xl font-black">Cześć, {user.name}! 👋</h1>
          <p className="mt-1 text-muted">Co dziś rysujemy?</p>
          {!imageProviderReady() && (
            <p className="mt-3 rounded-2xl bg-sun/30 px-4 py-2 text-sm">Model obrazów nie jest jeszcze ustawiony. Zobacz <Link className="underline font-bold" href="/panel/ustawienia">Ustawienia</Link>.</p>
          )}
        </div>
        <div className="hidden sm:block"><Fiku size={90} /></div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((t) => (
          <Link key={t.href} href={t.href} className={`card p-5 transition hover:-translate-y-0.5 ${t.color}`}>
            <div className="text-3xl">{t.icon}</div>
            <p className="mt-2 text-lg font-black">{t.title}</p>
            <p className="text-sm opacity-80">{t.text}</p>
          </Link>
        ))}
      </div>

      {kids.length === 0 && (
        <div className="card flex flex-wrap items-center justify-between gap-4 border-dashed p-5">
          <p><b>Dodaj profil dziecka</b>, żeby mogło rozmawiać z Fiku i rysować swoje kolorowanki.</p>
          <Link href="/panel/dzieci" className="btn-soft">Dodaj dziecko</Link>
        </div>
      )}

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xl font-black">Ostatnie projekty</h2>
          <Link href="/panel/projekty" className="font-bold text-grape">Wszystkie →</Link>
        </div>
        {projects.length ? (
          <div className="grid gap-3 lg:grid-cols-2">
            {projects.map((p) => <ProjectCard key={p.id} p={p} kid={kids.find((k) => k.id === p.kid_id)} />)}
          </div>
        ) : (
          <p className="text-muted">Nie masz jeszcze projektów. Zacznij od nowej kolorowanki!</p>
        )}
      </section>
    </div>
  );
}
