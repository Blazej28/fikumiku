import { requireUser } from "@/lib/auth";
import { billingAvailable, credits, getSettings, kredki, myWallet, pagePrice, zl, type WalletTx } from "@/lib/billing";
import { stripeReady } from "@/lib/stripe";
import { supabaseServer } from "@/lib/supabase/server";
import TopUp from "./TopUp";

export const metadata = { title: "Piórnik" };
export const dynamic = "force-dynamic";

const KIND: Record<WalletTx["kind"], string> = { topup: "💳", charge: "🖍️", bonus: "🎁", adjust: "✏️", refund: "↩️" };

// Kredki are Fikumiku's tokens: 1 kredka = 1 coloring page. Money is kept in PLN
// underneath; here everything is shown in kredki.
const fmt = (n: number) => n.toLocaleString("pl-PL", { minimumFractionDigits: 0, maximumFractionDigits: Math.abs(n) < 1 ? 2 : 1 });

export default async function Pencilcase({ searchParams }: { searchParams: Promise<{ wplata?: string }> }) {
  const user = await requireUser();
  const { wplata } = await searchParams;
  const settings = await getSettings();

  if (!billingAvailable() || !settings.enabled) {
    return (
      <div className="card grid gap-2 p-6">
        <h1 className="text-3xl font-black">✏️ Piórnik</h1>
        <p className="text-muted">Na razie wszystko w Fikumiku jest bezpłatne. Rysujcie do woli! 🖍️</p>
      </div>
    );
  }

  const sb = await supabaseServer();
  const wallet = await myWallet(sb);
  const { data } = await sb.from("fk_wallet_tx").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(60);
  const history = (data ?? []) as WalletTx[];
  const price = pagePrice(settings);
  const balance = wallet?.balance_pln ?? 0;
  const left = credits(settings, balance);
  const inKredki = (pln: number) => (price > 0 ? pln / price : 0);

  return (
    <div className="grid gap-5">
      <h1 className="text-3xl font-black">✏️ Piórnik</h1>
      {wplata === "ok" && (
        <p className="rounded-2xl bg-mint-soft px-4 py-3 font-bold">Dziękujemy! Kredki pojawią się w piórniku za chwilę (przy przelewie do kilku minut). Odśwież stronę.</p>
      )}
      {wplata === "anulowana" && <p className="rounded-2xl bg-sun/30 px-4 py-3">Płatność anulowana, nic nie pobraliśmy.</p>}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="card p-6">
          <p className="text-sm font-bold text-muted">W piórniku</p>
          {wallet?.free ? (
            <p className="mt-1 text-4xl font-black">🖍️ bez limitu</p>
          ) : (
            <p className={`mt-1 text-4xl font-black ${left <= 0 ? "text-berry" : ""}`}>🖍️ {kredki(left)}</p>
          )}
          {!settings.blocking && <p className="mt-2 text-sm font-bold text-grape">Wersja testowa: rysujesz bez limitu, a licznik tylko pokazuje zużycie.</p>}
        </div>
        <div className="card p-6">
          <p className="text-sm font-bold text-muted">Jak to działa</p>
          <p className="mt-1 text-2xl font-black">1 kredka = 1 kolorowanka</p>
          <p className="text-sm text-muted">
            Kredka kosztuje ok. {zl(price)}. Rozmowa z Fiku zużywa tylko okruszki kredki. Bez abonamentu: płacisz za to, co narysujecie.
          </p>
        </div>
      </div>

      {!wallet?.free && (
        <div className="card grid gap-3 p-6">
          <h2 className="text-lg font-black">Dokup kredki</h2>
          <TopUp options={settings.topup_options} min={settings.min_topup_pln} ready={stripeReady()} pricePerKredka={price} />
        </div>
      )}

      <div className="card overflow-hidden">
        <h2 className="px-5 pt-5 text-lg font-black">Historia kredek</h2>
        {history.length === 0 ? (
          <p className="p-5 text-muted">Jeszcze nic.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="mt-3 w-full text-sm">
              <tbody>
                {history.map((t) => {
                  const k = inKredki(Number(t.amount_pln));
                  return (
                    <tr key={t.id} className="border-t border-line">
                      <td className="whitespace-nowrap px-5 py-2 text-muted">
                        {new Date(t.created_at).toLocaleString("pl-PL", { timeZone: "Europe/Warsaw", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                      </td>
                      <td className="px-3 py-2">{KIND[t.kind]} {t.note}</td>
                      <td className={`whitespace-nowrap px-3 py-2 text-right font-bold ${k > 0 ? "text-mint" : ""}`}>
                        {k > 0 ? "+" : "−"}
                        {Math.abs(k) < 0.01 ? "<0,01" : fmt(Math.abs(k))} kr.
                      </td>
                      <td className="whitespace-nowrap px-5 py-2 text-right text-muted">{fmt(Math.max(0, inKredki(Number(t.balance_after))))} kr.</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
