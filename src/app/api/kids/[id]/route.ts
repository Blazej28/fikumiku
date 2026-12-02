import { withUser, json } from "@/lib/api";
import { AGE_GROUPS } from "@/lib/types";

export const PATCH = withUser<{ id: string }>(async (req, { store }, { id }) => {
  const b = await req.json();
  const patch: Record<string, unknown> = {};
  if (typeof b.name === "string" && b.name.trim()) patch.name = b.name.trim().slice(0, 40);
  if (AGE_GROUPS.some((a) => a.id === b.age_group)) patch.age_group = b.age_group;
  if (typeof b.avatar === "string") patch.avatar = b.avatar.slice(0, 8);
  if (/^#[0-9a-f]{6}$/i.test(b.color ?? "")) patch.color = b.color;
  if (Number(b.daily_limit) > 0) patch.daily_limit = Math.min(50, Number(b.daily_limit));
  await store.updateKid(id, patch);
  return json({ ok: true });
});

export const DELETE = withUser<{ id: string }>(async (_req, { store }, { id }) => {
  await store.deleteKid(id);
  return json({ ok: true });
});
