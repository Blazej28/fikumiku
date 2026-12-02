import Link from "next/link";
import { billingAvailable, credits, getSettings, kredki, myWallet, zl } from "@/lib/billing";

// Credits counter in the panel sidebar: how many coloring pages the wallet still covers.
export default async function CreditsBadge({ isAdmin }: { isAdmin: boolean }) {
  if (!billingAvailable()) return null;
  const settings = await getSettings();
  if (!settings.enabled) return null;
  const wallet = isAdmin ? null : await myWallet();
  const unlimited = isAdmin || wallet?.free;
  const balance = wallet?.balance_pln ?? 0;
  const left = credits(settings, balance);
  const low = !unlimited && left < 5;

  return (
    <Link href="/panel/portfel" className={`card block px-4 py-3 transition hover:-translate-y-0.5 ${low ? "border-berry" : ""}`}>
      <p className="text-xs font-bold text-muted">Twoje kredki</p>
      {unlimited ? (
        <p className="text-xl font-black">🖍️ bez limitu</p>
      ) : (
        <>
          <p className={`text-xl font-black ${low ? "text-berry" : ""}`}>🖍️ {kredki(left)}</p>
          <p className="text-xs text-muted">
            {zl(Math.max(balance, 0))} · 1 kredka = 1 kolorowanka
          </p>
        </>
      )}
      {!settings.blocking && <p className="mt-1 text-xs font-bold text-grape">Wersja testowa: rysujesz bez limitu</p>}
    </Link>
  );
}
