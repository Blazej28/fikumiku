import { after } from "next/server";
import { adminReady } from "@/lib/supabase/admin";
import { mailReady } from "@/lib/mail";
import { verifyWebhook } from "@/lib/svix";
import { handleInbound, type ReceivedEmail } from "@/lib/inbound";

export const maxDuration = 300;

// Resend "email.received" webhook. Answers right away, then makes the coloring
// pages in the background and e-mails them back.
export async function POST(req: Request) {
  const secret = process.env.RESEND_WEBHOOK_SECRET;
  if (!secret || !adminReady() || !mailReady()) return new Response("Odbieranie maili nie jest skonfigurowane.", { status: 503 });
  const body = await req.text();
  if (!verifyWebhook(secret, body, req.headers)) return new Response("Zły podpis.", { status: 401 });
  const event = JSON.parse(body) as { type?: string; data?: ReceivedEmail };
  if (event.type !== "email.received" || !event.data?.email_id) return new Response("ok");
  const data = event.data;
  after(() => handleInbound(data).catch((e) => console.error("inbound", e)));
  return new Response("ok");
}
