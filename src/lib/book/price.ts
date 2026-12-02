import "server-only";
import { billingAvailable, getSettings, myWallet, puzzlePrice } from "../billing";
import type { Store } from "../store/types";

/** Price of one activity-book page to show the mom, or null when she isn't charged. */
export async function bookPagePrice(store: Store): Promise<number | null> {
  if (!billingAvailable()) return null;
  const s = await getSettings();
  if (!s.enabled || (await store.isAdmin())) return null;
  const w = await myWallet();
  if (w?.free) return null;
  const p = puzzlePrice(s);
  return p > 0 ? p : null;
}
