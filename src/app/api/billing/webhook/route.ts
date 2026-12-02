import type Stripe from "stripe";
import { adminReady, supabaseAdmin } from "@/lib/supabase/admin";
import { stripe, stripeReady } from "@/lib/stripe";

// Stripe webhook: credits the wallet once a top-up is paid. BLIK and cards are
// paid at once (checkout.session.completed); Przelewy24 may confirm later
// (checkout.session.async_payment_succeeded). Each session is credited once.
export async function POST(req: Request) {
  if (!stripeReady() || !adminReady()) return new Response("Płatności nie są skonfigurowane.", { status: 503 });
  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(body, req.headers.get("stripe-signature") ?? "", process.env.STRIPE_WEBHOOK_SECRET!);
  } catch {
    return new Response("Zły podpis.", { status: 400 });
  }

  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const s = event.data.object as Stripe.Checkout.Session;
    const userId = s.metadata?.user_id ?? s.client_reference_id;
    if (s.payment_status === "paid" && userId && s.metadata?.kind === "topup" && s.currency === "pln" && s.amount_total) {
      const amount = s.amount_total / 100;
      const { error } = await supabaseAdmin().rpc("fk_wallet_credit", {
        uid: userId,
        amount,
        ref_: s.id,
        note_: `Doładowanie kredek (${amount.toFixed(2).replace(".", ",")} zł)`,
      });
      if (error) {
        console.error("wallet credit", error);
        return new Response("Błąd zapisu.", { status: 500 }); // Stripe retries later
      }
    }
  }
  return new Response("ok");
}
