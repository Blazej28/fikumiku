import LegalPage, { COMPANY, CONTACT } from "@/components/LegalPage";

export const metadata = { title: "Polityka prywatności – Fikumiku", description: "Jak Fikumiku chroni dane rodziców i dzieci." };

export default function Privacy() {
  return (
    <LegalPage title="Polityka prywatności" updated="2 grudnia 2026">
      <h2>1. Administrator danych</h2>
      <p>Administratorem danych jest {COMPANY}. Kontakt we wszystkich sprawach dotyczących danych: <a className="font-bold text-grape" href={`mailto:${CONTACT}`}>{CONTACT}</a></p>

      <h2>2. Jakie dane zbieramy</h2>
      <ul>
        <li><b>Dane konta rodzica:</b> imię, adres e-mail, hasło (zapisane w formie zaszyfrowanej).</li>
        <li><b>Profile dzieci:</b> imię lub pseudonim, przedział wieku, awatar. Nie pytamy o nazwisko, adres ani datę urodzenia dziecka.</li>
        <li><b>Treści:</b> opisy kolorowanek, gotowe rysunki, zdjęcia przesłane do zamiany na kolorowankę oraz zdjęcia pokolorowanych prac w galerii.</li>
        <li><b>Płatności:</b> historia doładowań kredek. Danych karty nie widzimy, obsługuje je Stripe.</li>
        <li><b>Dane techniczne:</b> logi serwera i pliki cookie niezbędne do logowania.</li>
      </ul>

      <h2>3. Dzieci</h2>
      <ul>
        <li>Konto zakłada i nadzoruje rodzic. Dziecko nie podaje nam żadnych danych.</li>
        <li>W trybie dziecka mowa jest zamieniana na tekst przez przeglądarkę na urządzeniu. Nie nagrywamy ani nie przechowujemy głosu dziecka.</li>
        <li>Zdjęcie dziecka użyte do opisu „bohatera” służy tylko do jednorazowego opisu wyglądu i nie jest zapisywane.</li>
        <li>Fiku nie pyta dziecka o dane osobowe.</li>
      </ul>

      <h2>4. Po co i na jakiej podstawie</h2>
      <ul>
        <li>Prowadzenie konta i rysowanie kolorowanek: wykonanie umowy (art. 6 ust. 1 lit. b RODO).</li>
        <li>Rozliczenia i faktury: obowiązek prawny (art. 6 ust. 1 lit. c RODO).</li>
        <li>Bezpieczeństwo serwisu i obsługa zgłoszeń: nasz prawnie uzasadniony interes (art. 6 ust. 1 lit. f RODO).</li>
      </ul>
      <p>Nie sprzedajemy danych, nie wyświetlamy reklam i nie używamy danych do profilowania.</p>

      <h2>5. Komu powierzamy dane</h2>
      <p>Korzystamy z zaufanych dostawców, którzy przetwarzają dane w naszym imieniu:</p>
      <ul>
        <li>Supabase (baza danych i pliki),</li>
        <li>Vercel (hosting strony),</li>
        <li>OpenAI i Anthropic (rysowanie kolorowanek i rozmowa z Fiku; przekazujemy tylko opis lub zdjęcie potrzebne do rysunku, bez danych konta),</li>
        <li>Resend (wysyłka i odbiór e-maili),</li>
        <li>Stripe (płatności).</li>
      </ul>
      <p>Część dostawców i serwerów znajduje się w USA. Dane trafiają tam na podstawie standardowych klauzul umownych lub programu EU-US Data Privacy Framework.</p>

      <h2>6. Jak długo przechowujemy dane</h2>
      <ul>
        <li>Dane konta, projekty i galerię: do usunięcia konta.</li>
        <li>Zdjęcia przysłane mailem przez rodzinę, z których nic nie narysowano: 30 dni.</li>
        <li>Dane rozliczeniowe: 5 lat od końca roku, w którym wystawiono fakturę.</li>
      </ul>

      <h2>7. Twoje prawa</h2>
      <p>Masz prawo do dostępu do danych, ich poprawienia, usunięcia, ograniczenia przetwarzania, przeniesienia oraz sprzeciwu. Napisz na {CONTACT}, odpowiemy w ciągu 30 dni. Możesz też złożyć skargę do Prezesa Urzędu Ochrony Danych Osobowych (ul. Stawki 2, 00-193 Warszawa).</p>

      <h2>8. Pliki cookie</h2>
      <p>Używamy tylko plików cookie niezbędnych do logowania i działania serwisu. Nie używamy cookies reklamowych ani śledzących.</p>
    </LegalPage>
  );
}
