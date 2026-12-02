import Link from "next/link";
import Fiku from "@/components/Fiku";
import ProjectCard from "@/components/ProjectCard";
import { getStore, requireUser } from "@/lib/auth";
import { imageProviderReady } from "@/lib/config";
import { STYLES } from "@/lib/styles";
import InviteForm from "@/components/InviteForm";
import { getMailbox } from "@/lib/mailbox";
import { adminReady } from "@/lib/supabase/admin";
import { PACKS, daysUntil, formatDay, nextDate } from "@/lib/packs";

export default async function Dashboard() {
  const user = await requireUser();
  const store = await getStore(user);
  const [kids, projects, mailbox] = await Promise.all([store.listKids(), store.listProjects({ limit: 4 }), getMailbox(user)]);

  const today = new Date();
  const upcoming = PACKS.filter((p) => p.kind === "okazja" && p.date)
    .map((p) => ({ p, d: nextDate(p.date, today)! }))
    .map((x) => ({ ...x, days: daysUntil(x.d, today) }))
    .filter((x) => x.days <= 30)
    .sort((a, b) => a.days - b.days)[0];

  const tiles = [
    { href: "/panel/nowa", icon: "✨", title: "Nowa kolorowanka", text: "Książeczka z wieloma stronami albo pojedyncza strona", color: "bg-orange text-white" },
    { href: "/panel/booki", icon: "🧩", title: "Activity book", text: "Łamigłówki, szlaczki i nauka pisania", color: "bg-mint text-white" },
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

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {tiles.map((t) => (
          <Link key={t.href} href={t.href} className={`card p-5 transition hover:-translate-y-0.5 ${t.color}`}>
            <div className="text-3xl">{t.icon}</div>
            <p className="mt-2 text-lg font-black">{t.title}</p>
            <p className="text-sm opacity-80">{t.text}</p>
          </Link>
        ))}
      </div>

      {upcoming && (
        <Link href={`/panel/nowa?pakiet=${upcoming.p.id}`} className="card flex items-center gap-4 border-orange p-5 transition hover:-translate-y-0.5">
          <span className="text-4xl">{upcoming.p.emoji}</span>
          <span className="grid">
            <span className="text-lg font-black">{upcoming.p.name} {upcoming.days === 0 ? "dziś" : upcoming.days === 1 ? "jutro" : `za ${upcoming.days} dni`} ({formatDay(upcoming.d)})</span>
            <span className="text-sm text-muted">Gotowy pakiet {upcoming.p.pages.length} kolorowanek. Kliknij, zmień po swojemu i drukuj.</span>
          </span>
        </Link>
      )}

      {mailbox && (
        <div className="card grid gap-2 p-5">
          <h2 className="text-lg font-black">📸 Kolorowanka ze zdjęcia</h2>
          <p className="text-sm text-muted">Wyślij zdjęcie (dziecka, zwierzaka, wycieczki) na swój osobisty adres. Fiku zamieni je w kolorowankę i odeśle PDF na {user.email}. Oryginalnego zdjęcia nie zapisujemy.</p>
          <p className="select-all break-all rounded-2xl bg-cream px-4 py-2 text-lg font-black">{mailbox}</p>
          <Link href="/panel/zdjecia" className="btn-soft justify-self-start">Wgraj zdjęcie albo włącz wysyłkę mailem →</Link>
        </div>
      )}

      {kids.length === 0 && (
        <div className="card flex flex-wrap items-center justify-between gap-4 border-dashed p-5">
          <p><b>Dodaj profil dziecka</b>, żeby mogło rozmawiać z Fiku i rysować swoje kolorowanki.</p>
          <Link href="/panel/dzieci" className="btn-soft">Dodaj dziecko</Link>
        </div>
      )}

      {adminReady() && <InviteForm title="Zaproś znajomą mamę" text="Konto założy się samo. Dostanie maila z linkiem, kliknie go i ustawi swoje hasło." />}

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
