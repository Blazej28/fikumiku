import "server-only";
import { supabaseEnabled } from "./config";
import { supabaseServer } from "./supabase/server";
import type { AppUser } from "./types";

export const LIMITS = { invite: 5, pdf: 10 } as const;
type Kind = keyof typeof LIMITS;

export const validEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

/**
 * Daily cap on e-mails a parent sends to other people, so the domain can't be
 * used for spam. Returns an error message, or null when the send is allowed
 * (and records it).
 */
export async function claimSend(user: AppUser, kind: Kind, to: string): Promise<string | null> {
  if (!supabaseEnabled()) return null;
  const sb = await supabaseServer();
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count, error } = await sb.from("fk_sent_mail").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("kind", kind).gte("created_at", since);
  if (error) {
    console.error("sentMail", error.message);
    return "Wysyłka do innych osób nie jest jeszcze włączona.";
  }
  if ((count ?? 0) >= LIMITS[kind]) return `Na dziś to już limit (${LIMITS[kind]} na dobę). Spróbuj jutro.`;
  const ins = await sb.from("fk_sent_mail").insert({ user_id: user.id, kind, to_email: to });
  if (ins.error) {
    console.error("sentMail", ins.error.message);
    return "Nie udało się wysłać. Spróbuj za chwilę.";
  }
  return null;
}
