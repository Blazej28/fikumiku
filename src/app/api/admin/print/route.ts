import { withUser, json, fail } from "@/lib/api";
import { supabaseEnabled } from "@/lib/config";
import { supabaseServer } from "@/lib/supabase/server";

const num = (v: unknown, min: number, max: number) => {
  const n = Number(String(v ?? "").replace(",", "."));
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
};

// Superadmin: { margin_percent, product_net_pln, shipping_pln, vat_percent, enabled }.
export const PUT = withUser(async (req, { store }) => {
  if (!supabaseEnabled()) return fail("Ustawienia druku działają tylko z bazą danych.");
  if (!(await store.isAdmin())) return fail("Tylko superadmin.", 403);
  const b = await req.json();
  const margin = num(b.margin_percent, 0, 89);
  const product = num(b.product_net_pln, 0, 10000);
  const shipping = num(b.shipping_pln, 0, 1000);
  const vat = num(b.vat_percent, 0, 50);
  if (margin === null || product === null || shipping === null || vat === null) return fail("Sprawdź liczby: marża 0–89%, VAT 0–50%.");
  const sb = await supabaseServer();
  const { error } = await sb
    .from("fk_print_settings")
    .update({ margin: margin / 100, product_net_pln: product, shipping_pln: shipping, vat: vat / 100, enabled: Boolean(b.enabled), updated_at: new Date().toISOString() })
    .eq("id", 1);
  if (error) throw new Error(error.code === "42P01" ? "Uruchom najpierw supabase/print.sql." : error.message);
  return json({ ok: true });
});
