import type Stripe from "stripe";
import { adminReady, supabaseAdmin } from "@/lib/supabase/admin";
import { stripe, stripeReady } from "@/lib/stripe";
import { getSettings, pagePrice } from "@/lib/billing";
import { mailReady, sendMail, voucherMailHtml, voucherSentHtml } from "@/lib/mail";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://fikumiku.studio";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** "Mama poleca mamę": after a paid top-up, both moms get the bonus once. Never fails the webhook. */
async function rewardReferral(userId: string) {
  try {
    const { data } = await supabaseAdmin().auth.admin.getUserById(userId);
    const ref = String(data.user?.user_metadata?.referred_by ?? "");
    if (!UUID.test(ref) || ref === userId) return;
    const { error } = await supabaseAdmin().rpc("fk_referral_reward", { referred: userId, referrer: ref });
    if (error) console.error("referral", error.message);
  } catch (e) {
    console.error("referral", e);
  }
}

/** Keeps fk_subscriptions in step with Stripe. */
async function saveSubscription(sub: Stripe.Subscription, userId?: string) {
  const uid = userId ?? sub.metadata?.user_id;
  if (!uid) return;
  const end = sub.items?.data?.[0]?.current_period_end;
  const { error } = await supabaseAdmin().from("fk_subscriptions").upsert({
    user_id: uid,
    stripe_subscription: sub.id,
    stripe_customer: typeof sub.customer === "string" ? sub.customer : sub.customer?.id,
    status: sub.status,
    cancel_at_period_end: sub.cancel_at_period_end,
    current_period_end: end ? new Date(end * 1000).toISOString() : null,
    price_pln: sub.metadata?.price_pln ? Number(sub.metadata.price_pln) : null,
    pages: sub.metadata?.pages ? Number(sub.metadata.pages) : null,
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id" });
  if (error) console.error("subscription save", error.message);
}

/** Each paid monthly invoice adds N coloring pages (at today's price) to the wallet, once per invoice. */
async function subscriptionInvoicePaid(inv: Stripe.Invoice): Promise<boolean> {
  const details = inv.parent?.subscription_details;
  const uid = details?.metadata?.user_id;
  if (!details || !uid || inv.currency !== "pln" || !inv.amount_paid) return true;
  const sb = supabaseAdmin();
  const settings = await getSettings(sb);
  const pages = Number(details.metadata?.pages) || settings.sub_pages;
  const amount = Math.round(pages * pagePrice(settings) * 100) / 100;
  const { error } = await sb.rpc("fk_wallet_credit", { uid, amount, ref_: inv.id, note_: `Abonament: ${pages} kolorowanek` });
  if (error) {
    console.error("subscription credit", error);
    return false;
  }
  await rewardReferral(uid);
  const subId = typeof details.subscription === "string" ? details.subscription : details.subscription?.id;
  if (subId) await saveSubscription(await stripe().subscriptions.retrieve(subId), uid);
  return true;
}

/** A paid gift voucher: mark it paid (once) and e-mail the code. */
async function voucherPaid(s: Stripe.Checkout.Session): Promise<boolean> {
  const code = s.metadata?.code ?? "";
  const sb = supabaseAdmin();
  const { data: first, error } = await sb.rpc("fk_voucher_paid", { code_: code, session_: s.id });
  if (error) {
    console.error("voucher paid", error);
    return false;
  }
  if (!first || !mailReady()) return true;
  const { data: v } = await sb.from("fk_vouchers").select("*").eq("code", code).maybeSingle();
  if (!v) return true;
  try {
    await sendMail(v.recipient_email, `🎁 ${v.from_name} podarował(a) Ci bon do Fikumiku`, voucherMailHtml({
      from: v.from_name, name: v.recipient_name, amount: Number(v.amount_pln), code: v.code, message: v.message,
      link: `${SITE}/panel/piornik?kod=${encodeURIComponent(v.code)}`,
    }));
    if (s.customer_details?.email) {
      await sendMail(s.customer_details.email, "Bon Fikumiku wysłany", voucherSentHtml(v.from_name, { amount: Number(v.amount_pln), to: v.recipient_email, code: v.code }));
    }
  } catch (e) {
    console.error("voucher mail", e); // the code is still in the buyer's Piórnik
  }
  return true;
}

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
      await rewardReferral(userId);
    }
    if (s.payment_status === "paid" && s.metadata?.kind === "voucher" && s.metadata?.code) {
      if (!(await voucherPaid(s))) return new Response("Błąd zapisu.", { status: 500 });
    }
  }
  if (event.type === "checkout.session.completed") {
    const s = event.data.object as Stripe.Checkout.Session;
    const subId = typeof s.subscription === "string" ? s.subscription : s.subscription?.id;
    if (s.mode === "subscription" && subId && s.metadata?.user_id) {
      await saveSubscription(await stripe().subscriptions.retrieve(subId), s.metadata.user_id);
    }
  }
  if (event.type === "invoice.paid") {
    if (!(await subscriptionInvoicePaid(event.data.object as Stripe.Invoice))) return new Response("Błąd zapisu.", { status: 500 });
  }
  if (event.type === "customer.subscription.updated" || event.type === "customer.subscription.deleted") {
    await saveSubscription(event.data.object as Stripe.Subscription);
  }
  return new Response("ok");
}
