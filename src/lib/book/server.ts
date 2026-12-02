import "server-only";
import { themeWords } from "../ai";
import { requireFunds } from "../billing";
import { setUsageMeta, trackUsage } from "../usage";
import { defaultStyleFor } from "../styles";
import type { NewPage, Store } from "../store/types";
import { AGE_GROUPS, type AgeGroup, type Page, type PageFormat, type Project } from "../types";
import { renderBook, type RenderedPage } from "./layout";
import { planBook, regeneratePuzzle } from "./plan";
import { bookFonts, toPdf } from "./render";
import { DIFFICULTIES, PUZZLE_KINDS, type BookOptions, type BookPage, type CoverPage, type Difficulty, type PuzzleKind } from "./types";
import { BOOK_THEMES, cleanWord, findTheme, parseWordList, type WordClue } from "./words";

export const BOOK_FORMATS: PageFormat[] = ["a4", "square", "letter"];
export const MAX_BOOK_PAGES = 60;

export const difficultyFor = (age: AgeGroup): Difficulty =>
  age === "maluch" || age === "przedszkolak" ? "latwy" : age === "szkolny" ? "sredni" : "trudny";

type Row = { row: Page; data: BookPage | CoverPage | null };

export function parseRows(pages: Page[]): Row[] {
  return pages.map((row) => {
    try {
      return { row, data: JSON.parse(row.scene) as BookPage | CoverPage };
    } catch {
      return { row, data: null };
    }
  });
}

export const puzzles = (rows: Row[]) => rows.filter((r): r is { row: Page; data: BookPage } => Boolean(r.data) && r.data!.kind !== "okladka");

export async function renderProject(project: Project, pages: Page[]): Promise<RenderedPage[]> {
  const book = project.options.book;
  const rows = parseRows(pages);
  const cover = rows.find((r) => r.data?.kind === "okladka" && r.row.status === "done" && r.row.image_path);
  const theme = book ? findTheme(book.themeId) : undefined;
  return renderBook(
    {
      title: project.title,
      subtitle: `Łamigłówki · ${theme?.label ?? project.theme}`,
      format: project.format,
      name: book?.name ?? "",
      titlePage: project.options.titlePage,
      answers: book?.answers ?? true,
      coverImage: cover?.row.image_path ?? null,
      pages: puzzles(rows).map((r) => r.data),
    },
    await bookFonts(),
  );
}

export async function bookPdf(store: Store, project: Project) {
  const pages = await store.listPages(project.id);
  const rendered = await renderProject(project, pages);
  return toPdf(project.title, rendered, (p) => store.getImage(p));
}

const toRow = (p: BookPage, position: number) => ({ position, scene: JSON.stringify(p), prompt_en: null, status: "done" as const });

/** Turns the creator form into book options; asks Fiku (AI) for words only for an own theme without a word list. */
export async function readOptions(b: Record<string, unknown>, age: AgeGroup, kidName: string): Promise<{ options: BookOptions; themeLabel: string } | { error: string }> {
  const kinds = (Array.isArray(b.kinds) ? b.kinds : []).filter((k): k is PuzzleKind => PUZZLE_KINDS.some((x) => x.id === k));
  if (!kinds.length) return { error: "Wybierz przynajmniej jeden rodzaj zadań." };
  const difficulty = (DIFFICULTIES.some((d) => d.id === b.difficulty) ? b.difficulty : difficultyFor(age)) as Difficulty;
  const themeId = String(b.theme_id ?? "");
  const own = parseWordList(String(b.words ?? ""));
  let words: WordClue[];
  let themeLabel: string;
  const builtIn = findTheme(themeId);
  if (builtIn) {
    words = own.length >= 6 ? own : [...own, ...builtIn.words.filter((w) => !own.some((o) => o.w === w.w))];
    themeLabel = builtIn.label;
  } else {
    themeLabel = String(b.theme ?? "").trim().slice(0, 80);
    if (!themeLabel && !own.length) return { error: "Wybierz temat albo wpisz własny." };
    words = own;
    if (words.length < 10 && themeLabel) {
      const ai = (await themeWords(themeLabel, age))
        .map((x) => ({ w: cleanWord(x.word), clue: x.clue.trim().slice(0, 80) }))
        .filter((x): x is WordClue => Boolean(x.w) && !words.some((o) => o.w === x.w));
      words = [...words, ...ai];
    }
    const needsWords = kinds.some((k) => ["wykreslanka", "krzyzowka", "rozsypanka", "literki", "szyfr"].includes(k));
    if (words.length < 6 && needsWords) {
      return { error: "Do własnego tematu wpisz przynajmniej 6 słów (każde w nowej linii, np. „sanki – zjeżdżasz na nich z górki”)." };
    }
    if (!words.length) words = BOOK_THEMES[0].words;
    themeLabel ||= "Moje słowa";
  }
  const name = String(b.name ?? kidName ?? "").trim().slice(0, 20);
  return {
    themeLabel,
    options: {
      kinds,
      difficulty,
      answers: b.answers !== false,
      themeId: builtIn ? builtIn.id : "wlasny",
      words,
      script: b.script === "drukowane" ? "drukowane" : "pisane",
      name,
      seed: Math.floor(Math.random() * 2 ** 31),
      cover: Boolean(b.cover),
    },
  };
}

/** Activity-book pages cost no AI, but moms pay a set share of a coloring page for each (see billing). */
async function chargePages(store: Store, project: Project, units: number, purpose: string) {
  const kid = project.kid_id ? await store.getKid(project.kid_id) : null;
  setUsageMeta({ project_id: project.id, kid_id: project.kid_id, kid_name: kid?.name ?? null });
  await trackUsage({ kind: "puzzle", units, provider: "fikumiku", model: "łamigłówki", purpose, input_tokens: 0, output_tokens: 0, cost_usd: 0 });
}

const fundsFor = (store: Store, pages: number) => requireFunds(pages, () => store.isAdmin(), "puzzle");

export async function createBook(store: Store, b: Record<string, unknown>) {
  const pageCount = Math.max(1, Math.min(MAX_BOOK_PAGES, Number(b.page_count) || 10));
  await fundsFor(store, pageCount);
  let kid = null;
  if (b.kid_id) kid = await store.getKid(String(b.kid_id));
  const age = (AGE_GROUPS.some((a) => a.id === b.age_group) ? b.age_group : kid?.age_group ?? "szkolny") as AgeGroup;
  const read = await readOptions(b, age, kid?.name ?? "");
  if ("error" in read) return read;
  const { options, themeLabel } = read;
  const format = (BOOK_FORMATS.includes(b.format as PageFormat) ? b.format : "a4") as PageFormat;
  const planned = planBook(options, pageCount, format);
  const rows: NewPage[] = planned.map((p, i) => toRow(p, i + 1));
  if (options.cover) {
    const theme = findTheme(options.themeId);
    const cover: CoverPage = { kind: "okladka", title: "Okładka" };
    rows.unshift({ position: 0, scene: JSON.stringify(cover), prompt_en: theme ? theme.en : themeLabel, status: "pending" });
  }
  const title = String(b.title ?? "").trim().slice(0, 120) || (options.name ? `Łamigłówki: ${themeLabel} (${options.name})` : `Łamigłówki: ${themeLabel}`);
  const { project } = await store.createProject(
    {
      title,
      theme: themeLabel,
      style_id: defaultStyleFor(age).id,
      age_group: age,
      format,
      kid_id: kid?.id ?? null,
      source: "book",
      options: { titlePage: b.title_page !== false, blankBacks: false, border: 0, instructions: "", book: options },
    },
    rows,
  );
  await chargePages(store, project, planned.length, "activity book");
  return { project };
}

/** Book page actions: new version of one puzzle, or more pages of a kind. */
export async function regenerate(store: Store, project: Project, page: Page) {
  const book = project.options.book;
  const [parsed] = parseRows([page]);
  if (!book || !parsed.data || parsed.data.kind === "okladka") throw new Error("Tej strony nie da się wylosować od nowa.");
  await fundsFor(store, 1);
  const next = regeneratePuzzle(parsed.data, book, project.format, Math.floor(Math.random() * 2 ** 31));
  await store.updatePage(page.id, { scene: JSON.stringify(next) });
  await chargePages(store, project, 1, "activity book: inna wersja");
}

export async function addPuzzles(store: Store, project: Project, kind: PuzzleKind, count: number) {
  const book = project.options.book;
  if (!book) throw new Error("To nie jest activity book.");
  const pages = await store.listPages(project.id);
  const rows = puzzles(parseRows(pages));
  if (rows.length + count > MAX_BOOK_PAGES) throw new Error(`Książeczka może mieć najwyżej ${MAX_BOOK_PAGES} stron z zadaniami.`);
  await fundsFor(store, count);
  const sameKind = rows.filter((r) => r.data.kind === kind);
  const lastNo = Math.max(0, ...sameKind.map((r) => r.data.no));
  const writingPages = rows.filter((r) => r.data.kind === "pisanie").length;
  const opts = { ...book, kinds: [kind] };
  const fresh = planBook({ ...opts, seed: Math.floor(Math.random() * 2 ** 31) }, count + (kind === "pisanie" ? writingPages : 0), project.format)
    .slice(kind === "pisanie" ? writingPages : 0)
    .map((p, i) => ({ ...p, no: lastNo + i + 1, title: p.kind === "pisanie" ? p.title : p.title.replace(/\d+$/, String(lastNo + i + 1)) }));
  const start = Math.max(0, ...pages.map((p) => p.position)) + 1;
  await store.addPages(project.id, fresh.map((p, i) => toRow(p, start + i)));
  await chargePages(store, project, fresh.length, "activity book: nowe strony");
}
