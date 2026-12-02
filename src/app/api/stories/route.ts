import { withUser, json, fail } from "@/lib/api";
import { requireFunds } from "@/lib/billing";
import { heroInstruction, writeStory } from "@/lib/ai";
import { defaultStyleFor, STYLES } from "@/lib/styles";
import { setUsageMeta } from "@/lib/usage";
import { AGE_GROUPS, FORMATS, type AgeGroup, type PageFormat } from "@/lib/types";

export const maxDuration = 60;

// Fiku writes a short tale and every page becomes a colouring page with the text under it.
// Body: theme, pages (3–10), kid_id?, star_kid?, age_group?, format?, source? ("kid" from kid mode).
// The pictures are drawn afterwards, page by page, through /api/pages/<id>/generate.
export const POST = withUser(async (req, { store }) => {
  const b = await req.json();
  const theme = String(b.theme ?? "").trim().slice(0, 300);
  if (!theme) return fail("Napisz, o czym ma być bajka.");
  const kid = b.kid_id ? await store.getKid(String(b.kid_id)) : null;
  const fromKid = b.source === "kid" && kid;
  const count = fromKid ? 4 : Math.max(3, Math.min(10, Number(b.pages) || 6));
  const age = (kid?.age_group ?? (AGE_GROUPS.some((a) => a.id === b.age_group) ? b.age_group : "przedszkolak")) as AgeGroup;
  const format = (FORMATS.some((f) => f.id === b.format) ? b.format : "a4") as PageFormat;
  const styleId = STYLES.some((s) => s.id === b.style_id) ? b.style_id : defaultStyleFor(age).id;

  if (fromKid) {
    const since = new Date();
    since.setHours(0, 0, 0, 0);
    const used = await store.countKidPagesSince(kid.id, since);
    if (used + count > kid.daily_limit) {
      return fail(`Na dziś zostało ${Math.max(0, kid.daily_limit - used)} kolorowanek, a bajka ma ${count} strony. Wróćmy do niej jutro!`, 429);
    }
  }

  await requireFunds(count, () => store.isAdmin());
  setUsageMeta({ kid_id: kid?.id ?? null, kid_name: kid?.name ?? null });
  const starKid = Boolean(b.star_kid ?? fromKid);
  const story = await writeStory({ theme, count, age, kidName: kid?.name, starKid });
  // When the child is the hero and the mom set up their character, every picture shows that child.
  const heroLine = starKid && kid?.hero ? heroInstruction(kid.hero) : `The same main character on every page: ${story.hero_en.slice(0, 300)}`;
  const { project, pages } = await store.createProject(
    {
      title: story.title.slice(0, 120) || theme.slice(0, 60),
      theme,
      style_id: styleId,
      age_group: age,
      format,
      kid_id: kid?.id ?? null,
      source: fromKid ? "kid" : "panel",
      options: {
        titlePage: !fromKid,
        blankBacks: false,
        border: 0,
        instructions: heroLine,
        story: true,
      },
    },
    story.pages.map((p, i) => ({ position: i, scene: p.text.slice(0, 600), prompt_en: p.scene_en.slice(0, 400) })),
  );
  return json({ project, pages }, 201);
});
