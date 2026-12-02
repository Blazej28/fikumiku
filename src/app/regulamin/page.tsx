import Link from "next/link";
import LegalPage, { COMPANY, CONTACT } from "@/components/LegalPage";

export const metadata = { title: "Regulamin – Fikumiku", description: "Zasady korzystania z serwisu Fikumiku." };

export default function Terms() {
  return (
    <LegalPage title="Regulamin serwisu Fikumiku" updated="2 grudnia 2026">
      <h2>1. Kto prowadzi serwis</h2>
      <p>Serwis Fikumiku pod adresem fikumiku.studio prowadzi {COMPANY} („my”). Kontakt mailowy: <a className="font-bold text-grape" href={`mailto:${CONTACT}`}>{CONTACT}</a></p>

      <h2>2. Czym jest Fikumiku</h2>
      <p>Fikumiku to aplikacja dla rodziców, w której sztuczna inteligencja rysuje kolorowanki: z opisu, z pomysłu dziecka w trybie dziecka, ze zdjęcia lub jako bajki i activity booki do druku. Gotowe strony można pobrać jako PDF lub otrzymać mailem.</p>

      <h2>3. Konto</h2>
      <ol>
        <li>Konto zakłada osoba pełnoletnia (rodzic lub opiekun). Dzieci korzystają z serwisu wyłącznie w trybie dziecka, uruchomionym i nadzorowanym przez rodzica.</li>
        <li>Rodzic odpowiada za dane, które wpisuje, oraz za zdjęcia, które przesyła. Może przesyłać tylko zdjęcia, do których ma prawo.</li>
        <li>Konto można w każdej chwili usunąć: wystarczy napisać na {CONTACT}</li>
      </ol>

      <h2>4. Kredki i płatności</h2>
      <ol>
        <li>Rysowanie stron zużywa kredki. Nowe konto dostaje pakiet kredek na start. Aktualne ceny i pakiety są widoczne w panelu w zakładce „Piórnik”.</li>
        <li>Kredki można doładować z góry. Płatności obsługuje Stripe (karta, BLIK, Przelewy24). Ceny zawierają VAT.</li>
        <li>Kredki nie podlegają wymianie na pieniądze. Jeśli strona nie powstała z naszej winy, kredki za nią zwracamy.</li>
        <li>Zakup kredek to dostarczenie treści cyfrowych. Zamawiając rysunek, zgadzasz się na jego natychmiastowe wykonanie i przyjmujesz do wiadomości, że w zakresie wykorzystanych kredek tracisz prawo odstąpienia od umowy. Niewykorzystane kredki zwrócimy na prośbę złożoną w ciągu 14 dni od zakupu.</li>
      </ol>

      <h2>5. Zasady korzystania</h2>
      <ul>
        <li>Nie wolno zamawiać treści niezgodnych z prawem, obraźliwych, przemocowych, o charakterze seksualnym ani naruszających cudze prawa (np. znaki towarowe, wizerunek innych osób bez zgody).</li>
        <li>Fiku pomija tematy nieodpowiednie dla dzieci. Możemy zablokować konto, które narusza te zasady.</li>
        <li>Rysunki tworzy sztuczna inteligencja, więc mogą się zdarzyć błędy. Stronę można narysować ponownie albo poprawić jej opis.</li>
      </ul>

      <h2>6. Prawa do rysunków</h2>
      <p>Kolorowanki, które narysujesz w Fikumiku, możesz drukować i używać na własny, niekomercyjny użytek: w domu, w przedszkolu, w szkole, jako prezent. Na sprzedaż wydruków lub plików potrzebna jest nasza zgoda.</p>

      <h2>7. Reklamacje</h2>
      <p>Reklamacje przyjmujemy mailowo na {CONTACT} i odpowiadamy w ciągu 14 dni. Możesz też skorzystać z pozasądowych sposobów rozwiązywania sporów, np. z pomocy miejskiego rzecznika konsumentów.</p>

      <h2>8. Dane osobowe</h2>
      <p>Zasady przetwarzania danych opisuje <Link className="font-bold text-grape" href="/polityka-prywatnosci">Polityka prywatności</Link>.</p>

      <h2>9. Zmiany regulaminu</h2>
      <p>O zmianach regulaminu informujemy mailem co najmniej 7 dni wcześniej. W sprawach nieuregulowanych stosuje się prawo polskie.</p>
    </LegalPage>
  );
}
