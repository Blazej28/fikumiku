import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHmac, randomUUID, timingSafeEqual } from "crypto";
import bcrypt from "bcryptjs";
import { config, supabaseEnabled } from "./config";
import { supabaseServer } from "./supabase/server";
import { LocalStore, withDb } from "./store/local";
import { SupabaseStore } from "./store/supabase";
import type { Store } from "./store/types";
import type { AppUser } from "./types";
import { ensureStarter } from "./starter";

const COOKIE = "fk_session";

function sign(value: string) {
  return createHmac("sha256", config.sessionSecret).update(value).digest("base64url");
}

function verify(token: string): string | null {
  const [id, sig] = token.split(".");
  if (!id || !sig) return null;
  const expected = Buffer.from(sign(id));
  const given = Buffer.from(sig);
  return expected.length === given.length && timingSafeEqual(expected, given) ? id : null;
}

export async function getUser(): Promise<AppUser | null> {
  if (supabaseEnabled()) {
    const sb = await supabaseServer();
    const { data } = await sb.auth.getUser();
    if (!data.user) return null;
    const meta = data.user.user_metadata ?? {};
    return {
      id: data.user.id,
      email: data.user.email ?? "",
      name: (meta.name as string) || (meta.full_name as string) || (data.user.email ?? "").split("@")[0],
      starter: Boolean(data.user.app_metadata?.fk_starter),
    };
  }
  const token = (await cookies()).get(COOKIE)?.value;
  const id = token ? verify(token) : null;
  if (!id) return null;
  const u = await withDb((db) => db.users.find((x) => x.id === id));
  return u ? { id: u.id, email: u.email, name: u.name } : null;
}

export async function requireUser(): Promise<AppUser> {
  const user = await getUser();
  if (!user) redirect("/logowanie");
  await ensureStarter(user); // first visit: sample kids and example projects
  return user;
}

export async function getStore(user: AppUser): Promise<Store> {
  if (supabaseEnabled()) return new SupabaseStore(await supabaseServer(), user.id);
  return new LocalStore(user.id);
}

/** For API routes: returns user + store or null (caller answers 401). */
export async function apiContext(): Promise<{ user: AppUser; store: Store } | null> {
  const user = await getUser();
  if (!user) return null;
  return { user, store: await getStore(user) };
}

// ---- Local (demo) accounts. In Supabase mode the browser talks to Supabase Auth directly.

async function setSession(id: string) {
  (await cookies()).set(COOKIE, `${id}.${sign(id)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function localRegister(email: string, password: string, name: string): Promise<string | null> {
  email = email.trim().toLowerCase();
  if (!email.includes("@")) return "Podaj poprawny e-mail.";
  if (password.length < 8) return "Hasło musi mieć co najmniej 8 znaków.";
  const hash = await bcrypt.hash(password, 10);
  const result = await withDb((db) => {
    if (db.users.some((u) => u.email === email)) return null;
    const user = { id: randomUUID(), email, name: name.trim() || email.split("@")[0], password_hash: hash, created_at: new Date().toISOString() };
    db.users.push(user);
    return user.id;
  }, true);
  if (!result) return "Konto z tym e-mailem już istnieje.";
  await setSession(result);
  return null;
}

export async function localLogin(email: string, password: string): Promise<string | null> {
  email = email.trim().toLowerCase();
  const u = await withDb((db) => db.users.find((x) => x.email === email));
  if (!u || !(await bcrypt.compare(password, u.password_hash))) return "Nieprawidłowy e-mail lub hasło.";
  await setSession(u.id);
  return null;
}

export async function logout() {
  if (supabaseEnabled()) {
    const sb = await supabaseServer();
    await sb.auth.signOut();
  }
  (await cookies()).delete(COOKIE);
}
