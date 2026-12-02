import type { BookOptions } from "./book/types";

export type AgeGroup = "maluch" | "przedszkolak" | "szkolny" | "nastolatek" | "dorosly";
export type PageFormat = "a4" | "a4-poziomo" | "letter" | "square";
export type PageStatus = "pending" | "generating" | "done" | "error";

export interface AppUser {
  id: string;
  email: string;
  name: string;
  starter?: boolean; // starter examples already copied (Supabase app_metadata.fk_starter)
}

export interface Kid {
  id: string;
  user_id: string;
  name: string;
  age_group: AgeGroup;
  avatar: string; // emoji
  color: string; // hex
  daily_limit: number;
  /** "Bohater dziecka": how the child looks as a cartoon character (English, for the image model). */
  hero?: string | null;
  /** The same description in Polish, shown to the mom (she can edit it). */
  hero_pl?: string | null;
  created_at: string;
}

export interface ProjectOptions {
  titlePage: boolean;
  blankBacks: boolean; // every other page blank
  border: number; // 0 = none, 1–5 thickness
  instructions: string; // applies to every page
  nameOnPage?: string; // child's name in bubble letters at the top of every page
  story?: boolean; // a tale: each page.scene holds the story text printed under the picture
  allowText?: boolean; // education packs: big letters, numbers or words on the page
  book?: BookOptions; // activity books only
  demo?: boolean; // starter example copied into every account ("Przykład")
}

export interface Project {
  id: string;
  user_id: string;
  kid_id: string | null;
  title: string;
  theme: string;
  style_id: string;
  age_group: AgeGroup;
  format: PageFormat;
  options: ProjectOptions;
  source: "panel" | "kid" | "mail" | "book";
  created_at: string;
}

export interface Page {
  id: string;
  project_id: string;
  user_id: string;
  position: number;
  scene: string; // what is on the page (Polish, as typed/said)
  prompt_en: string | null; // English scene used for the image model
  status: PageStatus;
  image_path: string | null;
  error: string | null;
  created_at: string;
  updated_at: string;
}

/** A page the child coloured on screen (finger / mouse), kept in their gallery. */
export interface Artwork {
  id: string;
  user_id: string;
  kid_id: string;
  page_id: string | null;
  title: string;
  image_path: string;
  created_at: string;
  updated_at: string;
}

export const AGE_GROUPS: { id: AgeGroup; label: string; hint: string }[] = [
  { id: "maluch", label: "Maluchy 1–3", hint: "bardzo grube linie, 1–3 duże kształty" },
  { id: "przedszkolak", label: "Przedszkolaki 3–5", hint: "grube linie, mało detali" },
  { id: "szkolny", label: "Wczesnoszkolne 5–8", hint: "średnie linie, prosta scena" },
  { id: "nastolatek", label: "Starsze dzieci 9–12", hint: "więcej elementów i tła" },
  { id: "dorosly", label: "Dorośli", hint: "cienkie linie, dużo detali" },
];

export const FORMATS: { id: PageFormat; label: string; widthIn: number; heightIn: number }[] = [
  { id: "a4", label: "A4 (drukarka domowa)", widthIn: 8.27, heightIn: 11.69 },
  { id: "a4-poziomo", label: "A4 poziomo", widthIn: 11.69, heightIn: 8.27 },
  { id: "letter", label: "8,5×11 cala (Letter / KDP)", widthIn: 8.5, heightIn: 11 },
  { id: "square", label: "8,5×8,5 cala (kwadrat)", widthIn: 8.5, heightIn: 8.5 },
];

export interface Usage {
  id: string;
  user_id: string;
  user_email: string;
  kid_id: string | null;
  kid_name: string | null;
  project_id: string | null;
  page_id: string | null;
  kind: "image" | "text" | "puzzle"; // puzzle = activity-book pages (no AI cost, priced per page)
  units?: number; // pages charged by this entry (activity books)
  provider: string;
  model: string;
  purpose: string;
  input_tokens: number;
  output_tokens: number;
  cost_usd: number;
  created_at: string;
}
