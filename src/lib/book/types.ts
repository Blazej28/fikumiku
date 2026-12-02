import type { WordClue } from "./words";

export type PuzzleKind =
  | "wykreslanka"
  | "krzyzowka"
  | "labirynt"
  | "kropki"
  | "roznice"
  | "sudoku"
  | "szyfr"
  | "dzialania"
  | "rozsypanka"
  | "literki"
  | "szlaczki"
  | "pisanie";

export type Difficulty = "latwy" | "sredni" | "trudny";
export type Script = "pisane" | "drukowane";

export const PUZZLE_KINDS: { id: PuzzleKind; label: string; emoji: string; hint: string; group: "slowa" | "logika" | "pisanie" }[] = [
  { id: "wykreslanka", label: "Wykreślanki", emoji: "🔎", hint: "ukryte słowa w siatce liter", group: "slowa" },
  { id: "krzyzowka", label: "Krzyżówki", emoji: "✏️", hint: "hasła z podpowiedziami", group: "slowa" },
  { id: "rozsypanka", label: "Rozsypanki", emoji: "🔤", hint: "ułóż słowo z pomieszanych liter", group: "slowa" },
  { id: "literki", label: "Brakujące litery", emoji: "🅰️", hint: "ó czy u, rz czy ż, ch czy h", group: "slowa" },
  { id: "szyfr", label: "Szyfry", emoji: "🔐", hint: "policz i odkryj hasło", group: "logika" },
  { id: "dzialania", label: "Działania", emoji: "➕", hint: "dodawanie, odejmowanie, mnożenie", group: "logika" },
  { id: "labirynt", label: "Labirynty", emoji: "🌀", hint: "znajdź drogę do mety", group: "logika" },
  { id: "kropki", label: "Połącz kropki", emoji: "⭐", hint: "połącz po kolei i pokoloruj", group: "logika" },
  { id: "roznice", label: "Znajdź różnice", emoji: "👀", hint: "dwa obrazki, kilka różnic", group: "logika" },
  { id: "sudoku", label: "Sudoku", emoji: "🔢", hint: "4×4, 6×6 albo 9×9", group: "logika" },
  { id: "szlaczki", label: "Szlaczki", emoji: "〰️", hint: "fale, pętelki i zygzaki do rysowania po śladzie", group: "pisanie" },
  { id: "pisanie", label: "Nauka pisania", emoji: "✍️", hint: "litery, wyrazy i imię w liniaturze", group: "pisanie" },
];

export const DIFFICULTIES: { id: Difficulty; label: string; hint: string }[] = [
  { id: "latwy", label: "Łatwy", hint: "4–6 lat" },
  { id: "sredni", label: "Średni", hint: "6–9 lat" },
  { id: "trudny", label: "Trudny", hint: "9+ lat i dorośli" },
];

export interface BookOptions {
  kinds: PuzzleKind[];
  difficulty: Difficulty;
  answers: boolean; // answer key pages at the end
  themeId: string; // built-in theme id, or "wlasny"
  words: WordClue[]; // words used by word puzzles
  script: Script; // handwriting pages: cursive or print
  name: string; // child's name for the title page and handwriting
  seed: number;
  cover: boolean; // optional AI cover illustration
}

// ---------------------------------------------------------------- puzzle data stored per page

export interface WordSearch {
  kind: "wykreslanka";
  size: number;
  grid: string[]; // rows
  words: { w: string; r: number; c: number; dr: number; dc: number }[];
}

export interface Crossword {
  kind: "krzyzowka";
  w: number;
  h: number;
  entries: { w: string; clue: string; r: number; c: number; across: boolean; n: number }[];
}

export interface Maze {
  kind: "labirynt";
  cols: number;
  rows: number;
  cells: string; // per cell: bit 1 = wall on the right, bit 2 = wall below
}

export interface Dots {
  kind: "kropki";
  shape: string;
  pts: [number, number][]; // 0..1, in drawing order
  closed: boolean;
  extras: number[][]; // pre-drawn details in 0..1 units: [0, cx, cy, r] circle or [1, x1, y1, x2, y2, …] line
}

export interface DiffItem {
  type: string;
  x: number;
  y: number;
  s: number;
  d: number[]; // detail flags
}

export interface Differences {
  kind: "roznice";
  items: DiffItem[];
  changes: { i: number; detail: number }[]; // detail -1 = object removed
}

export interface Sudoku {
  kind: "sudoku";
  n: number;
  br: number; // box rows
  bc: number; // box cols
  puzzle: string; // "0" = empty
  solution: string;
}

export interface Exercise {
  a: number;
  op: "+" | "-" | "×" | ":";
  b: number;
  res: number;
  hide: 0 | 1 | 2; // 0 = result blank, 1 = first number blank, 2 = second number blank
}

export interface Cipher {
  kind: "szyfr";
  word: string;
  items: Exercise[]; // one per letter
  legend: { num: number; letter: string }[];
}

export interface Arithmetic {
  kind: "dzialania";
  items: Exercise[];
}

export interface Scramble {
  kind: "rozsypanka";
  items: { w: string; s: string; clue: string }[];
}

export interface MissingLetters {
  kind: "literki";
  items: { w: string; start: number; len: number; choices: string[] }[];
}

export interface Patterns {
  kind: "szlaczki";
  rows: string[]; // pattern ids
  band: number; // x-height of the writing lines in points
}

export interface Writing {
  kind: "pisanie";
  mode: "litera" | "wyraz";
  lines: string[]; // one text per model line, e.g. "Aa" or "kotek"
  script: Script;
  band: number;
}

export type PuzzleData =
  | WordSearch
  | Crossword
  | Maze
  | Dots
  | Differences
  | Sudoku
  | Cipher
  | Arithmetic
  | Scramble
  | MissingLetters
  | Patterns
  | Writing;

/** What a book page row stores (as JSON in fk_pages.scene). */
export type BookPage = PuzzleData & { title: string; no: number };
export interface CoverPage {
  kind: "okladka";
  title: string;
}
