import "server-only";
import Stripe from "stripe";

// Stripe Checkout for wallet top-ups (BLIK, Przelewy24, cards in PLN).
// Payment methods are switched on in the Stripe Dashboard, not in code.
export const stripeReady = () => Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET);

let client: Stripe | null = null;
export function stripe(): Stripe {
  client ??= new Stripe(process.env.STRIPE_SECRET_KEY!);
  return client;
}
