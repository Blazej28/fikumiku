import { withUser, json, fail } from "@/lib/api";
import { billingAvailable, credits, getSettings, kredki } from "@/lib/billing";
import { stripe, stripeReady } from "@/lib/stripe";

const MAX_TOPUP = 1000;

// Starts a Stripe Checkout page for a wallet top-up. The money lands in the
// wallet only when Stripe confirms the payment on /api/billing/webhook.
export const POST = withUser(async (req, { user }) => {
  if (!billingAvailable() || !stripeReady()) return fail("Płatności nie są jeszcze włączone.", 503);
  const settings = await getSettings();
  const b = await req.json();
  const amount = Math.round(Number(b.amount));
  if (!Number.isFinite(amount) || amount < settings.min_topup_pln || amount > MAX_TOPUP) {
    return fail(`Wybierz kwotę od ${settings.min_topup_pln} do ${MAX_TOPUP} zł.`);
  }
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin;
  const meta = { user_id: user.id, amount_pln: String(amount), kind: "topup" };
  const session = await stripe().checkout.sessions.create({
    mode: "payment",
    locale: "pl",
    currency: "pln",
    customer_email: user.email || undefined,
    client_reference_id: user.id,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "pln",
          unit_amount: amount * 100,
          product_data: { name: `Kredki Fikumiku: ${kredki(credits(settings, amount))} (${amount} zł)` },
        },
      },
    ],
    metadata: meta,
    payment_intent_data: { metadata: meta },
    ...(process.env.STRIPE_INVOICES === "1" ? { invoice_creation: { enabled: true } } : {}),
    success_url: `${origin}/panel/piornik?wplata=ok`,
    cancel_url: `${origin}/panel/piornik?wplata=anulowana`,
  });
  return json({ url: session.url });
});
