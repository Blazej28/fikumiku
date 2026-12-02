import { withUser, json, fail } from "@/lib/api";
import { billingAvailable, getSettings } from "@/lib/billing";
import { stripe, stripeReady } from "@/lib/stripe";
import { supabaseServer } from "@/lib/supabase/server";
import { adminReady, supabaseAdmin } from "@/lib/supabase/admin";

// POST: start a monthly plan (Stripe Checkout in subscription mode).
export const POST = withUser(async (req, { user }) => {
  if (!billingAvailable() || !stripeReady()) return fail("Płatności nie są jeszcze włączone.", 503);
  const s = await getSettings();
  if (!s.enabled || !s.sub_enabled) return fail("Abonament nie jest jeszcze dostępny.", 503);
  const sb = await supabaseServer();
  const { data: current } = await sb.from("fk_subscriptions").select("status").eq("user_id", user.id).maybeSingle();
  if (current && current.status !== "canceled") return fail("Masz już abonament.");
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin;
  const meta = { user_id: user.id, kind: "subscription", pages: String(s.sub_pages), price_pln: String(s.sub_price_pln) };
  const session = await stripe().checkout.sessions.create({
    mode: "subscription",
    locale: "pl",
    customer_email: user.email || undefined,
    client_reference_id: user.id,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "pln",
          unit_amount: Math.round(s.sub_price_pln * 100),
          recurring: { interval: "month" },
          product_data: { name: `Abonament Fikumiku: ${s.sub_pages} kolorowanek miesięcznie` },
        },
      },
    ],
    metadata: meta,
    subscription_data: { metadata: meta },
    success_url: `${origin}/panel/piornik?abonament=ok`,
    cancel_url: `${origin}/panel/piornik?wplata=anulowana`,
  });
  return json({ url: session.url });
});

// PATCH { cancel: true|false }: stop (at the end of the paid month) or resume.
export const PATCH = withUser(async (req, { user }) => {
  if (!stripeReady() || !adminReady()) return fail("Płatności nie są jeszcze włączone.", 503);
  const cancel = Boolean((await req.json()).cancel);
  const sb = await supabaseServer();
  const { data } = await sb.from("fk_subscriptions").select("stripe_subscription, status").eq("user_id", user.id).maybeSingle();
  if (!data || data.status === "canceled") return fail("Nie masz aktywnego abonamentu.");
  const sub = await stripe().subscriptions.update(data.stripe_subscription, { cancel_at_period_end: cancel });
  await supabaseAdmin().from("fk_subscriptions").update({ cancel_at_period_end: sub.cancel_at_period_end, updated_at: new Date().toISOString() }).eq("user_id", user.id);
  return json({ cancel_at_period_end: sub.cancel_at_period_end });
});
