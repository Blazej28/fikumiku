import { requireUser } from "@/lib/auth";
import { billingAvailable, getSettings, kredki, myWallet, pagePrice, usageSummary, type WalletTx } from "@/lib/billing";
import { stripeReady } from "@/lib/stripe";
import { supabaseServer } from "@/lib/supabase/server";
import TopUp from "./TopUp";
import { Referral, Vouchers } from "./Gifts";
import Plan from "./Plan";

export const metadata = { title: "Piórnik" };
export const dynamic = "force-dynamic";

const KIND: Record<WalletTx["kind"], string> = { topup: "💳", charge: "🖍️", bonus: "🎁", adjust: "✏️", refund: "↩️" };

// Kredki are Fikumiku's tokens: 1 kredka = 1 zł. In the test phase the piórnik
// shows how many were used; once blocking is on it also shows what is left.
const num = (n: number) => n.toLocaleString("pl-PL", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function Stat({ label, value, strong = false }: { label: string; value: number; strong?: boolean }) {
  return (
    <div className={`card p-5 ${strong ? "bg-grape-soft" : ""}`}>
      <p className="text-sm font-bold text-muted">{label}</p>
      <p className="mt-1 text-3xl font-black">🖍️ {num(value)}</p>
      <p className="text-sm text-muted">kredek</p>
    </div>
  );
}

export default async function Pencilcase({ searchParams }: { searchParams: Promise<{ wplata?: string; bon?: string; kod?: string; abonament?: string }> }) {
  const user = await requireUser();
  const { wplata, bon, kod, abonament } = await searchParams;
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
  const [wallet, used, { data }] = await Promise.all([
    myWallet(sb),
    usageSummary(sb, user.id),
    sb.from("fk_wallet_tx").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(60),
  ]);
  const history = (data ?? []) as WalletTx[];
  // Gifts: tables from referrals-vouchers.sql (empty lists until it is run).
  const [{ data: bought }, { count: rewarded }, { data: subscription }] = await Promise.all([
    sb.from("fk_vouchers").select("code, amount_pln, recipient_email, status, created_at").eq("buyer_id", user.id).order("created_at", { ascending: false }).limit(20),
    sb.from("fk_referrals").select("referred_id", { count: "exact", head: true }).eq("referrer_id", user.id).not("rewarded_at", "is", null),
    sb.from("fk_subscriptions").select("status, cancel_at_period_end, current_period_end, pages, price_pln").eq("user_id", user.id).maybeSingle(),
  ]);
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "https://fikumiku.studio";
  const prepaid = settings.blocking && !wallet?.free;
  const left = Math.max(wallet?.balance_pln ?? 0, 0);

  return (
    <div className="grid gap-5">
      <h1 className="text-3xl font-black">✏️ Piórnik</h1>
      {wplata === "ok" && (
        <p className="rounded-2xl bg-mint-soft px-4 py-3 font-bold">Dziękujemy! Kredki pojawią się w piórniku za chwilę (przy przelewie do kilku minut). Odśwież stronę.</p>
      )}
      {abonament === "ok" && <p className="rounded-2xl bg-mint-soft px-4 py-3 font-bold">Dziękujemy! Abonament jest aktywny, a kredki pojawią się w piórniku za chwilę.</p>}
      {bon === "kupiony" && <p className="rounded-2xl bg-mint-soft px-4 py-3 font-bold">Dziękujemy! Bon poleci mailem do obdarowanej osoby, gdy płatność się potwierdzi.</p>}
      {wplata === "anulowana" && <p className="rounded-2xl bg-sun/30 px-4 py-3">Płatność anulowana, nic nie pobraliśmy.</p>}

      {prepaid && (
        <div className="card p-6">
          <p className="text-sm font-bold text-muted">Zostało w piórniku</p>
          <p className={`mt-1 text-4xl font-black ${left < 1 ? "text-berry" : ""}`}>🖍️ {kredki(left)}</p>
        </div>
      )}

      <div>
        <h2 className="mb-3 text-lg font-black">Zużyte kredki</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Stat label="W tym tygodniu" value={used.week} />
          <Stat label="W tym miesiącu" value={used.month} strong />
          <Stat label="Od początku" value={used.total} />
        </div>
        {!prepaid && <p className="mt-3 text-sm font-bold text-grape">Wersja testowa: rysujecie bez limitu, a piórnik pokazuje, ile kredek zużyliście.</p>}
      </div>

      <div className="card p-6">
        <p className="text-sm font-bold text-muted">Jak to działa</p>
        <p className="mt-1 text-xl font-black">1 kredka = 1 zł</p>
        <p className="text-sm text-muted">
          Kolorowanka zużywa ok. {kredki(pagePrice(settings))}, a rozmowa z Fiku tylko okruszki kredki. {settings.sub_enabled ? "Płacisz kredkami za to, co narysujecie, albo wybierasz abonament." : "Bez abonamentu: liczy się tylko to, co narysujecie."}
        </p>
      </div>

      {prepaid && (
        <div className="card grid gap-3 p-6">
          <h2 className="text-lg font-black">Dokup kredki</h2>
          <TopUp options={settings.topup_options} min={settings.min_topup_pln} ready={stripeReady()} />
        </div>
      )}

      {settings.sub_enabled && !wallet?.free && (
        <Plan price={settings.sub_price_pln} pages={settings.sub_pages} worth={settings.sub_pages * pagePrice(settings)} sub={subscription ?? null} ready={stripeReady()} />
      )}
      {settings.referral_bonus_pln > 0 && <Referral link={`${site}/logowanie?tryb=rejestracja&polecenie=${user.id}`} bonus={settings.referral_bonus_pln} rewarded={rewarded ?? 0} />}
      <Vouchers canBuy={stripeReady()} bought={(bought ?? []) as never} initialCode={(kod ?? "").slice(0, 20)} />

      <div className="card overflow-hidden">
        <h2 className="px-5 pt-5 text-lg font-black">Historia kredek</h2>
        {history.length === 0 ? (
          <p className="p-5 text-muted">Jeszcze nic.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="mt-3 w-full text-sm">
              <tbody>
                {history.map((t) => {
                  const k = Number(t.amount_pln);
                  return (
                    <tr key={t.id} className="border-t border-line">
                      <td className="whitespace-nowrap px-5 py-2 text-muted">
                        {new Date(t.created_at).toLocaleString("pl-PL", { timeZone: "Europe/Warsaw", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                      </td>
                      <td className="px-3 py-2">{KIND[t.kind]} {t.note}</td>
                      <td className={`whitespace-nowrap px-5 py-2 text-right font-bold ${k > 0 ? "text-mint" : ""}`}>
                        {k > 0 ? "+" : "−"}
                        {Math.abs(k) < 0.01 ? "<0,01" : num(Math.abs(k))}
                      </td>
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
