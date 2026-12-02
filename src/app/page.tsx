import Link from "next/link";
import Fiku from "@/components/Fiku";
import Logo from "@/components/Logo";
import { getUser } from "@/lib/auth";

export default async function Home() {
  const user = await getUser();
  return (
    <main className="mx-auto max-w-6xl px-4 sm:px-6">
      <header className="flex items-center justify-between py-5">
        <Logo className="h-16 sm:h-20" />
        <Link href={user ? "/panel" : "/logowanie"} className="btn-soft">
          {user ? "Mój panel" : "Zaloguj się"}
        </Link>
      </header>

      <section className="grid items-center gap-10 py-10 md:grid-cols-[1.2fr_1fr] md:py-16">
        <div>
          <p className="mb-3 inline-block rounded-full bg-grape-soft px-4 py-1 text-sm font-bold text-grape">Kolorowanki z wyobraźni dziecka</p>
          <h1 className="text-4xl font-black leading-tight sm:text-6xl">
            Powiedz, co chcesz pokolorować. <span className="text-orange">Fiku to narysuje.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted">
            Dziecko rozmawia z Fiku, małym ołówkiem-pomocnikiem, a on w chwilę rysuje dla niego kolorowankę. Mama zakłada konto, ustawia profile dzieci i tworzy całe książeczki do druku w 300 DPI.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href={user ? "/panel" : "/logowanie?tryb=rejestracja"} className="btn-primary text-lg">
              Zacznij za darmo
            </Link>
            <a href="#jak" className="btn-soft text-lg">Jak to działa?</a>
          </div>
        </div>
        <div className="relative mx-auto grid place-items-center">
          <div className="absolute h-72 w-72 rounded-full bg-sun/40 blur-2xl" />
          <div className="relative card px-10 pt-8 pb-4">
            <div className="mb-4 rounded-2xl bg-grape-soft px-4 py-3 text-center font-bold text-grape">„Narysuj mi dinozaura w kosmosie!”</div>
            <div className="flex justify-center"><Fiku mood="talking" size={150} /></div>
          </div>
        </div>
      </section>

      <section id="jak" className="grid gap-5 py-12 md:grid-cols-3">
        {[
          ["🎙️", "Dziecko mówi", "Wciska duży przycisk i mówi Fiku, co chce kolorować. Bez pisania i czytania."],
          ["✏️", "Fiku rysuje", "Sztuczna inteligencja rysuje czyste kontury dopasowane do wieku dziecka."],
          ["🖨️", "Drukujesz", "PDF w formacie A4 albo 8,5×11, w jakości 300 DPI. Jedna strona albo cała książeczka."],
        ].map(([icon, title, text]) => (
          <div key={title} className="card p-6">
            <div className="text-4xl">{icon}</div>
            <h3 className="mt-3 text-xl font-black">{title}</h3>
            <p className="mt-2 text-muted">{text}</p>
          </div>
        ))}
      </section>

      <section className="card mb-16 grid gap-6 p-8 md:grid-cols-2">
        <div>
          <h2 className="text-2xl font-black">Dla mam: pełny kreator książeczek</h2>
          <p className="mt-2 text-muted">Temat, wiek, styl, format, liczba stron, strona tytułowa, ramka, puste odwroty, własny opis każdej strony. Każdą stronę można podejrzeć i narysować jeszcze raz.</p>
        </div>
        <ul className="grid gap-2 font-semibold">
          <li>✅ Profile dzieci z dziennym limitem kolorowanek</li>
          <li>✅ 8 stylów: od grubych konturów dla maluchów po mandale</li>
          <li>✅ Wszystkie projekty w jednym miejscu</li>
          <li>✅ Bezpieczne rozmowy: Fiku rysuje tylko miłe rzeczy</li>
        </ul>
      </section>

      <footer className="flex flex-wrap justify-between gap-3 border-t border-line py-6 text-sm text-muted">
        <span>© {new Date().getFullYear()} Fikumiku · V TASK sp. z o.o.</span>
        <Link href="/o-nas" className="font-bold hover:text-grape">O nas</Link>
      </footer>
    </main>
  );
}
