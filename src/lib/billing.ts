import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseEnabled } from "./config";
import { supabaseServer } from "./supabase/server";
import { supabaseAdmin, adminReady } from "./supabase/admin";

// Prepaid wallet in PLN. Charges happen in the database (trigger on fk_usage,
// see supabase/billing.sql), so every AI call is billed exactly once, whichever
// code path made it. This file only reads prices and checks the balance
// before expensive work starts.

export interface BillingSettings {
  enabled: boolean; // count charges and show the credits counter
  blocking: boolean; // stop generating when the wallet is empty (off in the test phase)
  margin_percent: number;
  margin_mode: "margin" | "markup";
  usd_pln: number;
  vat_percent: number;
  fee_percent: number;
  page_price_pln: number | null;
  puzzle_price_percent: number; // activity-book page = this % of a coloring page
  est_image_cost_usd: number;
  signup_bonus_pln: number;
  referral_bonus_pln: number; // each of the two moms, after the invited mom's first top-up
  sub_enabled: boolean; // monthly plan next to the wallet
  sub_price_pln: number;
  sub_pages: number;
  min_topup_pln: number;
  topup_options: number[];
  photo_limit: number; // photos one mom may keep in her library
}

export interface Wallet {
  user_id: string;
  balance_pln: number;
  free: boolean;
}

export interface WalletTx {
  id: number;
  kind: "topup" | "charge" | "bonus" | "adjust" | "refund";
  amount_pln: number;
  balance_after: number;
  cost_usd: number | null;
  note: string;
  created_at: string;
}

export const DEFAULT_SETTINGS: BillingSettings = {
  enabled: false,
  blocking: false,
  margin_percent: 33,
  margin_mode: "margin",
  usd_pln: 4,
  vat_percent: 23,
  fee_percent: 2.5,
  page_price_pln: null,
  puzzle_price_percent: 50,
  est_image_cost_usd: 0.035,
  signup_bonus_pln: 0,
  referral_bonus_pln: 5,
  sub_enabled: false,
  sub_price_pln: 19,
  sub_pages: 100,
  min_topup_pln: 10,
  topup_options: [20, 50, 100],
  photo_limit: 100,
};

const toNum = (v: unknown) => (v === null || v === undefined ? null : Number(v));

function normalize(row: Record<string, unknown> | null): BillingSettings {
  if (!row) return DEFAULT_SETTINGS;
  return {
    enabled: Boolean(row.enabled),
    blocking: Boolean(row.blocking),
    margin_percent: Number(row.margin_percent),
    margin_mode: row.margin_mode === "markup" ? "markup" : "margin",
    usd_pln: Number(row.usd_pln),
    vat_percent: Number(row.vat_percent),
    fee_percent: Number(row.fee_percent),
    page_price_pln: toNum(row.page_price_pln),
    puzzle_price_percent: row.puzzle_price_percent === undefined || row.puzzle_price_percent === null ? 50 : Number(row.puzzle_price_percent),
    est_image_cost_usd: Number(row.est_image_cost_usd),
    signup_bonus_pln: Number(row.signup_bonus_pln),
    referral_bonus_pln: row.referral_bonus_pln === undefined ? 5 : Number(row.referral_bonus_pln),
    sub_enabled: Boolean(row.sub_enabled),
    sub_price_pln: row.sub_price_pln === undefined ? 19 : Number(row.sub_price_pln),
    sub_pages: row.sub_pages === undefined ? 100 : Number(row.sub_pages),
    min_topup_pln: Number(row.min_topup_pln),
    topup_options: Array.isArray(row.topup_options) ? row.topup_options.map(Number) : DEFAULT_SETTINGS.topup_options,
    photo_limit: row.photo_limit === undefined || row.photo_limit === null ? 100 : Number(row.photo_limit),
  };
}

/** Same formula as private.fk_price in billing.sql (keep them in sync). */
export function priceFor(s: BillingSettings, costUsd: number, kind: "image" | "text" | "puzzle"): number {
  if (kind === "puzzle") return (pagePrice(s) * s.puzzle_price_percent) / 100;
  if (kind === "image" && s.page_price_pln) return s.page_price_pln;
  const base = costUsd * s.usd_pln;
  const net = s.margin_mode === "markup" ? base * (1 + s.margin_percent / 100) : base / (1 - s.margin_percent / 100);
  return (net / (1 - s.fee_percent / 100)) * (1 + s.vat_percent / 100);
}

/** What one coloring page costs a mom (PLN, gross). */
export const pagePrice = (s: BillingSettings) => priceFor(s, s.est_image_cost_usd, "image");

/** What one activity-book page (puzzle, szlaczki, writing) costs a mom. */
export const puzzlePrice = (s: BillingSettings) => priceFor(s, 0, "puzzle");

/**
 * Kredki are Fikumiku's tokens: 1 kredka = 1 zł (gross). Amounts may be
 * fractional (a coloring page costs e.g. 0,26 kredki), so the wallet's PLN
 * balance is the kredki balance.
 */
export function kredki(n: number) {
  const r = Math.round(n * 100) / 100;
  if (!Number.isInteger(r)) return `${r.toLocaleString("pl-PL", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kredki`;
  const last = r % 10, lastTwo = r % 100;
  const word = r === 1 ? "kredka" : last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14) ? "kredki" : "kredek";
  return `${r} ${word}`;
}

export interface UsageSummary {
  week: number;
  month: number;
  total: number;
}

/** Kredki used (charges) this week (from Monday), this month and in total. */
export async function usageSummary(sb: SupabaseClient, userId: string): Promise<UsageSummary> {
  const { data } = await sb.from("fk_wallet_tx").select("amount_pln, created_at").eq("user_id", userId).eq("kind", "charge").limit(100000);
  const now = new Date();
  const month = new Date(now.getFullYear(), now.getMonth(), 1);
  const week = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  const out = { week: 0, month: 0, total: 0 };
  for (const t of (data ?? []) as { amount_pln: number; created_at: string }[]) {
    const used = -Number(t.amount_pln);
    const at = new Date(t.created_at);
    out.total += used;
    if (at >= month) out.month += used;
    if (at >= week) out.week += used;
  }
  return out;
}

export const zl = (v: number, digits = 2) =>
  `${v.toLocaleString("pl-PL", { minimumFractionDigits: digits, maximumFractionDigits: digits })} zł`;

/** Billing works only with the Supabase database (not in local demo mode). */
export const billingAvailable = () => supabaseEnabled();

export async function getSettings(sb?: SupabaseClient): Promise<BillingSettings> {
  if (!billingAvailable()) return DEFAULT_SETTINGS;
  const client = sb ?? (await supabaseServer());
  const { data, error } = await client.from("fk_billing_settings").select("*").eq("id", 1).maybeSingle();
  if (error) return DEFAULT_SETTINGS; // table not created yet: billing stays off
  return normalize(data);
}

/** The logged-in mom's wallet (created on first use). */
export async function myWallet(sb?: SupabaseClient): Promise<Wallet | null> {
  if (!billingAvailable()) return null;
  const client = sb ?? (await supabaseServer());
  const { data, error } = await client.rpc("fk_my_wallet");
  if (error || !data) return null;
  return { user_id: data.user_id, balance_pln: Number(data.balance_pln), free: Boolean(data.free) };
}

async function walletFor(userId: string): Promise<Wallet | null> {
  if (!adminReady()) return null;
  const { data, error } = await supabaseAdmin().rpc("fk_wallet_for", { uid: userId });
  if (error || !data) return null;
  return { user_id: data.user_id, balance_pln: Number(data.balance_pln), free: Boolean(data.free) };
}

async function isAdminEmail(email: string): Promise<boolean> {
  if (!adminReady()) return false;
  const { data } = await supabaseAdmin().from("fk_admins").select("email").ilike("email", email).limit(1);
  return Boolean(data?.length);
}

export class NoFundsError extends Error {
  status = 402;
}

/**
 * Checks before generating: does the mom have enough money for `pages`
 * coloring pages (0 = just a chat turn / planning, which needs a positive balance)?
 * Pass `userId` + `email` when running without her session (e-mailed photos).
 */
export async function fundsProblem(opts: { pages: number; userId?: string; email?: string; isAdmin?: boolean; kind?: "image" | "puzzle" }): Promise<string | null> {
  if (!billingAvailable()) return null;
  const sb = opts.userId ? (adminReady() ? supabaseAdmin() : null) : await supabaseServer();
  if (!sb) return null;
  const s = await getSettings(sb);
  if (!s.enabled || !s.blocking) return null;
  if (opts.isAdmin) return null;
  if (opts.userId && opts.email && (await isAdminEmail(opts.email))) return null;
  const w = opts.userId ? await walletFor(opts.userId) : await myWallet(sb);
  if (!w || w.free) return null;
  const puzzle = opts.kind === "puzzle";
  const need = opts.pages * (puzzle ? puzzlePrice(s) : pagePrice(s));
  if (puzzle && need <= 0) return null;
  if (w.balance_pln <= 0 || w.balance_pln + 0.0001 < need) {
    const word = opts.pages === 1 ? "stronę" : opts.pages % 10 >= 2 && opts.pages % 10 <= 4 && (opts.pages % 100 < 10 || opts.pages % 100 >= 20) ? "strony" : "stron";
    if (puzzle) return `Na ${opts.pages} ${word} z zadaniami potrzeba ok. ${kredki(need)}, a w piórniku zostało ${kredki(Math.max(w.balance_pln, 0))}. Doładuj piórnik.`;
    return opts.pages > 1
      ? `Na ${opts.pages} kolorowanek potrzeba ok. ${kredki(need)}, a w piórniku zostało ${kredki(Math.max(w.balance_pln, 0))}. Doładuj piórnik.`
      : `W piórniku skończyły się kredki. Doładuj piórnik, a Fiku od razu narysuje.`;
  }
  return null;
}

/** Throws NoFundsError (answered as HTTP 402) when the balance is too low. */
export async function requireFunds(pages: number, isAdmin: () => Promise<boolean>, kind: "image" | "puzzle" = "image") {
  if (!billingAvailable()) return;
  const problem = await fundsProblem({ pages, isAdmin: false, kind });
  if (problem && !(await isAdmin())) throw new NoFundsError(problem);
}
