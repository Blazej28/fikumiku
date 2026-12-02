import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import OpenAI from "openai";
import { zodResponseFormat } from "openai/helpers/zod";
import { z } from "zod";
import { config, hasTextAI, textProvider } from "./config";
import { AGE_GROUPS, type AgeGroup } from "./types";
import { claudeCost, openaiTextCost } from "./pricing";
import { trackUsage } from "./usage";

let client: Anthropic | null = null;
const claude = () => (client ??= new Anthropic());
let oaClient: OpenAI | null = null;
const openai = () => (oaClient ??= new OpenAI());

// content is plain text, or (for a photo) the provider's own list of image + text parts.
type Msg = { role: "user" | "assistant"; content: string | unknown[] };

/** One structured answer from the configured text model (Claude or OpenAI). */
async function ask<T extends z.ZodType>(purpose: string, system: string, messages: Msg[], schema: T): Promise<z.infer<T> | null> {
  return textProvider() === "openai" ? askOpenAI(purpose, system, messages, schema) : askClaude(purpose, system, messages, schema);
}

async function askClaude<T extends z.ZodType>(purpose: string, system: string, messages: Msg[], schema: T): Promise<z.infer<T> | null> {
  const res = await claude().messages.parse({
    model: config.claudeModel,
    max_tokens: 4000,
    system,
    output_config: { effort: "low", format: zodOutputFormat(schema) },
    messages: messages as Anthropic.MessageParam[],
  });
  const inTok = res.usage.input_tokens + (res.usage.cache_read_input_tokens ?? 0) + (res.usage.cache_creation_input_tokens ?? 0);
  await trackUsage({
    kind: "text",
    provider: "anthropic",
    model: config.claudeModel,
    purpose,
    input_tokens: inTok,
    output_tokens: res.usage.output_tokens,
    cost_usd: claudeCost(config.claudeModel, inTok, res.usage.output_tokens),
  });
  if (res.stop_reason === "refusal") return null;
  return res.parsed_output ?? null;
}

async function askOpenAI<T extends z.ZodType>(purpose: string, system: string, messages: Msg[], schema: T): Promise<z.infer<T> | null> {
  const model = config.openaiTextModel;
  const res = await openai().chat.completions.parse({
    model,
    messages: [{ role: "system", content: system }, ...(messages as OpenAI.ChatCompletionMessageParam[])],
    response_format: zodResponseFormat(schema, "answer"),
    max_completion_tokens: 2000,
  });
  const input = res.usage?.prompt_tokens ?? 0;
  const cached = res.usage?.prompt_tokens_details?.cached_tokens ?? 0;
  const output = res.usage?.completion_tokens ?? 0;
  await trackUsage({
    kind: "text",
    provider: "openai",
    model,
    purpose,
    input_tokens: input,
    output_tokens: output,
    cost_usd: openaiTextCost(model, input, cached, output),
  });
  const msg = res.choices[0]?.message;
  if (!msg || msg.refusal) return null;
  return (msg.parsed as z.infer<T> | null) ?? null;
}

// ---------------------------------------------------------------- scenes

const VARIATIONS = [
  "", "playing outdoors", "with friends", "at home", "in a magical forest", "at the seaside",
  "in winter snow", "having a picnic", "in a garden full of flowers", "at night with stars",
  "on an adventure", "celebrating a birthday", "in the city", "on a farm", "in space",
];

export interface Scene {
  pl: string;
  en: string;
}

/** Plans `count` different pages for a series about one theme. */
export async function planScenes(theme: string, count: number, age: AgeGroup, instructions: string): Promise<Scene[]> {
  if (hasTextAI()) {
    try {
      const out = await ask(
        "plan",
        "You plan coloring books. Each page must show a different, simple, drawable scene about the theme, suitable for the audience. Never put text in the scenes. Keep every scene wholesome.",
        [
          {
            role: "user",
            content: `Theme (may be in Polish): ${theme}\nAudience: ${AGE_GROUPS.find((a) => a.id === age)?.label}\nNumber of pages: ${count}\nExtra wishes: ${instructions || "none"}\n\nReturn exactly ${count} scenes. "pl" is a short Polish description for the parent (max 12 words), "en" is an English scene description for an image model (max 30 words).`,
          },
        ],
        z.object({ scenes: z.array(z.object({ pl: z.string(), en: z.string() })) }),
      );
      if (out && out.scenes.length) return out.scenes.slice(0, count);
    } catch (e) {
      console.error("planScenes", e);
    }
  }
  return Array.from({ length: count }, (_, i) => {
    const v = VARIATIONS[i % VARIATIONS.length];
    return { pl: theme + (i ? ` – scena ${i + 1}` : ""), en: `${theme}${v ? ", " + v : ""}` };
  });
}

/** Translates one Polish page description into an English image prompt. */
export async function sceneToEnglish(scene: string, allowText = false): Promise<string> {
  if (!hasTextAI()) return scene;
  try {
    const out = await ask(
      "tłumaczenie",
      allowText
        ? "Translate the coloring page scene into a short English description for an image model (max 30 words). Keep it wholesome. If the scene names a letter, number or word to learn, keep it exactly, in quotes, as big outlined characters; add no other text."
        : "Translate the coloring page scene into a short English description for an image model (max 30 words). Keep it wholesome. Never add text or letters to the scene.",
      [{ role: "user", content: scene }],
      z.object({ en: z.string() }),
    );
    return out?.en || scene;
  } catch (e) {
    console.error("sceneToEnglish", e);
    return scene;
  }
}

// ---------------------------------------------------------------- assistant

export interface AssistantReply {
  reply: string;
  action: "chat" | "generate";
  subject_pl: string;
  subject_en: string;
}

const AssistantSchema = z.object({
  reply: z.string(),
  action: z.enum(["chat", "generate"]),
  subject_pl: z.string(),
  subject_en: z.string(),
});

export async function assistantTurn(kid: { name: string; age_group: AgeGroup }, history: { role: "user" | "assistant"; text: string }[]): Promise<AssistantReply> {
  const last = history.filter((m) => m.role === "user").at(-1)?.text.trim() ?? "";
  if (!hasTextAI()) return simpleAssistant(kid.name, last);

  const age = AGE_GROUPS.find((a) => a.id === kid.age_group)?.label ?? "";
  const system = `Jesteś Fiku – wesoły, mały ołówek-stworek z aplikacji Fikumiku. Rozmawiasz głosem z dzieckiem o imieniu ${kid.name} (grupa wiekowa: ${age}) i rysujesz dla niego kolorowanki.

Zasady:
- Mów po polsku, ciepło i bardzo prosto. Odpowiedź to 1–2 krótkie zdania (będzie czytana na głos), bez emotikonów i bez list.
- Kiedy dziecko powie, co chce pokolorować, ustaw action="generate", w subject_pl wpisz krótko po polsku, co narysujesz, a w subject_en opis sceny po angielsku dla modelu obrazów (max 30 słów, bez napisów i liter). W reply powiedz radośnie, co rysujesz.
- Jeśli prośba jest niejasna, dopytaj jednym pytaniem (action="chat") albo zaproponuj 2 pomysły.
- Jeśli dziecko prosi o coś strasznego, brutalnego, nieodpowiedniego dla dzieci albo o prawdziwą osobę z imienia i nazwiska, łagodnie zaproponuj coś miłego zamiast tego (action="chat").
- Nie pytaj o dane osobowe, adres, szkołę ani zdjęcia. Nie obiecuj niczego poza rysowaniem.
- Przy action="chat" zostaw subject_pl i subject_en puste.`;

  try {
    const out = await ask(
      "rozmowa z Fiku",
      system,
      history.slice(-12).map((m) => ({ role: m.role, content: m.text || "…" })),
      AssistantSchema,
    );
    if (out) return out;
    return { reply: "Hmm, narysujmy coś innego. Może wesołego kotka albo rakietę?", action: "chat", subject_pl: "", subject_en: "" };
  } catch (e) {
    console.error("assistantTurn", e);
    return simpleAssistant(kid.name, last);
  }
}

// Works without any API key: treats what the child said as the subject.
function simpleAssistant(name: string, text: string): AssistantReply {
  const cleaned = text
    .replace(/^(fiku[,!]?\s*)?/i, "")
    .replace(/^(chcę|chce|chciałbym|chciałabym|narysuj( mi)?|poproszę|daj mi|zrób mi)\s+/i, "")
    .replace(/[.!?]+$/, "")
    .trim();
  const greeting = /^(cześć|hej|siema|dzień dobry|halo)\b/i.test(text);
  if (!cleaned || greeting || cleaned.split(/\s+/).length > 25) {
    return {
      reply: `Cześć ${name}! Powiedz mi, co chcesz pokolorować, na przykład dinozaura w kosmosie.`,
      action: "chat",
      subject_pl: "",
      subject_en: "",
    };
  }
  return { reply: `Super! Już rysuję: ${cleaned}.`, action: "generate", subject_pl: cleaned, subject_en: cleaned };
}

// ---------------------------------------------------------------- stories

export interface Story {
  title: string;
  hero_en: string; // the main character, described the same way for every picture
  pages: { text: string; scene_en: string }[];
}

/** Fiku writes a short tale; every page gets a few sentences and one picture to colour. */
export async function writeStory(opts: { theme: string; count: number; age: AgeGroup; kidName?: string; starKid?: boolean; photos?: Buffer[] }): Promise<Story> {
  const { theme, count, age, kidName, starKid } = opts;
  const photos = (opts.photos ?? []).slice(0, count);
  // Family photos: page 1 shows photo 1 and so on, and the tale is woven around them.
  const photoNote = photos.length
    ? `\nDołączam ${photos.length} ${photos.length === 1 ? "zdjęcie" : "zdjęć"} od rodziny, w tej kolejności. Strona nr N (dla N od 1 do ${photos.length}) opowiada o tym, co widać na zdjęciu nr N (te strony zostaną narysowane ze zdjęć, więc ich scene_en opisz krótko, co jest na zdjęciu). Pozostałe strony to dalszy ciąg bajki. Nie podawaj prawdziwych nazwisk ani adresów i nie opisuj szczegółów, po których można rozpoznać miejsce.`
    : "";
  if (hasTextAI()) {
    try {
      const out = await ask(
        "bajka",
        `Jesteś Fiku, autorem krótkich bajek na dobranoc z kolorowankami dla dzieci. Piszesz po polsku, ciepło, prosto i wesoło, z łagodnym zakończeniem. Bez przemocy i strachu. Każda strona to 2–3 krótkie zdania (najwyżej 280 znaków), które da się przeczytać na głos. Do każdej strony dajesz jedną prostą scenę do narysowania jako kolorowanka.`,
        [
          {
            role: "user" as const,
            content: `Temat bajki: ${theme}
Grupa wiekowa: ${AGE_GROUPS.find((a) => a.id === age)?.label}
Liczba stron: ${count}
${starKid && kidName ? `Bohaterem lub bohaterką bajki jest dziecko o imieniu ${kidName}.` : kidName ? `Bajka jest dla dziecka o imieniu ${kidName} (nie musi w niej występować).` : ""}

Zwróć:
- title: krótki polski tytuł bajki,
- hero_en: English description of the main character's look (max 25 words), always the same so every picture matches,
- pages: dokładnie ${count} stron; "text" to tekst bajki na stronie po polsku, "scene_en" to English scene for an image model (max 30 words, the main character visible, no text or letters).${photoNote}`,
          },
        ].map((m) => (photos.length ? { ...m, content: withImages(photos, m.content) } : m)),
        z.object({ title: z.string(), hero_en: z.string(), pages: z.array(z.object({ text: z.string(), scene_en: z.string() })) }),
      );
      if (out && out.pages.length) return { ...out, pages: out.pages.slice(0, count) };
    } catch (e) {
      console.error("writeStory", e);
    }
  }
  // Without a text AI key: a simple template tale, so the feature still works in demo mode.
  const hero = starKid && kidName ? kidName : "Mały bohater";
  const beats = [
    `Pewnego słonecznego dnia ${hero} wyrusza na wyprawę. Temat dnia: ${theme}.`,
    `Po drodze spotyka nowego przyjaciela, który bardzo chce się bawić.`,
    `Razem odkrywają coś niezwykłego i śmieją się do łez.`,
    `Potem przychodzi mała przygoda, ale wspólnie dają sobie radę.`,
    `Na koniec jedzą pyszny podwieczorek i patrzą na zachód słońca.`,
    `Wieczorem ${hero} zasypia z uśmiechem, marząc o kolejnej przygodzie.`,
  ];
  return {
    title: theme.slice(0, 60),
    hero_en: "a cheerful small child with round face and short hair",
    pages: Array.from({ length: count }, (_, i) => ({
      text: beats[Math.min(i, beats.length - 1)],
      scene_en: `${theme}, ${VARIATIONS[(i + 1) % VARIATIONS.length] || "outdoors"}`,
    })),
  };
}

// ---------------------------------------------------------------- child's hero

export interface Hero {
  hero_en: string;
  hero_pl: string;
}

const HeroSchema = z.object({ hero_en: z.string(), hero_pl: z.string() });
const HERO_SYSTEM = `You turn a child into a friendly cartoon character for black-and-white coloring pages.
Describe only what helps draw a recognisable cartoon: approximate age (toddler / preschooler / school kid), hair length, hairstyle and texture, bangs, glasses, freckles, missing teeth, a favourite accessory or typical clothing if visible.
Never guess or mention the child's name, ethnicity, religion, health, or anything sensitive. Never describe the background or other people. Skin and hair colour do not matter on a coloring page, so leave them out.
hero_en: English, max 25 words, starting with "a cheerful cartoon girl" / "a cheerful cartoon boy" / "a cheerful cartoon child".
hero_pl: the same in simple Polish for the parent, max 20 words.`;

/** Message content with JPEG photos first and then the text, in the configured provider's format. */
function withImages(jpegs: Buffer[], text: string): unknown[] {
  const openaiFormat = textProvider() === "openai";
  return [
    ...jpegs.map((j) => {
      const b64 = j.toString("base64");
      return openaiFormat
        ? { type: "image_url", image_url: { url: `data:image/jpeg;base64,${b64}`, detail: "low" } }
        : { type: "image", source: { type: "base64", media_type: "image/jpeg", data: b64 } };
    }),
    { type: "text", text },
  ];
}

/** Describes the child on a photo as a cartoon character. The photo is not stored anywhere. */
export async function describeHeroPhoto(jpeg: Buffer): Promise<Hero | null> {
  if (!hasTextAI()) return null;
  const ask_ = "Opisz to dziecko jako postać z kolorowanki. Jeśli na zdjęciu jest kilka osób, opisz najbardziej widoczne dziecko; jeśli nie ma żadnego dziecka, zwróć puste pola.";
  return ask("bohater ze zdjęcia", HERO_SYSTEM, [{ role: "user", content: withImages([jpeg], ask_) }], HeroSchema);
}

/** The mom typed (or corrected) the description in Polish: make the English one for the image model. */
export async function heroFromPolish(pl: string): Promise<Hero> {
  const text = pl.trim().slice(0, 300);
  if (!hasTextAI()) return { hero_en: `a cheerful cartoon child: ${text}`, hero_pl: text };
  try {
    const out = await ask("bohater z opisu", HERO_SYSTEM, [{ role: "user", content: `Opis od rodzica: ${text}\nZachowaj hero_pl prawie bez zmian (popraw tylko literówki).` }], HeroSchema);
    if (out?.hero_en) return out;
  } catch (e) {
    console.error("heroFromPolish", e);
  }
  return { hero_en: `a cheerful cartoon child: ${text}`, hero_pl: text };
}

/** Prompt line that puts the child's character into a picture. */
export const heroInstruction = (hero: string) => `The main character in the picture is ${hero}; show this same child clearly, as a cute cartoon, taking part in the scene`;
// ---------------------------------------------------------------- activity books

/** Polish words with short crossword clues for an activity book on any theme. */
export async function themeWords(theme: string, age: AgeGroup): Promise<{ word: string; clue: string }[]> {
  if (!hasTextAI()) return [];
  try {
    const out = await ask(
      "słowa do łamigłówek",
      "Tworzysz słowa do polskich łamigłówek dla dzieci (wykreślanki, krzyżówki). Każde słowo to jeden polski rzeczownik w mianowniku, bez spacji i myślników, 3–12 liter, z polskimi znakami gdzie trzeba. Podpowiedź to krótka zagadka (max 8 słów), która nie zawiera tego słowa. Wszystko musi być odpowiednie dla dzieci.",
      [{ role: "user", content: `Temat: ${theme}\nOdbiorcy: ${AGE_GROUPS.find((a) => a.id === age)?.label}\nPodaj 24 różne słowa związane z tematem.` }],
      z.object({ words: z.array(z.object({ word: z.string(), clue: z.string() })) }),
    );
    return out?.words ?? [];
  } catch (e) {
    console.error("themeWords", e);
    return [];
  }
}
