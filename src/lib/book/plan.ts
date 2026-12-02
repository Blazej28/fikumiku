import { makeRng } from "./rng";
import { arithmetic, cipher, crossword, maze, missingLetters, scramble, sudoku, wordSearch } from "./generators";
import { differences, dots } from "./pictures";
import { capitalize, letterPage, patterns, POLISH_LETTERS, wordsPage } from "./handwriting";
import { PUZZLE_KINDS, type BookOptions, type BookPage, type PuzzleData, type PuzzleKind, type Writing } from "./types";
import { contentBox } from "./layout";
import type { PageFormat } from "../types";

const SINGULAR: Record<PuzzleKind, string> = {
  wykreslanka: "Wykreślanka",
  krzyzowka: "Krzyżówka",
  labirynt: "Labirynt",
  kropki: "Połącz kropki",
  roznice: "Znajdź różnice",
  sudoku: "Sudoku",
  szyfr: "Szyfr",
  dzialania: "Policz",
  rozsypanka: "Rozsypanka",
  literki: "Brakujące litery",
  szlaczki: "Szlaczki",
  pisanie: "Piszę",
};

interface Ctx {
  opts: BookOptions;
  format: PageFormat;
  usedShapes: string[];
  writingIndex: number;
  letter?: string; // regenerating a letter page keeps its letter
  withName?: boolean;
  wordsMode?: boolean;
}

function writingTitle(w: Writing, name: string) {
  if (w.mode === "litera") return `Piszę literę ${w.lines[0]} ${w.lines[1]}`;
  return name && w.lines[0] === capitalize(name) ? "Piszę swoje imię" : "Piszę wyrazy";
}

/** Makes one puzzle. `n` is its number within its kind (1, 2, 3…). */
export function makePuzzle(kind: PuzzleKind, n: number, seed: number, ctx: Ctx): BookPage {
  const r = makeRng(seed);
  const { opts } = ctx;
  const d = opts.difficulty;
  const box = contentBox(ctx.format);
  const words = opts.words;
  let data: PuzzleData;
  let title = `${SINGULAR[kind]} ${n}`;
  switch (kind) {
    case "wykreslanka": data = wordSearch(words, d, r); break;
    case "krzyzowka": data = crossword(words, d, r); break;
    case "labirynt": data = maze(d, (box.h - 40) / box.w, r); break;
    case "kropki": {
      const dt = dots(d, r, ctx.usedShapes);
      ctx.usedShapes.push(dt.shape);
      if (ctx.usedShapes.length > 8) ctx.usedShapes.shift();
      data = dt;
      break;
    }
    case "roznice": data = differences(d, (box.h - 20) / 2 / box.w, r); break;
    case "sudoku": data = sudoku(d, r); break;
    case "szyfr": data = cipher(words, d, r); break;
    case "dzialania": data = arithmetic(d, r); break;
    case "rozsypanka": data = scramble(words, d, r); break;
    case "literki": data = missingLetters(words, d, r); break;
    case "szlaczki": data = patterns(d, r); break;
    case "pisanie": {
      const i = ctx.writingIndex++;
      const j = i - (opts.name ? 1 : 0);
      if (ctx.letter) {
        data = letterPage(ctx.letter, words, opts.script, d, r);
      } else if (ctx.wordsMode || j < 0 || j % 4 === 3) {
        data = wordsPage(words, j < 0 || ctx.withName ? opts.name : "", opts.script, d, r);
      } else {
        data = letterPage(POLISH_LETTERS[(j - Math.floor(j / 4)) % POLISH_LETTERS.length], words, opts.script, d, r);
      }
      title = writingTitle(data as Writing, opts.name);
      break;
    }
  }
  return { ...data, title, no: n };
}

/** Plans the whole book: the chosen kinds take turns, page after page. */
export function planBook(opts: BookOptions, count: number, format: PageFormat): BookPage[] {
  const kinds = opts.kinds.length ? opts.kinds : (["wykreslanka"] as PuzzleKind[]);
  const ctx: Ctx = { opts, format, usedShapes: [], writingIndex: 0 };
  const perKind = new Map<PuzzleKind, number>();
  return Array.from({ length: count }, (_, i) => {
    const kind = kinds[i % kinds.length];
    const n = (perKind.get(kind) ?? 0) + 1;
    perKind.set(kind, n);
    return makePuzzle(kind, n, opts.seed + i * 7919, ctx);
  });
}

/** Re-creates one puzzle with a fresh seed (keeps its kind and number). */
export function regeneratePuzzle(page: BookPage, opts: BookOptions, format: PageFormat, seed: number): BookPage {
  const ctx: Ctx = { opts, format, usedShapes: page.kind === "kropki" ? [page.shape] : [], writingIndex: 99 };
  if (page.kind === "pisanie") {
    if (page.mode === "litera") ctx.letter = page.lines[0];
    else {
      ctx.wordsMode = true;
      ctx.withName = Boolean(opts.name) && page.lines[0] === capitalize(opts.name);
    }
  }
  return makePuzzle(page.kind, page.no, seed, ctx);
}

export const kindLabel = (k: PuzzleKind) => PUZZLE_KINDS.find((x) => x.id === k)?.label ?? k;
