"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { BillingSettings } from "@/lib/billing";

const zl = (v: number) => `${v.toLocaleString("pl-PL", { minimumFractionDigits: 2, maximumFractionDigits: 3 })} zł`;

export default function SettingsForm({ initial, avgImageCostUsd }: { initial: BillingSettings; avgImageCostUsd: number | null }) {
  const router = useRouter();
  const [s, setS] = useState({
    ...initial,
    page_price_pln: initial.page_price_pln === null ? "" : String(initial.page_price_pln),
    topup_options: initial.topup_options.join(", "),
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const set = (k: string, v: unknown) => setS((x) => ({ ...x, [k]: v }));
  const n = (v: unknown) => Number(String(v).replace(",", ".")) || 0;

  // Same formula as the database (private.fk_price).
  const preview = useMemo(() => {
    const cost = n(s.est_image_cost_usd) * n(s.usd_pln);
    const m = n(s.margin_percent) / 100;
    const net = s.margin_mode === "markup" ? cost * (1 + m) : cost / (1 - m);
    const auto = (net / (1 - n(s.fee_percent) / 100)) * (1 + n(s.vat_percent) / 100);
    const price = s.page_price_pln ? n(s.page_price_pln) : auto;
    const netAfter = (price / (1 + n(s.vat_percent) / 100)) * (1 - n(s.fee_percent) / 100);
    // A gift worth $10 of revenue: how many coloring pages, and what they cost you.
    const giftPln = 10 * n(s.usd_pln);
    const giftPages = price > 0 ? Math.floor(giftPln / price) : 0;
    return {
      cost, price, profit: netAfter - cost, marginReal: netAfter > 0 ? ((netAfter - cost) / netAfter) * 100 : 0,
      giftPln, giftPages, giftCostUsd: giftPages * n(s.est_image_cost_usd),
      puzzle: (price * n(s.puzzle_price_percent)) / 100,
    };
  }, [s]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    const res = await fetch("/api/admin/billing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "settings", settings: s }) });
    const data: { error?: string; warning?: string } = await res.json();
    setBusy(false);
    setMsg(res.ok ? data.warning ?? "Zapisane." : data.error ?? "Nie udało się.");
    if (res.ok) router.refresh();
  }

  const field = (label: string, key: keyof typeof s, hint?: string) => (
    <label className="grid gap-1 text-sm">
      <span className="font-bold">{label}</span>
      <input className="input" value={String(s[key] ?? "")} onChange={(e) => set(key, e.target.value)} />
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </label>
  );

  return (
    <form onSubmit={save} className="card grid gap-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-black">Cennik</h2>
        <div className="flex flex-wrap gap-4">
          <label className="flex items-center gap-2 font-bold">
            <input type="checkbox" className="h-5 w-5" checked={s.enabled} onChange={(e) => set("enabled", e.target.checked)} />
            Licznik kredek i opłaty
          </label>
          <label className="flex items-center gap-2 font-bold">
            <input type="checkbox" className="h-5 w-5" checked={s.blocking} disabled={!s.enabled} onChange={(e) => set("blocking", e.target.checked)} />
            Blokuj, gdy kredki się skończą
          </label>
          <label className="flex items-center gap-2 font-bold">
            <input type="checkbox" className="h-5 w-5" checked={s.sub_enabled} disabled={!s.enabled} onChange={(e) => set("sub_enabled", e.target.checked)} />
            Abonament w Piórniku
          </label>
        </div>
      </div>
      {!s.enabled ? (
        <p className="rounded-2xl bg-sun/30 px-4 py-2 text-sm">Wyłączone: mamy nie widzą licznika, nic nie jest liczone ani blokowane.</p>
      ) : !s.blocking ? (
        <p className="rounded-2xl bg-grape-soft px-4 py-2 text-sm">Wersja testowa: licznik kredek działa i pokazuje zużycie, ale nikt nie jest blokowany (saldo może zejść poniżej zera).</p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {field("Marża %", "margin_percent")}
        <label className="grid gap-1 text-sm">
          <span className="font-bold">Jak liczyć marżę</span>
          <select className="input" value={s.margin_mode} onChange={(e) => set("margin_mode", e.target.value)}>
            <option value="margin">od ceny (koszt ÷ 0,67)</option>
            <option value="markup">narzut na koszt (koszt × 1,33)</option>
          </select>
        </label>
        {field("Kurs USD → zł", "usd_pln")}
        {field("VAT %", "vat_percent", "0, jeśli nie jesteś płatnikiem VAT")}
        {field("Prowizja płatności %", "fee_percent", "Stripe: BLIK / karta ok. 1,5–2,5%")}
        {field("Stała cena kolorowanki (zł)", "page_price_pln", "puste = liczona z prawdziwego kosztu")}
        {field("Activity book: % ceny kolorowanki", "puzzle_price_percent", "za każdą stronę z zadaniami; 50 = połowa")}
        {field("Szacunkowy koszt obrazka ($)", "est_image_cost_usd", avgImageCostUsd ? `w tym miesiącu średnio $${avgImageCostUsd.toFixed(4)}` : undefined)}
        {field("Kredki na start", "signup_bonus_pln", "każda nowa mama dostaje je przy pierwszym wejściu (1 kredka = 1 zł)")}
        {field("Bonus za polecenie (zł)", "referral_bonus_pln", "dla każdej z dwóch mam, po pierwszym doładowaniu poleconej")}
        {field("Abonament: cena miesięczna (zł)", "sub_price_pln", "brutto, np. 19")}
        {field("Abonament: kolorowanek w miesiącu", "sub_pages", "co miesiąc tyle kolorowanek trafia do piórnika, wg aktualnej ceny")}
        {field("Najmniejsze doładowanie (zł)", "min_topup_pln")}
        {field("Przyciski doładowań (zł)", "topup_options", "np. 20, 50, 100")}
        {field("Limit zdjęć na mamę", "photo_limit", "tyle zdjęć mama może trzymać w zakładce „Zdjęcia” (własne z bajek i od rodziny); po przekroczeniu widzi prośbę o kontakt")}
      </div>

      <div className="rounded-2xl bg-grape-soft px-4 py-3 text-sm">
        Kolorowanka: koszt AI <b>{zl(preview.cost)}</b> → mama płaci <b>{zl(preview.price)}</b> brutto → po VAT i prowizji zostaje Ci{" "}
        <b>{zl(preview.profit)}</b> zysku ({preview.marginReal.toFixed(0)}% ceny netto).
        <br />
        Przykład: prezent za <b>$10</b> = <b>{zl(preview.giftPln).replace("zł", "kredek")}</b> (1 kredka = 1 zł) ≈ <b>{preview.giftPages} kolorowanek</b>. Koszt AI dla Ciebie: ok.{" "}
        <b>${preview.giftCostUsd.toFixed(2)}</b>.
        <br />
        Activity book: strona z zadaniami kosztuje mamę <b>{zl(preview.puzzle)}</b> (Ciebie nic, bo zadania układa kod), np. 20 stron = <b>{zl(preview.puzzle * 20)}</b>.
      </div>

      <div className="flex items-center gap-3">
        <button className="btn-primary" disabled={busy}>{busy ? "Zapisuję…" : "Zapisz cennik"}</button>
        {msg && <span className="text-sm font-bold">{msg}</span>}
      </div>
    </form>
  );
}
