import { notFound } from "next/navigation";
import { getStore, requireUser } from "@/lib/auth";
import { getPrintSettings } from "@/lib/print";
import PrintSettingsForm from "./PrintSettingsForm";

export const metadata = { title: "Superadmin – druk i wysyłka" };
export const dynamic = "force-dynamic";

export default async function PrintAdminPage() {
  const store = await getStore(await requireUser());
  if (!(await store.isAdmin())) notFound();
  return <PrintSettingsForm initial={await getPrintSettings()} />;
}
