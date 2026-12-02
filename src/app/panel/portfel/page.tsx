import { redirect } from "next/navigation";

// Old address (the wallet is now called "Piórnik").
export default async function OldWallet({ searchParams }: { searchParams: Promise<{ wplata?: string }> }) {
  const { wplata } = await searchParams;
  redirect(wplata ? `/panel/piornik?wplata=${encodeURIComponent(wplata)}` : "/panel/piornik");
}
