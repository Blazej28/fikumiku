import "server-only";
import { randomBytes } from "crypto";

const ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** FIKU-XXXX-XXXX: easy to type, hard to guess (32^8 ≈ 10^12). */
export function voucherCode() {
  const b = [...randomBytes(8)].map((x) => ABC[x % ABC.length]).join("");
  return `FIKU-${b.slice(0, 4)}-${b.slice(4)}`;
}

export const VOUCHER_AMOUNTS = [20, 50, 100];
