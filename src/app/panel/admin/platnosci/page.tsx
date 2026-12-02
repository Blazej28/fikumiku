import Link from "next/link";
import { notFound } from "next/navigation";
import { getStore, requireUser } from "@/lib/auth";
import { billingAvailable, getSettings, pagePrice, zl } from "@/lib/billing";
import { stripeReady } from "@/lib/stripe";
import { supabaseServer } from "@/lib/supabase/server";
import SettingsForm from "./SettingsForm";
import Wallets, { type AdminWallet } from "./Wallets";

export const metadata = { title: "Superadmin – płatności" };
export const dynamic = "force-dynamic";

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="card p-5">
      <p className="text-sm font-bold text-muted">{label}</p>
      <p className="mt-1 text-3xl font-black">{value}</p>
      {sub && <p className="text-sm text-muted">{sub}</p>}
    </div>
  );
}

export default async function AdminBilling() {
  const user = await requireUser();
  const store = await getStore(user);
  if (!(await store.isAdmin())) notFound();
  if (!billingAvailable()) return <p className="card p-6">Płatności działają tylko z bazą Supabase.</p>;

  const sb = await supabaseServer();
  const settings = await getSettings(sb);
  const start = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
  const [walletsRes, txRes, imgRes] = await Promise.all([
    sb.rpc("fk_admin_wallets"),
    sb.from("fk_wallet_tx").select("kind, amount_pln, cost_usd").gte("created_at", start).limit(50000),
    sb.from("fk_usage").select("cost_usd").eq("kind", "image").gte("created_at", start).limit(10000),
  ]);
  const tableMissing = Boolean(walletsRes.error && /fk_admin_wallets|does not exist|schema cache/i.test(walletsRes.error.message));
  const wallets = ((walletsRes.data ?? []) as AdminWallet[]).map((w) => ({
    ...w,
    balance_pln: Number(w.balance_pln),
    topups_pln: Number(w.topups_pln),
    charges_pln: Number(w.charges_pln),
    cost_usd: Number(w.cost_usd),
  }));
  const tx = (txRes.data ?? []) as { kind: string; amount_pln: number; cost_usd: number | null }[];
  const topups = tx.filter((t) => t.kind === "topup").reduce((a, t) => a + Number(t.amount_pln), 0);
  const charges = tx.filter((t) => t.kind === "charge").reduce((a, t) => a - Number(t.amount_pln), 0);
  const costPln = tx.filter((t) => t.kind === "charge").reduce((a, t) => a + Number(t.cost_usd ?? 0), 0) * settings.usd_pln;
  const net = (charges / (1 + settings.vat_percent / 100)) * (1 - settings.fee_percent / 100);
  const imgs = (imgRes.data ?? []) as { cost_usd: number }[];
  const avg = imgs.length ? imgs.reduce((a, r) => a + Number(r.cost_usd), 0) / imgs.length : null;

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-grape">Superadmin</p>
          <h1 className="text-3xl font-black">Płatności i piórniki (kredki)</h1>
        </div>
        <Link className="btn-soft" href="/panel/admin">← Koszty AI</Link>
      </div>

      {tableMissing && (
        <p className="rounded-2xl bg-berry/10 px-4 py-3 font-bold text-berry">Brakuje tabel płatności. Uruchom supabase/billing.sql w Supabase SQL Editor.</p>
      )}
      {!stripeReady() && (
        <p className="rounded-2xl bg-sun/30 px-4 py-3 text-sm">
          Stripe nie jest jeszcze podłączony: dodaj na Vercelu <b>STRIPE_SECRET_KEY</b> i <b>STRIPE_WEBHOOK_SECRET</b> (webhook na
          https://fikumiku.studio/api/billing/webhook). Do tego czasu mamy nie mogą doładować kredek.
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Wpłaty w tym miesiącu" value={zl(topups)} />
        <Stat label="Pobrane za kolorowanki" value={zl(charges)} sub={`netto po VAT i prowizji ${zl(net)}`} />
        <Stat label="Koszt AI (opłacone)" value={zl(costPln)} />
        <Stat label="Zysk" value={zl(net - costPln)} sub={net > 0 ? `${(((net - costPln) / net) * 100).toFixed(0)}% ceny netto` : undefined} />
      </div>

      <SettingsForm initial={settings} avgImageCostUsd={avg} />
      <Wallets wallets={wallets} usdPln={settings.usd_pln} pagePrice={pagePrice(settings)} />

      <p className="text-sm text-muted">
        Konto superadmina nie płaci. Opłata pobiera się automatycznie w bazie przy każdym wywołaniu AI (trigger na fk_usage), więc liczą się też
        kolorowanki ze zdjęć przysłanych mailem.
      </p>
    </div>
  );
}
