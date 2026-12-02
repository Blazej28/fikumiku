import Link from "next/link";
import { notFound } from "next/navigation";
import { getStore, requireUser } from "@/lib/auth";
import { billingAvailable, getSettings, kredki, pagePrice, zl } from "@/lib/billing";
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
  const [walletsRes, txRes, imgRes, spentRes] = await Promise.all([
    sb.rpc("fk_admin_wallets"),
    sb.from("fk_wallet_tx").select("kind, amount_pln, cost_usd").gte("created_at", start).limit(50000),
    sb.from("fk_usage").select("cost_usd").eq("kind", "image").gte("created_at", start).limit(10000),
    sb.from("fk_wallet_tx").select("user_id, amount_pln, created_at").eq("kind", "charge").limit(200000),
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
  // Ranking: who used the most kredki (week from Monday, this month, in total).
  const now = new Date();
  const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  const monthStart = new Date(start);
  const emails = new Map(wallets.map((w) => [w.user_id, w.email]));
  const spent = new Map<string, { week: number; month: number; total: number }>();
  for (const t of (spentRes.data ?? []) as { user_id: string; amount_pln: number; created_at: string }[]) {
    const r = spent.get(t.user_id) ?? { week: 0, month: 0, total: 0 };
    const used = -Number(t.amount_pln);
    const at = new Date(t.created_at);
    r.total += used;
    if (at >= monthStart) r.month += used;
    if (at >= weekStart) r.week += used;
    spent.set(t.user_id, r);
  }
  const ranking = [...spent.entries()].map(([id, r]) => ({ id, email: emails.get(id) ?? id, ...r })).sort((a, b) => b.total - a.total);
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

      <div className="card overflow-hidden">
        <h2 className="px-5 pt-5 text-lg font-black">Kto ile zużył kredek</h2>
        <p className="px-5 text-sm text-muted">Widoczne tylko dla superadmina. Mamy w piórniku widzą tylko, ile kredek im zostało.</p>
        {ranking.length === 0 ? (
          <p className="p-5 text-muted">Jeszcze nikt nic nie zużył.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="mt-3 w-full text-sm">
              <thead>
                <tr className="text-left text-muted">
                  <th className="px-5 py-2">Mama</th>
                  <th className="px-3 py-2 text-right">Ten tydzień</th>
                  <th className="px-3 py-2 text-right">Ten miesiąc</th>
                  <th className="px-5 py-2 text-right">Razem</th>
                </tr>
              </thead>
              <tbody>
                {ranking.map((r) => (
                  <tr key={r.id} className="border-t border-line">
                    <td className="px-5 py-2">{r.email}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-right">{kredki(r.week)}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-right">{kredki(r.month)}</td>
                    <td className="whitespace-nowrap px-5 py-2 text-right font-bold">{kredki(r.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="text-sm text-muted">
        Konto superadmina nie płaci. Opłata pobiera się automatycznie w bazie przy każdym wywołaniu AI (trigger na fk_usage), więc liczą się też
        kolorowanki ze zdjęć przysłanych mailem.
      </p>
    </div>
  );
}
