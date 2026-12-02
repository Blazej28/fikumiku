import { withUser, json, fail } from "@/lib/api";
import { billingAvailable, getSettings } from "@/lib/billing";
import { stripe, stripeReady } from "@/lib/stripe";
import { adminReady, supabaseAdmin } from "@/lib/supabase/admin";
import { validEmail } from "@/lib/sentMail";
import { voucherCode } from "@/lib/vouchers";

// Buys a gift voucher: a pending fk_vouchers row + Stripe Checkout. The webhook
// marks it paid and e-mails the code to the recipient.
export const POST = withUser(async (req, { user }) => {
  if (!billingAvailable() || !stripeReady() || !adminReady()) return fail("Bony będą dostępne, gdy włączymy płatności.", 503);
  const settings = await getSettings();
  if (!settings.enabled) return fail("Bony będą dostępne, gdy włączymy płatności.", 503);
  const b = await req.json();
  const amount = Math.round(Number(b.amount));
  if (!Number.isFinite(amount) || amount < 10 || amount > 500) return fail("Wybierz kwotę od 10 do 500 zł.");
  const email = String(b.email ?? "").trim().toLowerCase();
  if (!validEmail(email)) return fail("Podaj poprawny e-mail osoby obdarowanej.");
  const recipientName = String(b.name ?? "").trim().slice(0, 60);
  const message = String(b.message ?? "").trim().slice(0, 300);
  const fromName = String(b.from ?? user.name).trim().slice(0, 60) || user.name;

  // The row is created with the service role: moms can only read their vouchers.
  const code = voucherCode();
  const { error } = await supabaseAdmin().from("fk_vouchers").insert({
    code, amount_pln: amount, buyer_id: user.id, from_name: fromName, recipient_email: email, recipient_name: recipientName, message,
  });
  if (error) throw new Error(error.code === "42P01" ? "Bony nie są jeszcze włączone w bazie." : error.message);

  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin;
  const meta = { user_id: user.id, kind: "voucher", code, amount_pln: String(amount) };
  const session = await stripe().checkout.sessions.create({
    mode: "payment",
    locale: "pl",
    currency: "pln",
    customer_email: user.email || undefined,
    client_reference_id: user.id,
    line_items: [{ quantity: 1, price_data: { currency: "pln", unit_amount: amount * 100, product_data: { name: `Bon prezentowy Fikumiku ${amount} zł` } } }],
    metadata: meta,
    payment_intent_data: { metadata: meta },
    ...(process.env.STRIPE_INVOICES === "1" ? { invoice_creation: { enabled: true } } : {}),
    success_url: `${origin}/panel/piornik?bon=kupiony`,
    cancel_url: `${origin}/panel/piornik?wplata=anulowana`,
  });
  return json({ url: session.url });
});
