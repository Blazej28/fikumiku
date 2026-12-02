import { getStore, requireUser } from "@/lib/auth";
import StoryForm from "./StoryForm";

export default async function StoryPage({ searchParams }: { searchParams: Promise<{ dziecko?: string }> }) {
  const store = await getStore(await requireUser());
  const { dziecko } = await searchParams;
  return <StoryForm kids={await store.listKids()} initialKid={dziecko} />;
}
