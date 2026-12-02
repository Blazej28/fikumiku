import { withUser, json, fail } from "@/lib/api";
import { billingAvailable } from "@/lib/billing";
import { supabaseServer } from "@/lib/supabase/server";

export const POST = withUser(async (req) => {
  if (!billingAvailable()) return fail("Bony działają tylko na fikumiku.studio.");
  const code = String((await req.json()).code ?? "").trim().toUpperCase().replace(/\s+/g, "");
  if (!/^FIKU-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)) return fail("Kod wygląda tak: FIKU-XXXX-XXXX.");
  const sb = await supabaseServer();
  const { data, error } = await sb.rpc("fk_redeem_voucher", { code_: code });
  if (error) return fail(error.code === "42883" ? "Bony nie są jeszcze włączone w bazie." : error.message);
  return json({ amount: Number(data) });
});
