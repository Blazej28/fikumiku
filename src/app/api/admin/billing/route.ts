import { withUser, json, fail } from "@/lib/api";
import { billingAvailable } from "@/lib/billing";
import { supabaseServer } from "@/lib/supabase/server";

const clamp = (v: unknown, min: number, max: number, d: number) => {
  const n = Number(String(v ?? "").replace(",", "."));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d;
};

// Superadmin: price settings, balance corrections and free accounts.
// Database policies check the superadmin again, so this is not the only guard.
export const POST = withUser(async (req, { store }) => {
  if (!billingAvailable()) return fail("Płatności działają tylko z bazą Supabase.");
  if (!(await store.isAdmin())) return fail("Brak uprawnień.", 403);
  const sb = await supabaseServer();
  const b = await req.json();

  if (b.action === "settings") {
    const s = b.settings ?? {};
    const options = String(s.topup_options ?? "")
      .split(/[ ,;]+/)
      .map((x) => Math.round(Number(x)))
      .filter((x) => x >= 2 && x <= 1000)
      .slice(0, 6);
    const pagePrice = String(s.page_price_pln ?? "").trim();
    const patch = {
      enabled: Boolean(s.enabled),
      blocking: Boolean(s.blocking),
      margin_percent: clamp(s.margin_percent, 0, 90, 33),
      margin_mode: s.margin_mode === "markup" ? "markup" : "margin",
      usd_pln: clamp(s.usd_pln, 0.5, 20, 4),
      vat_percent: clamp(s.vat_percent, 0, 50, 23),
      fee_percent: clamp(s.fee_percent, 0, 20, 2.5),
      page_price_pln: pagePrice ? clamp(pagePrice, 0.01, 100, 0.3) : null,
      est_image_cost_usd: clamp(s.est_image_cost_usd, 0.0001, 5, 0.035),
      signup_bonus_pln: clamp(s.signup_bonus_pln, 0, 100, 0),
      referral_bonus_pln: clamp(s.referral_bonus_pln, 0, 100, 5),
      sub_enabled: Boolean(s.sub_enabled),
      sub_price_pln: clamp(s.sub_price_pln, 1, 500, 19),
      sub_pages: Math.round(clamp(s.sub_pages, 1, 5000, 100)),
      min_topup_pln: Math.round(clamp(s.min_topup_pln, 2, 500, 10)),
      topup_options: options.length ? options : [20, 50, 100],
      updated_at: new Date().toISOString(),
    };
    let { error } = await sb.from("fk_billing_settings").update(patch).eq("id", 1);
    if (error && /referral_bonus_pln|sub_enabled|sub_price_pln|sub_pages/.test(error.message)) {
      // referrals-vouchers.sql or subscription.sql not run yet: save the rest.
      const { referral_bonus_pln: _a, sub_enabled: _b, sub_price_pln: _c, sub_pages: _d, ...rest } = patch;
      void [_a, _b, _c, _d];
      ({ error } = await sb.from("fk_billing_settings").update(rest).eq("id", 1));
    }
    if (error) return fail(error.message, 500);
    return json({ ok: true });
  }

  if (b.action === "adjust") {
    const amount = clamp(b.amount, -1000, 1000, 0);
    if (!amount || !b.user_id) return fail("Podaj kwotę.");
    const { data, error } = await sb.rpc("fk_admin_adjust", { uid: String(b.user_id), amount, note_: String(b.note ?? "Korekta").slice(0, 120) });
    if (error) return fail(error.message, 500);
    return json({ balance: Number(data) });
  }

  if (b.action === "grant") {
    const email = String(b.email ?? "").trim().toLowerCase();
    const amount = clamp(b.amount_pln, 0.01, 5000, 0);
    if (!email.includes("@") || !amount) return fail("Podaj e-mail i kwotę.");
    const { data, error } = await sb.rpc("fk_admin_grant", { email_: email, amount, note_: String(b.note ?? "Prezent od Fikumiku").slice(0, 120) });
    if (error) return fail(error.message, 400);
    return json({ balance: Number(data) });
  }

  if (b.action === "free") {
    const { error } = await sb.rpc("fk_admin_set_free", { uid: String(b.user_id), free_: Boolean(b.free) });
    if (error) return fail(error.message, 500);
    return json({ ok: true });
  }

  return fail("Nieznana akcja.");
});
