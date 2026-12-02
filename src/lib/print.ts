import "server-only";
import { supabaseEnabled } from "./config";
import { supabaseServer } from "./supabase/server";

export interface PrintSettings {
  margin: number; // 0.33 = 33%
  product_net_pln: number;
  shipping_pln: number;
  vat: number;
  enabled: boolean;
}

export const PRINT_DEFAULTS: PrintSettings = { margin: 0.33, product_net_pln: 38.31, shipping_pln: 25, vat: 0.23, enabled: false };

export async function getPrintSettings(): Promise<PrintSettings> {
  if (!supabaseEnabled()) return PRINT_DEFAULTS;
  const sb = await supabaseServer();
  const { data } = await sb.from("fk_print_settings").select("margin, product_net_pln, shipping_pln, vat, enabled").eq("id", 1).maybeSingle();
  if (!data) return PRINT_DEFAULTS;
  return {
    margin: Number(data.margin),
    product_net_pln: Number(data.product_net_pln),
    shipping_pln: Number(data.shipping_pln),
    vat: Number(data.vat),
    enabled: Boolean(data.enabled),
  };
}

/** Our cost (book with VAT + delivery) and the price for the mom: margin on the price, like the wallet. */
export function printPrice(s: PrintSettings) {
  const cost = s.product_net_pln * (1 + s.vat) + s.shipping_pln;
  const price = Math.ceil(cost / (1 - s.margin)); // whole złoty
  return { cost: Math.round(cost * 100) / 100, price, profit: Math.round((price - cost) * 100) / 100 };
}
