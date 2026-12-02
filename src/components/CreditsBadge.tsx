import Link from "next/link";
import { billingAvailable, getSettings, kredki, myWallet } from "@/lib/billing";
import { supabaseServer } from "@/lib/supabase/server";

// Sidebar counter. Spending is never shown to moms (only what is left).
// Prepaid phase (blocking on): kredki left in the piórnik. 1 kredka = 1 zł.
export default async function CreditsBadge({ isAdmin }: { isAdmin: boolean }) {
  if (!billingAvailable()) return null;
  const settings = await getSettings();
  if (!settings.enabled) return null;
  const sb = await supabaseServer();
  const wallet = isAdmin ? null : await myWallet(sb);
  const unlimited = isAdmin || wallet?.free;

  if (!settings.blocking || unlimited) {
    return (
      <Link href="/panel/piornik" className="card block px-4 py-3 transition hover:-translate-y-0.5">
        <p className="text-xs font-bold text-muted">Twój piórnik</p>
        <p className="text-xl font-black">🖍️ bez limitu</p>
      </Link>
    );
  }

  const left = Math.max(wallet?.balance_pln ?? 0, 0);
  const low = left < 1;
  return (
    <Link href="/panel/piornik" className={`card block px-4 py-3 transition hover:-translate-y-0.5 ${low ? "border-berry" : ""}`}>
      <p className="text-xs font-bold text-muted">Twój piórnik</p>
      <p className={`text-xl font-black ${low ? "text-berry" : ""}`}>🖍️ {kredki(left)}</p>
      <p className="text-xs text-muted">zostało do zużycia</p>
    </Link>
  );
}
