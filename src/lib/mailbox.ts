import "server-only";
import { randomBytes } from "crypto";
import { supabaseEnabled } from "./config";
import { supabaseServer } from "./supabase/server";
import type { AppUser } from "./types";

export const MAIL_DOMAIN = (process.env.MAIL_DOMAIN ?? "fikumiku.studio").toLowerCase();
export const mailboxAddress = (alias: string) => `${alias}@${MAIL_DOMAIN}`;

/** First word of the name, ASCII only: "Błażej Dąbrowski" → "blazej". */
function firstName(name: string) {
  const first = name.trim().split(/\s+/)[0] ?? "";
  return first
    .replace(/[łŁ]/g, "l")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 20);
}

// Addresses that must never belong to one parent.
const RESERVED = new Set(["kontakt", "admin", "biuro", "info", "pomoc", "support", "noreply", "no-reply", "poczta", "fiku", "fikumiku", "mama", "postmaster", "abuse", "hello"]);

function suffix() {
  const abc = "abcdefghjkmnpqrstuvwxyz23456789";
  return [...randomBytes(2)].map((b) => abc[b % abc.length]).join("");
}

/** Plain first name when free ("blazej"), otherwise with a short tag ("blazej-k7"). */
function candidates(name: string): string[] {
  const base = firstName(name);
  const plain = base.length >= 3 && !RESERVED.has(base) ? [base] : [];
  return [...plain, ...Array.from({ length: 5 }, () => `${base || "mama"}-${suffix()}`)];
}

/** The parent's personal photo address (created on first use), or null when unavailable. */
export async function getMailbox(user: AppUser): Promise<string | null> {
  if (!supabaseEnabled()) return null;
  const sb = await supabaseServer();
  const read = async () => (await sb.from("fk_mailboxes").select("alias").eq("user_id", user.id).maybeSingle()).data?.alias as string | undefined;
  const existing = await read();
  if (existing) return mailboxAddress(existing);
  for (const alias of candidates(user.name)) {
    const { error } = await sb.from("fk_mailboxes").insert({ user_id: user.id, alias });
    if (!error) break;
    if (error.code !== "23505") {
      console.error("mailbox", error.message);
      return null;
    }
  }
  const alias = await read();
  return alias ? mailboxAddress(alias) : null;
}
