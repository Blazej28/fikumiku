import { requireUser } from "@/lib/auth";
import { getMailbox } from "@/lib/mailbox";
import PhotoTab from "./PhotoTab";

export const metadata = { title: "Kolorowanki z Twoich zdjęć" };
export const dynamic = "force-dynamic";

export default async function Photos() {
  const user = await requireUser();
  const mailbox = await getMailbox(user);
  return (
    <div className="grid gap-5">
      <div>
        <h1 className="text-3xl font-black">📸 Kolorowanki z Twoich zdjęć</h1>
        <p className="mt-1 max-w-2xl text-muted">
          Zdjęcie z wakacji, ulubiony piesek, urodziny babci? Fiku zamieni je w kolorowankę z wyraźnymi konturami, gotową do druku. Dziecko pokoloruje własne wspomnienia. Oryginalnych zdjęć nie zapisujemy.
        </p>
      </div>
      <PhotoTab mailbox={mailbox} email={user.email} />
    </div>
  );
}
