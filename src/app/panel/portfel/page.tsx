import { requireUser } from "@/lib/auth";
import { billingAvailable, credits, getSettings, kredki, myWallet, pagePrice, zl, type WalletTx } from "@/lib/billing";
import { stripeReady } from "@/lib/stripe";
import { supabaseServer } from "@/lib/supabase/server";
import TopUp from "./TopUp";

export const metadata = { title: "Portfel" };
export const dynamic = "force-dynamic";

const KIND: Record<WalletTx["kind"], string> = { topup: "💳", charge: "🖍️", bonus: "🎁", adjust: "✏️", refund: "↩️" };

export default async function Wallet({ searchParams }: { searchParams: Promise<{ wplata?: string }> }) {
  const user = await requireUser();
  const { wplata } = await searchParams;
  const settings = await getSettings();

  if (!billingAvailable() || !settings.enabled) {
    return (
      <div className="card grid gap-2 p-6">
        <h1 className="text-3xl font-black">Portfel</h1>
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
  const pages = credits(settings, balance);

  return (
    <div className="grid gap-5">
      <h1 className="text-3xl font-black">Portfel</h1>
      {wplata === "ok" && (
        <p className="rounded-2xl bg-mint-soft px-4 py-3 font-bold">Dziękujemy! Wpłata pojawi się w portfelu za chwilę (przy przelewie do kilku minut). Odśwież stronę.</p>
      )}
      {wplata === "anulowana" && <p className="rounded-2xl bg-sun/30 px-4 py-3">Płatność anulowana, nic nie pobraliśmy.</p>}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="card p-6">
          <p className="text-sm font-bold text-muted">Twoje kredki</p>
          {wallet?.free ? (
            <p className="mt-1 text-4xl font-black">🖍️ bez limitu</p>
          ) : (
            <>
              <p className={`mt-1 text-4xl font-black ${pages <= 0 ? "text-berry" : ""}`}>🖍️ {kredki(pages)}</p>
              <p className="text-sm text-muted">{zl(Math.max(balance, 0))} na koncie · 1 kredka = 1 kolorowanka</p>
            </>
          )}
          {!settings.blocking && <p className="mt-2 text-sm font-bold text-grape">Wersja testowa: rysujesz bez limitu, a licznik tylko pokazuje zużycie.</p>}
        </div>
        <div className="card p-6">
          <p className="text-sm font-bold text-muted">Cennik</p>
          <p className="mt-1 text-2xl font-black">ok. {zl(price)} <span className="text-base font-bold text-muted">za kolorowankę</span></p>
          <p className="text-sm text-muted">Rozmowa z Fiku to ułamki grosza. Płacisz tylko za to, co narysujecie, bez abonamentu.</p>
        </div>
      </div>

      {!wallet?.free && (
        <div className="card grid gap-3 p-6">
          <h2 className="text-lg font-black">Doładuj portfel</h2>
          <TopUp options={settings.topup_options} min={settings.min_topup_pln} ready={stripeReady()} />
        </div>
      )}

      <div className="card overflow-hidden">
        <h2 className="px-5 pt-5 text-lg font-black">Historia</h2>
        {history.length === 0 ? (
          <p className="p-5 text-muted">Jeszcze nic.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="mt-3 w-full text-sm">
              <tbody>
                {history.map((t) => (
                  <tr key={t.id} className="border-t border-line">
                    <td className="whitespace-nowrap px-5 py-2 text-muted">
                      {new Date(t.created_at).toLocaleString("pl-PL", { timeZone: "Europe/Warsaw", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                    </td>
                    <td className="px-3 py-2">{KIND[t.kind]} {t.note}</td>
                    <td className={`whitespace-nowrap px-3 py-2 text-right font-bold ${Number(t.amount_pln) > 0 ? "text-mint" : ""}`}>
                      {Number(t.amount_pln) > 0 ? "+" : "−"}
                      {zl(Math.abs(Number(t.amount_pln)), Math.abs(Number(t.amount_pln)) < 0.01 ? 4 : 2)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-2 text-right text-muted">{zl(Number(t.balance_after))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
