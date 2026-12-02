import { heroInstruction } from "@/lib/ai";
import { cleanName } from "@/lib/images/nameBanner";
import { withUser, json, fail } from "@/lib/api";
import { planScenes } from "@/lib/ai";
import { getStyle, STYLES } from "@/lib/styles";
import { requireFunds } from "@/lib/billing";
import { AGE_GROUPS, FORMATS, type AgeGroup, type PageFormat } from "@/lib/types";

export const maxDuration = 60;

export const GET = withUser(async (req, { store }) => {
  const kidId = new URL(req.url).searchParams.get("kid") ?? undefined;
  return json(await store.listProjects({ kidId }));
});

// Creates a coloring book: plans one scene per page; images are generated
// afterwards, page by page, by the browser calling /api/pages/[id]/generate.
export const POST = withUser(async (req, { store }) => {
  const b = await req.json();
  const theme = String(b.theme ?? "").trim().slice(0, 300);
  if (!theme) return fail("Napisz, o czym ma być kolorowanka.");
  const age = (AGE_GROUPS.some((a) => a.id === b.age_group) ? b.age_group : "przedszkolak") as AgeGroup;
  const format = (FORMATS.some((f) => f.id === b.format) ? b.format : "a4") as PageFormat;
  const styleId = STYLES.some((s) => s.id === b.style_id) ? b.style_id : getStyle("").id;
  const count = Math.max(1, Math.min(50, Number(b.page_count) || 1));
  await requireFunds(count, () => store.isAdmin());
  const instructions = String(b.instructions ?? "").slice(0, 1000);

  // Pages the parent described one by one (may be fewer than count).
  const custom: string[] = Array.isArray(b.scenes)
    ? b.scenes.map((s: unknown) => String(s ?? "").trim().slice(0, 300))
    : [];
  // English scenes that come with a ready-made pack (skip the translation step).
  const customEn: string[] = Array.isArray(b.scenes_en)
    ? b.scenes_en.map((s: unknown) => String(s ?? "").trim().slice(0, 400))
    : [];
  const missing = custom.filter((s) => !s).length + Math.max(0, count - custom.length);
  const planned = missing ? await planScenes(theme, missing, age, instructions) : [];
  let k = 0;
  const pages = Array.from({ length: count }, (_, i) => {
    const own = custom[i];
    if (own) return { position: i, scene: own, prompt_en: customEn[i] || null };
    const p = planned[k++] ?? { pl: theme, en: theme };
    return { position: i, scene: p.pl, prompt_en: p.en };
  });

  let kidId: string | null = null;
  const kid = b.kid_id ? await store.getKid(String(b.kid_id)) : null;
  if (kid) kidId = kid.id;
  // "Bohater dziecka" on every page.
  const heroLine = b.kid_hero && kid?.hero ? heroInstruction(kid.hero) : "";

  const { project } = await store.createProject(
    {
      title: String(b.title ?? "").trim().slice(0, 120) || theme.slice(0, 60),
      theme,
      style_id: styleId,
      age_group: age,
      format,
      kid_id: kidId,
      source: "panel",
      options: {
        titlePage: Boolean(b.title_page),
        blankBacks: Boolean(b.blank_backs),
        border: Math.max(0, Math.min(5, Number(b.border) || 0)),
        instructions: [heroLine, instructions].filter(Boolean).join(". "),
        nameOnPage: cleanName(String(b.name_on_page ?? "")) || undefined,
        ...(b.allow_text ? { allowText: true } : {}),
      },
    },
    pages,
  );
  return json(project, 201);
});
