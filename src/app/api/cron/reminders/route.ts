import { NextResponse } from "next/server";
import { adminReady, supabaseAdmin } from "@/lib/supabase/admin";
import { mailReady, reminderHtml, sendMail } from "@/lib/mail";
import { reminderOccasion, type Reminder } from "@/lib/reminders";
import { daysUntil, formatDay } from "@/lib/packs";

export const maxDuration = 60;

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://fikumiku.studio";

// Daily (see vercel.json). Vercel sends "Authorization: Bearer $CRON_SECRET".
// A reminder goes out once per occasion, on the first run inside its window,
// so a missed day does not lose it.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!adminReady() || !mailReady()) return NextResponse.json({ sent: 0, skipped: "brak Supabase service role albo Resend" });

  const sb = supabaseAdmin();
  const { data, error } = await sb.from("fk_reminders").select("id, email, name, pack_id, label, month, day, days_before, last_sent");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const today = new Date();
  let sent = 0;
  const failed: string[] = [];
  for (const r of (data ?? []) as (Reminder & { email: string; name: string })[]) {
    const occ = reminderOccasion(r, today);
    if (!occ) continue;
    const days = daysUntil(occ.date, today);
    if (days < 1 || days > r.days_before) continue;
    // Already reminded about this occurrence?
    if (r.last_sent && daysUntil(occ.date, new Date(r.last_sent)) <= 60) continue;
    try {
      await sendMail(
        r.email,
        `${occ.pack.emoji} ${occ.name} ${days === 1 ? "jutro" : `za ${days} dni`}: gotowe kolorowanki`,
        reminderHtml(r.name || "", {
          occasion: occ.name,
          emoji: occ.pack.emoji,
          when: formatDay(occ.date),
          days,
          link: `${SITE}/panel/nowa?pakiet=${occ.pack.id}`,
          pages: occ.pack.pages.length,
        }),
      );
      await sb.from("fk_reminders").update({ last_sent: today.toISOString().slice(0, 10) }).eq("id", r.id);
      sent++;
    } catch (e) {
      failed.push(`${r.id}: ${e instanceof Error ? e.message : e}`);
    }
  }
  return NextResponse.json({ sent, failed });
}
