import { withUser, json, fail } from "@/lib/api";
import { config } from "@/lib/config";
import { AGE_GROUPS, type AgeGroup } from "@/lib/types";

export const GET = withUser(async (_req, { store }) => json(await store.listKids()));

export const POST = withUser(async (req, { store }) => {
  const b = await req.json();
  const name = String(b.name ?? "").trim().slice(0, 40);
  if (!name) return fail("Podaj imię dziecka.");
  const age = (AGE_GROUPS.some((a) => a.id === b.age_group) ? b.age_group : "przedszkolak") as AgeGroup;
  const kid = await store.createKid({
    name,
    age_group: age,
    avatar: String(b.avatar || "🦄").slice(0, 8),
    color: /^#[0-9a-f]{6}$/i.test(b.color) ? b.color : "#ffb703",
    daily_limit: Math.max(1, Math.min(50, Number(b.daily_limit) || config.defaultKidDailyLimit)),
  });
  return json(kid, 201);
});
