import { redirect } from "next/navigation";

// Old address (the wallet is now called "Piórnik"); keeps ?wplata, ?bon, ?kod and ?abonament.
export default async function OldWallet({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const q = new URLSearchParams();
  for (const k of ["wplata", "bon", "kod", "abonament"]) if (sp[k]) q.set(k, sp[k]!);
  redirect(q.size ? `/panel/piornik?${q}` : "/panel/piornik");
}
