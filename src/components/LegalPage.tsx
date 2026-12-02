import Link from "next/link";
import Logo from "@/components/Logo";

export const COMPANY = "V TASK sp. z o.o., ul. Wiosny Ludów 46, 40-373 Katowice, NIP 9542901862, REGON 543801314, KRS 0001219199";
export const CONTACT = "kontakt@fikumiku.studio";

/** Shared look for Regulamin and Polityka prywatności. */
export default function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-3xl px-4 sm:px-6">
      <header className="flex items-center justify-between py-5">
        <Link href="/"><Logo className="h-14 sm:h-16" /></Link>
        <Link href="/" className="btn-soft">← Strona główna</Link>
      </header>
      <article className="card mb-8 p-6 sm:p-10 [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-black [&_li]:mt-1.5 [&_ol]:mt-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-6 text-[0.97rem] leading-relaxed">
        <h1 className="text-3xl font-black sm:text-4xl">{title}</h1>
        <p className="text-sm text-muted">Obowiązuje od {updated}</p>
        {children}
      </article>
      <LegalFooter />
    </main>
  );
}

export function LegalFooter() {
  return (
    <footer className="flex flex-wrap justify-between gap-3 border-t border-line py-6 text-sm text-muted">
      <span>© {new Date().getFullYear()} Fikumiku · V TASK sp. z o.o.</span>
      <nav className="flex flex-wrap gap-4">
        <Link href="/o-nas" className="font-bold hover:text-grape">O nas</Link>
        <Link href="/regulamin" className="font-bold hover:text-grape">Regulamin</Link>
        <Link href="/polityka-prywatnosci" className="font-bold hover:text-grape">Polityka prywatności</Link>
        <a href={`mailto:${CONTACT}`} className="font-bold hover:text-grape">{CONTACT}</a>
      </nav>
    </footer>
  );
}
