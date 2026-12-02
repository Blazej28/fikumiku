import type Stripe from "stripe";
import { adminReady, supabaseAdmin } from "@/lib/supabase/admin";
import { stripe, stripeReady } from "@/lib/stripe";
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
  return new Response("ok");
}
