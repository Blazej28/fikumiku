# Fikumiku

Kolorowanki z wyobraźni dziecka. Mama zakłada konto i profile dzieci, dziecko mówi do Fiku (ołówka-pomocnika), a Fiku rysuje kolorowankę gotową do druku w 300 DPI. W panelu jest też pełny kreator książeczek.

## Co jest w środku

- **Panel mamy** (`/panel`): pulpit, nowa kolorowanka (temat, wiek, 8 stylów, format A4 / 8,5×11 / 8,5×8,5, 1–50 stron, strona tytułowa, co druga pusta, ramka, instrukcje, własny opis stron), projekty z filtrami, podgląd i ponowne rysowanie pojedynczej strony, dogenerowanie stron, duplikowanie, PDF i PNG, profile dzieci z dziennym limitem, biblioteka stylów, ustawienia.
- **Activity booki** (`/panel/booki`): łamigłówki z polskimi literami układane algorytmicznie, bez AI i bez kosztów: wykreślanki, krzyżówki z podpowiedziami, rozsypanki, brakujące litery (ó/u, rz/ż, ch/h), szyfry, działania, labirynty, połącz kropki, znajdź różnice, sudoku, a do tego szlaczki i nauka pisania liter, wyrazów i imienia w szkolnej liniaturze (czcionka Playwrite PL, pisane albo drukowane). 12 gotowych tematów ze słowami albo własny temat (słowa wpisane przez mamę lub wymyślone przez Fiku). 3 poziomy, A4 / 8,5×8,5 / Letter, do 60 stron, strony z rozwiązaniami, PDF i wysyłka mailem, „inna wersja” każdej strony. Opcjonalna okładka do kolorowania z AI. Kod: `src/lib/book/`. Książeczki to wiersze `fk_projects` z `source = 'book'`, a każda strona trzyma dane zadania w `fk_pages.scene` (JSON), więc nie trzeba zmian w bazie.
- **Tryb dziecka** (`/dziecko`): wybór profilu, duży przycisk mikrofonu (rozpoznawanie mowy w przeglądarce, pl-PL), Fiku w rogu odpowiada głosem, rysuje, a dziecko drukuje albo zapisuje. Jest też wpisywanie z klawiatury.
- **Postać Fiku**: wrzuć `public/postac/fiku.png` (przezroczyste tło), a zastąpi rysunkowy placeholder.

## Tryby pracy

Bez żadnych kluczy aplikacja działa w **trybie próbnym**: konta i obrazki w folderze `.data`, rysunki zastępcze zamiast AI, prosty asystent. Tak można ją uruchomić lokalnie od razu. Na Vercelu potrzebny jest Supabase (dysk Vercela jest tylko do odczytu).

| Zmienna | Po co |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Konta mam, baza i obrazki w Supabase |
| `IMAGE_PROVIDER` | `demo`, `openai`, `recraft` albo `replicate` |
| `OPENAI_API_KEY`, `OPENAI_IMAGE_MODEL` | Rysowanie przez OpenAI (domyślnie `gpt-image-2.6-flare`) |
| `RECRAFT_API_TOKEN`, `RECRAFT_MODEL` | Rysowanie przez Recraft (domyślnie `recraftv4_1`, $0,035/obrazek; `recraftv4_1_vector` $0,08). Koszt z odpowiedzi API trafia do licznika |
| `REPLICATE_API_TOKEN`, `REPLICATE_MODEL` | Rysowanie przez Replicate (domyślnie FLUX schnell) |
| `ANTHROPIC_API_KEY`, `CLAUDE_MODEL` | Rozmowa z Fiku i planowanie stron książeczki |
| `SESSION_SECRET` | Tylko tryb próbny: podpis ciasteczka sesji |
| `KID_DAILY_LIMIT` | Domyślny dzienny limit kolorowanek na dziecko |

## Uruchomienie lokalne

```bash
npm install
cp .env.example .env.local   # opcjonalnie uzupełnij klucze
npm run dev
```

## Supabase

1. Utwórz projekt i w SQL Editor uruchom `supabase/schema.sql` (tabele, RLS, prywatny bucket `fikumiku-obrazki`, tabele z przedrostkiem `fk_`).
2. Authentication → URL Configuration: dodaj adres strony (np. `https://fikumiku.studio`) i `https://fikumiku.studio/auth/callback`.
3. Opcjonalnie włącz logowanie Google w Authentication → Providers.
4. Wpisz URL i anon key w zmiennych środowiskowych na Vercelu.

## Superadmin: licznik kosztów AI

Każde narysowanie kolorowanki i każda rozmowa z Fiku zapisuje się w tabeli `fk_usage` z szacunkowym kosztem
(tokeny × cennik z `src/lib/pricing.ts`, ceny obrazków można nadpisać zmiennymi `OPENAI_IMAGE_PRICE_*`).
Panel: `/panel/admin`. Dostęp mają adresy z tabeli `fk_admins` (dodaj w SQL Editor:
`insert into public.fk_admins (email) values ('twoj@email.pl');`). Schemat: `supabase/usage.sql`.

## Płatności: piórnik z kredkami (prepaid)

Mama kupuje kredki do piórnika (`/panel/piornik`; 1 kredka = 1 kolorowanka; BLIK, Przelewy24, karta przez Stripe Checkout), a każda kolorowanka i rozmowa z Fiku
pobiera z niego opłatę. Cena = prawdziwy koszt AI z licznika × kurs ÷ (1 − marża) ÷ (1 − prowizja) × VAT
(albo stała cena kolorowanki). Wszystko ustawia superadmin w `/panel/admin/platnosci`; tam też włącza płatności
(domyślnie wyłączone: nic nie jest pobierane ani blokowane).

- Schemat: `supabase/billing.sql` (uruchom po `usage.sql`). Opłatę pobiera trigger na `fk_usage`, więc każde
  wywołanie AI (panel, tryb dziecka, zdjęcia mailem) jest rozliczane dokładnie raz. Superadmin nie płaci;
  wybrane konta można oznaczyć „bez opłat”.
- Gdy brakuje środków: panel pokazuje komunikat z linkiem do Piórnika, Fiku mówi dziecku, że skończyły się kredki,
  a na zdjęcie przysłane mailem przychodzi odpowiedź z prośbą o doładowanie.
- Stripe: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` (webhook `/api/billing/webhook`, zdarzenia
  `checkout.session.completed` i `checkout.session.async_payment_succeeded`). BLIK i Przelewy24 włącza się w
  Stripe Dashboard → Settings → Payment methods. Wpłata trafia do piórnika dopiero po potwierdzeniu przez webhook.

## Okazje i pakiety

`/panel/pakiety`: kalendarz okazji (święta, Dzień Mamy, urodziny dzieci) i pakiety do nauki (alfabet, cyferki, angielski, kształty). Pakiet tylko wypełnia kreator (`/panel/nowa?pakiet=<id>`), dane są w `src/lib/packs.ts`.
Pakiety edukacyjne mają `allowText`, więc model obrazów rysuje duże litery i cyfry do pokolorowania.

Przypomnienia mailem: tabela `fk_reminders` (`supabase/reminders.sql`) i codzienny cron Vercela `/api/cron/reminders` (`vercel.json`, 6:00 UTC).
Potrzebne zmienne: `CRON_SECRET` (dowolny długi ciąg), `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`.

## Galeria prac i album

`/panel/galeria`: mama dodaje zdjęcia pokolorowanych stron (z telefonu), z podpisem, datą i dzieckiem. Przycisk „Album w PDF” składa A4 z okładką i jedną pracą na stronę za wybrany rok (`/api/gallery/album?year=2026&kid=<id>`).
Tabela `fk_gallery` (`supabase/gallery.sql`), pliki w buckecie `fikumiku-obrazki` pod `<user id>/galeria/<id>.jpg`.

## Druk i wysyłka (wkrótce)

Na stronie projektu jest zapowiedź: „Wkrótce będzie można zamówić wydrukowaną książeczkę z dostawą do domu”. Przyszła cena = (druk Gelato netto × (1 + VAT) + wysyłka) ÷ (1 − marża), zaokrąglona w górę do złotówki.
Superadmin ustawia marżę, koszty i włącza zamawianie w `/panel/admin/druk` (tabela `fk_print_settings`, `supabase/print.sql`). Samo zamawianie przez API Gelato jeszcze nie jest podłączone.

## Polecenia i bony prezentowe

- **Polecenia**: w Portfelu mama ma swój link (`/logowanie?tryb=rejestracja&polecenie=<id>`). Zaproszenie mailem z pulpitu działa tak samo. Gdy polecona mama pierwszy raz opłaci doładowanie, webhook Stripe daje obu po `referral_bonus_pln` (domyślnie 5 zł, ustawienie w Płatnościach). Tabela `fk_referrals`.
- **Bony**: mama kupuje bon (20/50/100 zł) przez Stripe Checkout, webhook oznacza go jako opłacony i wysyła kod `FIKU-XXXX-XXXX` mailem do obdarowanej. Ta wpisuje kod w Portfelu i kwota trafia do jej portfela (bez terminu ważności). Tabela `fk_vouchers`.
- Schemat: `supabase/referrals-vouchers.sql` (po `billing.sql`).

## Abonament

Superadmin włącza w Płatnościach „Abonament w Piórniku” i ustawia cenę (np. 19 zł) oraz liczbę kolorowanek (np. 100). Mama wybiera abonament w Piórniku (Stripe Checkout, tryb subskrypcji). Każda opłacona faktura (`invoice.paid`) dopisuje do piórnika wartość N kolorowanek po aktualnej cenie, raz na fakturę. Rezygnacja działa z końcem opłaconego miesiąca, kredki zostają.
Schemat: `supabase/subscription.sql`. W Stripe webhook musi wysyłać też `invoice.paid`, `customer.subscription.updated` i `customer.subscription.deleted`.
