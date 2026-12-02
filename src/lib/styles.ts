import type { AgeGroup } from "./types";

// Fikumiku's own style library. Prompts are original and written in English
// because image models follow English best.
export interface ColoringStyle {
  id: string;
  name: string;
  emoji: string;
  description: string;
  complexity: string;
  audience: "dzieci" | "dorośli" | "wszyscy";
  bestFor: AgeGroup[];
  prompt: string;
}

export const STYLES: ColoringStyle[] = [
  {
    id: "grube-kontury",
    name: "Grube kontury",
    emoji: "🖍️",
    description: "Jeden duży, przyjazny obiekt, bardzo grube linie i dużo miejsca na kredkę.",
    complexity: "minimalna, 1–3 obiekty",
    audience: "dzieci",
    bestFor: ["maluch", "przedszkolak"],
    prompt:
      "extremely simple toddler coloring page, one big friendly subject centered, very thick bold uniform outlines, large closed shapes, no background or only a ground line, no small details",
  },
  {
    id: "bajkowy",
    name: "Bajkowy",
    emoji: "🏰",
    description: "Ciepła scenka z bajki z prostym tłem.",
    complexity: "niska, 5–10 elementów",
    audience: "dzieci",
    bestFor: ["przedszkolak", "szkolny"],
    prompt:
      "storybook style coloring page, cute rounded characters, thick clean outlines, simple background scenery, cheerful mood, wide open areas to color",
  },
  {
    id: "slodziaki",
    name: "Słodziaki",
    emoji: "🐱",
    description: "Urocze postacie z wielkimi oczami, w stylu naklejek.",
    complexity: "niska, 3–8 elementów",
    audience: "dzieci",
    bestFor: ["przedszkolak", "szkolny", "nastolatek"],
    prompt:
      "cute chibi kawaii style coloring page, big head small body, big shiny eyes, smiling, sticker-like composition, bold smooth outlines, small decorative stars and hearts around",
  },
  {
    id: "przygoda",
    name: "Przygoda",
    emoji: "🚀",
    description: "Dynamiczna scena jak z komiksu: kosmos, piraci, dinozaury, pojazdy.",
    complexity: "średnia, 10–20 elementów",
    audience: "dzieci",
    bestFor: ["szkolny", "nastolatek"],
    prompt:
      "adventure comic style coloring page, dynamic action scene, clear medium-weight outlines, detailed but readable background, fun and exciting, no shading",
  },
  {
    id: "zwierzaki",
    name: "Zwierzaki z natury",
    emoji: "🦊",
    description: "Zwierzęta w naturalnym otoczeniu, trochę bardziej realistyczne.",
    complexity: "średnia, 10–20 elementów",
    audience: "wszyscy",
    bestFor: ["szkolny", "nastolatek", "dorosly"],
    prompt:
      "nature illustration coloring page, friendly semi-realistic animal in its habitat, plants and landscape around, clean medium outlines, fur and leaf textures drawn as simple lines",
  },
  {
    id: "mandala",
    name: "Mandala",
    emoji: "🌀",
    description: "Symetryczne wzory do wyciszenia, z motywem w środku.",
    complexity: "wysoka, setki pól",
    audience: "dorośli",
    bestFor: ["nastolatek", "dorosly"],
    prompt:
      "symmetrical mandala coloring page, the subject integrated in the center, intricate radial geometric and floral patterns, fine crisp even line work, fills the page, relaxing",
  },
  {
    id: "botaniczny",
    name: "Ogród botaniczny",
    emoji: "🌿",
    description: "Kwiaty, liście i owady w eleganckiej, szczegółowej kresce.",
    complexity: "wysoka, 30+ elementów",
    audience: "dorośli",
    bestFor: ["dorosly"],
    prompt:
      "elegant botanical coloring page, detailed flowers leaves and small insects, fine line art like a vintage engraving but without hatching or shading, balanced full-page composition",
  },
  {
    id: "wzorki",
    name: "Wzorki i zentangle",
    emoji: "🧩",
    description: "Sylwetka tematu wypełniona drobnymi wzorami.",
    complexity: "bardzo wysoka",
    audience: "dorośli",
    bestFor: ["nastolatek", "dorosly"],
    prompt:
      "zentangle style coloring page, bold silhouette of the subject filled with many small decorative patterns, fine detailed line work, white background around the silhouette",
  },
];

export function getStyle(id: string): ColoringStyle {
  return STYLES.find((s) => s.id === id) ?? STYLES[0];
}

export function defaultStyleFor(age: AgeGroup): ColoringStyle {
  return STYLES.find((s) => s.bestFor[0] === age) ?? STYLES.find((s) => s.bestFor.includes(age)) ?? STYLES[0];
}

const AGE_PROMPT: Record<AgeGroup, string> = {
  maluch: "for a 2 year old, extremely simple",
  przedszkolak: "for a 4 year old, simple shapes",
  szkolny: "for a 6-8 year old child",
  nastolatek: "for a 10-12 year old",
  dorosly: "for adults, detailed",
};

export function buildImagePrompt(opts: {
  styleId: string;
  age: AgeGroup;
  scene: string;
  instructions?: string;
  allowText?: boolean;
}): string {
  const style = getStyle(opts.styleId);
  return [
    `Black and white coloring book page: ${opts.scene}.`,
    `Style: ${style.prompt}.`,
    `Audience: ${AGE_PROMPT[opts.age]}.`,
    opts.instructions ? `Extra instructions: ${opts.instructions}.` : "",
    opts.allowText
      ? "Pure black line art on a pure white background, closed outlines, no color, no gray, no shading, no hatching. Draw only the letters, numbers or words named above, spelled exactly, as thick hollow outlines that can be colored in; no other text, no signature, no frame. Wholesome and child-friendly."
      : "Pure black line art on a pure white background, closed outlines, no color, no gray, no shading, no hatching, no text, no letters, no numbers, no signature, no frame. Wholesome and child-friendly.",
  ]
    .filter(Boolean)
    .join(" ");
}
