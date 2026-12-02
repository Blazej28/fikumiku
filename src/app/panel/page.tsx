import Link from "next/link";
import Fiku from "@/components/Fiku";
import Icon, { type IconName } from "@/components/Icon";
import { Sparkles, Squiggle } from "@/components/Doodles";
import ProjectCard from "@/components/ProjectCard";
import EmptyState from "@/components/EmptyState";
import { getStore, requireUser } from "@/lib/auth";
import { imageProviderReady } from "@/lib/config";
import { STYLES } from "@/lib/styles";
import InviteForm from "@/components/InviteForm";
import { getMailbox } from "@/lib/mailbox";
import { adminReady } from "@/lib/supabase/admin";
import { PACKS, daysUntil, formatDay, nextDate } from "@/lib/packs";

function greeting() {
  const h = Number(new Intl.DateTimeFormat("pl-PL", { hour: "numeric", hourCycle: "h23", timeZone: "Europe/Warsaw" }).format(new Date()));
  if (h < 5 || h >= 22) return "Dobranoc";
  if (h < 12) return "Dzień dobry";
  if (h < 18) return "Miłego popołudnia";
  return "Dobry wieczór";
}

export default async function Dashboard() {
  const user = await requireUser();
  const store = await getStore(user);
  const [kids, projects, mailbox] = await Promise.all([store.listKids(), store.listProjects({ limit: 4 }), getMailbox(user)]);
  const firstName = user.name.split(/\s+/)[0] || user.name;

  const today = new Date();
  const upcoming = PACKS.filter((p) => p.kind === "okazja" && p.date)
    .map((p) => ({ p, d: nextDate(p.date, today)! }))
    .map((x) => ({ ...x, days: daysUntil(x.d, today) }))
    .filter((x) => x.days <= 30)
    .sort((a, b) => a.days - b.days)[0];

  const features = [
    { href: "/panel/nowa", icon: "sparkles" as IconName, eyebrow: "Dla mamy", title: "Nowa kolorowanka", text: "Cała książeczka albo jedna strona, gotowa do druku w 300 DPI.", bg: "linear-gradient(135deg, #ffad6b 0%, #ff8a3d 50%, #f56f1f 100%)", shadow: "var(--shadow-glow-orange)" },
    { href: "/dziecko", icon: "mic" as IconName, eyebrow: "Dla dziecka", title: "Tryb dziecka", text: "Dziecko mówi, co chce pokolorować, a Fiku od razu rysuje.", bg: "linear-gradient(135deg, #a58bff 0%, #7c5cff 50%, #5b3fe0 100%)", shadow: "var(--shadow-glow-grape)" },
  ];
  const tiles = [
    { href: "/panel/booki", icon: "puzzle" as IconName, title: "Activity book", text: "Łamigłówki, szlaczki, nauka pisania", tint: "bg-mint-soft text-[#1a9c90]" },
    { href: "/panel/dzieci", icon: "smile" as IconName, title: "Profile dzieci", text: `${kids.length} ${kids.length === 1 ? "profil" : kids.length > 1 && kids.length < 5 ? "profile" : "profili"}`, tint: "bg-berry/10 text-berry" },
    { href: "/panel/style", icon: "palette" as IconName, title: "Biblioteka stylów", text: `${STYLES.length} stylów rysowania`, tint: "bg-orange-soft text-orange-dark" },
    { href: "/panel/zdjecia", icon: "camera" as IconName, title: "Z Twoich zdjęć", text: "Zdjęcie zamienione w kontury", tint: "bg-grape-soft text-grape" },
  ];

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-10">
      <section className="card relative isolate overflow-hidden p-7 sm:p-10">
        <div aria-hidden className="absolute inset-0 -z-10" style={{ background: "radial-gradient(28rem 18rem at 85% 30%, #fff1c9 0%, transparent 70%), radial-gradient(30rem 20rem at 100% 100%, #efe8ff 0%, transparent 70%), linear-gradient(180deg, #fffdf9, #fff8ee)" }} />
        <div aria-hidden className="absolute -right-16 -top-16 -z-10 h-64 w-64 rounded-full border-[18px] border-grape/5" />
        <Sparkles />
        <div className="flex items-center justify-between gap-6">
          <div className="max-w-xl">
            <p className="eyebrow">{new Intl.DateTimeFormat("pl-PL", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Warsaw" }).format(new Date())}</p>
            <h1 className="mt-3 text-4xl font-semibold leading-[1.05] sm:text-5xl">
              {greeting()}, <span className="relative inline-block text-grape">{firstName}<Squiggle className="absolute -bottom-4 left-0 h-3 w-full text-orange/70" /></span>
            </h1>
            <p className="mt-5 text-lg text-muted">Co dziś narysujemy? Wymyśl temat, a Fiku zamieni go w kolorowankę.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/panel/nowa" className="btn-primary px-6 py-3"><Icon name="plus" size={18} strokeWidth={2.4} /> Nowa kolorowanka</Link>
              <Link href="/panel/projekty" className="btn-soft px-6 py-3">Moje projekty</Link>
            </div>
            {!imageProviderReady() && (
              <p className="mt-5 rounded-2xl border border-sun/50 bg-sun/15 px-4 py-2.5 text-sm">Model obrazów nie jest jeszcze ustawiony. Zobacz <Link className="font-bold underline" href="/panel/ustawienia">Ustawienia</Link>.</p>
            )}
          </div>
          <div className="relative hidden shrink-0 sm:block sm:pr-4">
            <div aria-hidden className="absolute bottom-2 left-1/2 h-40 w-40 -translate-x-1/2 rounded-full bg-white/80 shadow-[var(--shadow-soft)]" />
            <div className="relative"><Fiku size={130} /></div>
          </div>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        {features.map((f) => (
          <Link key={f.href} href={f.href} className="group relative isolate overflow-hidden rounded-[1.75rem] p-6 text-white transition duration-300 hover:-translate-y-1 sm:p-7" style={{ background: f.bg, boxShadow: f.shadow }}>
            <span aria-hidden className="absolute -right-10 -top-12 -z-10 h-44 w-44 rounded-full bg-white/12 transition duration-500 group-hover:scale-110" />
            <span aria-hidden className="absolute -bottom-16 right-20 -z-10 h-36 w-36 rounded-full bg-white/10" />
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/20 ring-1 ring-white/30"><Icon name={f.icon} size={24} /></span>
            <p className="eyebrow mt-6 text-white/70">{f.eyebrow}</p>
            <p className="mt-1 font-display text-2xl font-semibold">{f.title}</p>
            <p className="mt-1 max-w-sm text-sm text-white/85">{f.text}</p>
            <span className="absolute right-6 top-6 grid h-10 w-10 place-items-center rounded-full bg-white/20 transition duration-300 group-hover:translate-x-1 group-hover:bg-white group-hover:text-ink">
              <Icon name="arrowRight" size={18} strokeWidth={2.2} />
            </span>
          </Link>
        ))}
      </section>

      <section className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
        {tiles.map((t) => (
          <Link key={t.href} href={t.href} className="card card-hover group flex items-center gap-4 p-5">
            <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${t.tint}`}><Icon name={t.icon} size={22} /></span>
            <span className="min-w-0 flex-1">
              <span className="block font-extrabold">{t.title}</span>
              <span className="block text-sm text-muted">{t.text}</span>
            </span>
            <Icon name="arrowRight" size={18} className="text-muted/50 transition group-hover:translate-x-1 group-hover:text-grape" />
          </Link>
        ))}
      </section>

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
        <section className="card grid gap-3 p-6 sm:grid-cols-[auto_1fr] sm:items-center sm:gap-5">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-grape-soft text-grape"><Icon name="mail" size={22} /></span>
          <div className="grid gap-2">
            <h2 className="text-xl font-semibold">Kolorowanka ze zdjęcia, mailem</h2>
            <p className="text-sm text-muted">Wyślij zdjęcie (dziecka, zwierzaka, wycieczki) na swój osobisty adres. Fiku zamieni je w kolorowankę i odeśle PDF na {user.email}. Zdjęcie zostanie też w zakładce „Z Twoich zdjęć”.</p>
            <p className="select-all break-all rounded-2xl border border-dashed border-grape/30 bg-cream px-4 py-2 text-lg font-black text-grape">{mailbox}</p>
            <Link href="/panel/zdjecia" className="btn-soft justify-self-start">Wgraj zdjęcie albo włącz wysyłkę mailem <Icon name="arrowRight" size={16} /></Link>
          </div>
        </section>
      )}

      {kids.length === 0 && (
        <div className="card flex flex-wrap items-center justify-between gap-4 border-dashed p-6">
          <p><b>Dodaj profil dziecka</b>, żeby mogło rozmawiać z Fiku i rysować swoje kolorowanki.</p>
          <Link href="/panel/dzieci" className="btn-soft">Dodaj dziecko</Link>
        </div>
      )}

      {adminReady() && <InviteForm title="Zaproś znajomą mamę" text="Konto założy się samo. Dostanie maila z linkiem, kliknie go i ustawi swoje hasło." />}

      <section>
        <div className="mb-5 flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Biblioteka</p>
            <h2 className="mt-1 text-2xl font-semibold">Ostatnie projekty</h2>
          </div>
          <Link href="/panel/projekty" className="group inline-flex items-center gap-1.5 font-bold text-grape">Wszystkie <Icon name="arrowRight" size={16} className="transition group-hover:translate-x-1" /></Link>
        </div>
        {projects.length ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4">
            {projects.map((p) => <ProjectCard key={p.id} p={p} kid={kids.find((k) => k.id === p.kid_id)} />)}
          </div>
        ) : (
          <EmptyState />
        )}
      </section>
    </div>
  );
}
