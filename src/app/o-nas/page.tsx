import Link from "next/link";
import Fiku from "@/components/Fiku";
import Logo from "@/components/Logo";

export const metadata = {
  title: "O nas – Fikumiku",
  description: "Fikumiku tworzy V TASK sp. z o.o. z Katowic: kolorowanki z wyobraźni dziecka, rysowane przez Fiku na prośbę dziecka.",
};

const TEAM = [
  {
    name: "Maritsa Mkrtchyan",
    role: "Prezes Zarządu",
    text: "Odpowiada za rozwój firmy i za to, żeby Fikumiku było przyjazne, bezpieczne i proste dla rodzin. Ma doświadczenie w zarządzaniu operacyjnym i rozwoju biznesu.",
  },
  {
    name: "Błażej Dąbrowski",
    role: "Członek Zarządu ds. rozwoju i partnerstw",
    text: "Przedsiębiorca, który budował firmy w kilku branżach. W Fikumiku zajmuje się nowymi pomysłami, współpracą z partnerami i tym, co Fiku potrafi narysować następnym razem.",
  },
];

export default function About() {
  return (
    <main className="mx-auto max-w-4xl px-4 sm:px-6">
      <header className="flex items-center justify-between py-5">
        <Link href="/"><Logo className="h-14 sm:h-16" /></Link>
        <Link href="/" className="btn-soft">← Strona główna</Link>
      </header>

      <section className="grid items-center gap-8 py-8 md:grid-cols-[1.4fr_1fr]">
        <div>
          <p className="mb-3 inline-block rounded-full bg-grape-soft px-4 py-1 text-sm font-bold text-grape">O nas</p>
          <h1 className="text-4xl font-black leading-tight sm:text-5xl">
            Robimy technologię, która <span className="text-orange">rysuje razem z dziećmi.</span>
          </h1>
          <p className="mt-5 text-lg text-muted">
            Fikumiku tworzy V TASK sp. z o.o., software house z Katowic. Na co dzień budujemy aplikacje webowe i mobilne, sklepy internetowe, systemy CRM i rozwiązania oparte na sztucznej inteligencji. Robimy też własne produkty: program księgowy MiSKA i aplikację vtask.
          </p>
          <p className="mt-4 text-lg text-muted">
            Fikumiku to nasz projekt dla rodzin. Dziecko mówi Fiku, co chce pokolorować, a on rysuje dla niego kolorowankę. Mama ma wszystko pod kontrolą: profile dzieci, książeczki do druku, limity i koszty.
          </p>
        </div>
        <div className="grid place-items-center">
          <Fiku mood="happy" size={200} />
        </div>
      </section>

      <section className="grid gap-4 py-6 sm:grid-cols-3">
        {[
          ["🖍️", "Wyobraźnia dziecka", "Kolorowanka powstaje z tego, co dziecko samo wymyśli i powie."],
          ["🛡️", "Bezpiecznie", "Fiku rozmawia ciepło i prosto, nie pyta o dane i łagodnie omija nieodpowiednie tematy."],
          ["👩‍👧", "Dla mam", "Książeczki do druku, PDF mailem, kolorowanki ze zdjęć i jasne koszty."],
        ].map(([icon, title, text]) => (
          <div key={title} className="card p-5">
            <p className="text-3xl">{icon}</p>
            <h2 className="mt-2 text-lg font-black">{title}</h2>
            <p className="mt-1 text-muted">{text}</p>
          </div>
        ))}
      </section>

      <section className="py-8">
        <h2 className="text-2xl font-black">Zespół</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {TEAM.map((p) => (
            <div key={p.name} className="card p-6">
              <p className="text-xl font-black">{p.name}</p>
              <p className="text-sm font-bold text-grape">{p.role}</p>
              <p className="mt-3 text-muted">{p.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="card mb-10 grid gap-4 p-6 sm:grid-cols-2">
        <div>
          <h2 className="text-2xl font-black">Napisz do nas</h2>
          <p className="mt-2 text-muted">Masz pomysł, pytanie albo coś nie działa? Chętnie pomożemy.</p>
          <a href="mailto:kontakt@fikumiku.studio" className="btn-primary mt-4 inline-flex">kontakt@fikumiku.studio</a>
        </div>
        <div className="text-sm text-muted">
          <p className="font-bold text-ink">V TASK sp. z o.o.</p>
          <p>ul. Wiosny Ludów 46, 40-373 Katowice</p>
          <p>NIP 9542901862 · REGON 543801314</p>
          <p>KRS 0001219199</p>
        </div>
      </section>

      <footer className="border-t border-line py-6 text-sm text-muted">© {new Date().getFullYear()} Fikumiku · V TASK sp. z o.o.</footer>
    </main>
  );
}
