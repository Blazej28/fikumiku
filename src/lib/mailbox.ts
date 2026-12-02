import "server-only";
import { randomBytes } from "crypto";
import { supabaseEnabled } from "./config";
import { supabaseServer } from "./supabase/server";
import type { AppUser } from "./types";

export const MAIL_DOMAIN = (process.env.MAIL_DOMAIN ?? "fikumiku.studio").toLowerCase();
export const mailboxAddress = (alias: string) => `${alias}@${MAIL_DOMAIN}`;

function slug(name: string) {
  return (
    name
      .replace(/[łŁ]/g, "l")
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 20) || "mama"
  );
}

function suffix() {
  const abc = "abcdefghjkmnpqrstuvwxyz23456789";
  return [...randomBytes(5)].map((b) => abc[b % abc.length]).join("");
}

/** The parent's personal photo address (created on first use), or null when unavailable. */
export async function getMailbox(user: AppUser): Promise<string | null> {
  if (!supabaseEnabled()) return null;
  const sb = await supabaseServer();
  const read = async () => (await sb.from("fk_mailboxes").select("alias").eq("user_id", user.id).maybeSingle()).data?.alias as string | undefined;
  const existing = await read();
  if (existing) return mailboxAddress(existing);
  for (let i = 0; i < 3; i++) {
    const { error } = await sb.from("fk_mailboxes").insert({ user_id: user.id, alias: `${slug(user.name)}-${suffix()}` });
    if (!error) break;
    if (error.code !== "23505") {
      console.error("mailbox", error.message);
      return null;
    }
  }
  const alias = await read();
  return alias ? mailboxAddress(alias) : null;
}
