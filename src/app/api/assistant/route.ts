import { withUser, json, fail } from "@/lib/api";
import { assistantTurn, heroInstruction } from "@/lib/ai";
import { defaultStyleFor } from "@/lib/styles";
import { imageProviderReady } from "@/lib/config";
import { setUsageMeta } from "@/lib/usage";
import { fundsProblem } from "@/lib/billing";

export const maxDuration = 60;

// One turn of the voice conversation in kid mode. When the assistant decides
// to draw, a one-page project is created for the child and its page id returned.
export const POST = withUser(async (req, { store }) => {
  const b = await req.json();
  const kid = await store.getKid(String(b.kid_id ?? ""));
  if (!kid) return fail("Nie ma takiego dziecka.", 404);
  setUsageMeta({ kid_id: kid.id, kid_name: kid.name });
  const history = (Array.isArray(b.history) ? b.history : [])
    .filter((m: { role?: string; text?: unknown }) => (m.role === "user" || m.role === "assistant") && typeof m.text === "string")
    .map((m: { role: "user" | "assistant"; text: string }) => ({ role: m.role, text: m.text.slice(0, 500) }))
    .slice(-12);
  if (!history.length || history.at(-1).role !== "user") return fail("Brak wiadomości.");

  const NO_FUNDS = "Ojej, skończyły mi się kredki. Poproś mamę, żeby je doładowała, a od razu narysuję!";
  const isAdmin = () => store.isAdmin();
  if ((await fundsProblem({ pages: 0 })) && !(await isAdmin())) return json({ reply: NO_FUNDS, noFunds: true });

  const turn = await assistantTurn(kid, history);
  if (turn.action !== "generate") return json({ reply: turn.reply });

  if (!imageProviderReady()) {
    return json({ reply: "Ojej, moje kredki jeszcze śpią. Poproś mamę, żeby je obudziła w ustawieniach." });
  }
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  const used = await store.countKidPagesSince(kid.id, since);
  if (used >= kid.daily_limit) {
    return json({ reply: `Na dziś narysowałem już ${used} kolorowanek. Pokolorujmy te, które mamy, a jutro narysuję nowe!` });
  }

  if ((await fundsProblem({ pages: 1 })) && !(await isAdmin())) return json({ reply: NO_FUNDS, noFunds: true });

  const style = defaultStyleFor(kid.age_group);
  const { pages } = await store.createProject(
    {
      title: turn.subject_pl.slice(0, 80) || "Kolorowanka",
      theme: turn.subject_pl,
      style_id: style.id,
      age_group: kid.age_group,
      format: "a4",
      kid_id: kid.id,
      source: "kid",
      // "Bohater dziecka": the child appears in the picture when the mom set it up and the kid kept it on.
      options: { titlePage: false, blankBacks: false, border: 0, instructions: b.as_hero !== false && kid.hero ? heroInstruction(kid.hero) : "" },
    },
    [{ position: 0, scene: turn.subject_pl, prompt_en: turn.subject_en || null }],
  );
  return json({ reply: turn.reply, pageId: pages[0].id });
});
