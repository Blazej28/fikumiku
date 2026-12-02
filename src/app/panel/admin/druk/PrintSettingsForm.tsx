"use client";
import Link from "next/link";
import { useState } from "react";

interface S { margin: number; product_net_pln: number; shipping_pln: number; vat: number; enabled: boolean }

const zl = (v: number) => `${v.toFixed(2).replace(".", ",")} zł`;

export default function PrintSettingsForm({ initial }: { initial: S }) {
  const [margin, setMargin] = useState(String(Math.round(initial.margin * 1000) / 10));
  const [product, setProduct] = useState(String(initial.product_net_pln));
  const [shipping, setShipping] = useState(String(initial.shipping_pln));
  const [vat, setVat] = useState(String(Math.round(initial.vat * 100)));
  const [enabled, setEnabled] = useState(initial.enabled);
  const [msg, setMsg] = useState("");

  const n = (s: string) => Number(s.replace(",", ".")) || 0;
  const cost = n(product) * (1 + n(vat) / 100) + n(shipping);
  const m = Math.min(0.89, n(margin) / 100);
  const price = Math.ceil(cost / (1 - m));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    const res = await fetch("/api/admin/print", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ margin_percent: margin, product_net_pln: product, shipping_pln: shipping, vat_percent: vat, enabled }),
    });
    const data = await res.json();
    setMsg(res.ok ? "Zapisane ✓" : data.error);
  }

  const field = (label: string, value: string, set: (v: string) => void, hint: string) => (
    <label className="grid gap-1">
      <span className="label">{label}</span>
      <input className="input" inputMode="decimal" value={value} onChange={(e) => set(e.target.value)} />
      <span className="text-xs text-muted">{hint}</span>
    </label>
  );

  return (
    <form onSubmit={save} className="grid max-w-3xl gap-6">
      <div>
        <Link href="/panel/admin" className="text-sm font-bold text-grape">← Superadmin</Link>
        <h1 className="text-3xl font-black">Druk i wysyłka książeczek</h1>
        <p className="mt-1 text-muted">Wydrukowana książeczka wysłana prosto do domu mamy (Gelato: drukarnia partnerska w Polsce, dostawa zwykle 3–5 dni). Dopóki druk jest wyłączony, mamy widzą „wkrótce” z ceną poniżej.</p>
      </div>
      <div className="card grid gap-4 p-6 sm:grid-cols-2">
        {field("Marża (%)", margin, setMargin, "Marża od ceny: cena = koszt ÷ (1 − marża). 33% daje ok. +49% do kosztu.")}
        {field("VAT (%)", vat, setVat, "Doliczany do ceny druku Gelato.")}
        {field("Druk w Gelato, netto (zł)", product, setProduct, "Softcover photo book: od 38,31 zł netto (cennik Gelato, grudzień 2026).")}
        {field("Wysyłka w Polsce, brutto (zł)", shipping, setShipping, "Szacunek do pierwszego zamówienia testowego.")}
        <label className="flex items-center gap-3 font-bold sm:col-span-2">
          <input type="checkbox" className="h-5 w-5 accent-grape" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
          Zamawianie włączone (bez zaznaczenia mamy widzą „wkrótce”)
        </label>
      </div>
      <div className="card grid gap-1 p-6">
        <p>Koszt: <b>{zl(cost)}</b> (druk z VAT + wysyłka)</p>
        <p>Cena dla mamy: <b className="text-2xl">{price} zł</b></p>
        <p className="text-muted">Zysk na egzemplarzu: {zl(price - cost)}</p>
      </div>
      <div className="flex items-center gap-4">
        <button className="btn-primary">Zapisz</button>
        {msg && <span className="font-bold">{msg}</span>}
      </div>
    </form>
  );
}
