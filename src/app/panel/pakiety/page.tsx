import { requireUser } from "@/lib/auth";
import { supabaseEnabled } from "@/lib/config";
import { PACKS, daysUntil, formatDay, nextDate } from "@/lib/packs";
import Packs, { type PackCard } from "./Packs";

export const dynamic = "force-dynamic";

export default async function PacksPage() {
  await requireUser();
  const today = new Date();
  const card = (id: string): PackCard => {
    const p = PACKS.find((x) => x.id === id)!;
    const d = nextDate(p.date, today);
    return {
      id: p.id, name: p.name, emoji: p.emoji, blurb: p.blurb, pages: p.pages.length,
      when: d ? formatDay(d) : null, days: d ? daysUntil(d, today) : null,
    };
  };
  const occasions = PACKS.filter((p) => p.kind === "okazja").map((p) => card(p.id))
    // Upcoming first; birthdays (no fixed date) at the end.
    .sort((a, b) => (a.days ?? 999) - (b.days ?? 999));
  const education = PACKS.filter((p) => p.kind === "edukacja").map((p) => card(p.id));
  return <Packs occasions={occasions} education={education} remindersOn={supabaseEnabled()} />;
}
