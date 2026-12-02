import { withUser, json, fail } from "@/lib/api";
import { supabaseEnabled } from "@/lib/config";
import { supabaseServer } from "@/lib/supabase/server";
import { getPack } from "@/lib/packs";

const COLS = "id, pack_id, label, month, day, days_before, last_sent";

export const GET = withUser(async () => {
  if (!supabaseEnabled()) return json([]);
  const sb = await supabaseServer();
  const { data, error } = await sb.from("fk_reminders").select(COLS).order("created_at");
  if (error) throw new Error(error.message);
  return json(data);
});

// Turns a reminder on: { pack_id, days_before?, label?, month?, day? } (birthdays need label + date).
export const POST = withUser(async (req, { user }) => {
  if (!supabaseEnabled()) return fail("Przypomnienia działają tylko na fikumiku.studio.");
  const b = await req.json();
  const pack = getPack(String(b.pack_id ?? ""));
  if (!pack || pack.kind !== "okazja") return fail("Nie ma takiej okazji.");
  const birthday = pack.id === "urodziny";
  const label = birthday ? String(b.label ?? "").trim().slice(0, 40) : "";
  const month = birthday ? Number(b.month) : null;
  const day = birthday ? Number(b.day) : null;
  if (birthday && (!label || !month || !day || month < 1 || month > 12 || day < 1 || day > 31)) return fail("Podaj imię i datę urodzin.");
  const days = Math.max(1, Math.min(60, Number(b.days_before) || 10));
  const sb = await supabaseServer();
  const { data, error } = await sb
    .from("fk_reminders")
    .upsert(
      { user_id: user.id, email: user.email, name: user.name, pack_id: pack.id, label, month, day, days_before: days, last_sent: null },
      { onConflict: "user_id,pack_id,label" },
    )
    .select(COLS)
    .single();
  if (error) throw new Error(error.code === "42P01" ? "Przypomnienia nie są jeszcze włączone w bazie." : error.message);
  return json(data, 201);
});

export const DELETE = withUser(async (req) => {
  if (!supabaseEnabled()) return json({ ok: true });
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return fail("Brak przypomnienia.");
  const sb = await supabaseServer();
  const { error } = await sb.from("fk_reminders").delete().eq("id", id);
  if (error) throw new Error(error.message);
  return json({ ok: true });
});
