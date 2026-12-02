import { getPack, nextDate, type Pack } from "./packs";

export interface Reminder {
  id: string;
  pack_id: string;
  label: string;
  month: number | null;
  day: number | null;
  days_before: number;
  last_sent: string | null;
}

/** Name and next date of what a reminder is about (a pack's occasion or a birthday). */
export function reminderOccasion(r: Pick<Reminder, "pack_id" | "label" | "month" | "day">, today = new Date()): { pack: Pack; name: string; date: Date } | null {
  const pack = getPack(r.pack_id);
  if (!pack) return null;
  const own = r.month && r.day ? { month: r.month, day: r.day } : null;
  const date = nextDate(own ?? pack.date, today);
  if (!date) return null;
  const name = pack.id === "urodziny" && r.label ? `Urodziny: ${r.label}` : pack.name;
  return { pack, name, date };
}
