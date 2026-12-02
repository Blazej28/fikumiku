import { getStore, requireUser } from "@/lib/auth";
import BookCreator from "./BookCreator";
import { bookPagePrice } from "@/lib/book/price";

export default async function NewBookPage({ searchParams }: { searchParams: Promise<{ dziecko?: string }> }) {
  const sp = await searchParams;
  const store = await getStore(await requireUser());
  return <BookCreator kids={await store.listKids()} initialKid={sp.dziecko} pagePrice={await bookPagePrice(store)} />;
}
