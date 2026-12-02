// Handwriting practice in the Polish school style: "szlaczki" (pattern lines to
// trace) and letters, words and names to write on three-band school lines.
import { pick, shuffle, type Rng } from "./rng";
import type { Difficulty, Patterns, Script, Writing } from "./types";
import type { WordClue } from "./words";
import { f } from "./pictures";

type Fn = (t: number) => [number, number]; // t in 0..1 → (u along in x-heights, v up in x-heights)

interface Pattern {
  id: string;
  level: number; // 0 easy, 1 medium, 2 hard
  period: number; // width of one repeat, in x-heights
  steps: number;
  fn: Fn;
}

const P: Pattern[] = [
  { id: "fala", level: 0, period: 1.6, steps: 24, fn: (t) => [t * 1.6, 0.5 - 0.5 * Math.cos(2 * Math.PI * t)] },
  { id: "zygzak", level: 0, period: 1, steps: 2, fn: (t) => [t, t < 0.5 ? t * 2 : 2 - t * 2] },
  { id: "miseczki", level: 0, period: 1, steps: 20, fn: (t) => [t, 1 - Math.sin(Math.PI * t)] },
  { id: "daszki", level: 0, period: 1, steps: 20, fn: (t) => [t, Math.sin(Math.PI * t)] },
  { id: "zabki", level: 0, period: 0.8, steps: 2, fn: (t) => (t < 0.5 ? [t * 1.6, t * 2] : [0.8, 2 - t * 2]) },
  { id: "kratka", level: 1, period: 1.2, steps: 4, fn: (t) => {
    const k = t * 4;
    if (k < 1) return [0, k];
    if (k < 2) return [(k - 1) * 0.6, 1];
    if (k < 3) return [0.6, 3 - k];
    return [0.6 + (k - 3) * 0.6, 0];
  } },
  { id: "petelki", level: 1, period: 2 * Math.PI * 0.2, steps: 30, fn: (t) => {
    const a = t * 2 * Math.PI;
    return [0.2 * a + 0.45 * Math.sin(a), 0.5 - 0.5 * Math.cos(a)];
  } },
  { id: "kolka", level: 1, period: 2 * Math.PI * 0.12, steps: 30, fn: (t) => {
    const a = t * 2 * Math.PI;
    return [0.12 * a + 0.48 * Math.sin(a), 0.5 - 0.5 * Math.cos(a)];
  } },
  { id: "wysokie-petelki", level: 2, period: 2 * Math.PI * 0.18, steps: 36, fn: (t) => {
    const a = t * 2 * Math.PI;
    return [0.18 * a + 0.42 * Math.sin(a), 1 - Math.cos(a)];
  } },
  { id: "fala-wysoka", level: 2, period: 1.4, steps: 24, fn: (t) => [t * 1.4, 1 - Math.cos(2 * Math.PI * t)] },
  { id: "dlugie-petelki", level: 2, period: 2 * Math.PI * 0.18, steps: 36, fn: (t) => {
    const a = t * 2 * Math.PI;
    return [0.18 * a + 0.42 * Math.sin(a), Math.cos(a) * 0.5 - 0.5];
  } },
];

// Combinations: one repeat of A followed by one of B.
const COMBOS: [string, string][] = [
  ["daszki", "petelki"],
  ["miseczki", "zygzak"],
  ["fala", "kolka"],
  ["daszki", "miseczki"],
  ["wysokie-petelki", "petelki"],
  ["zabki", "daszki"],
];

export const patternById = (id: string) => P.find((p) => p.id === id);

/** Path of one row of a pattern from x0 to x1. Returns the model part and the trace part separately. */
export function patternRow(id: string, x0: number, x1: number, base: number, xh: number, modelRepeats: number, traceUntil: number) {
  const parts = id.split("+").map((p) => patternById(p)!).filter(Boolean);
  if (!parts.length) return { model: "", trace: "" };
  let x = x0;
  let k = 0;
  let model = "";
  let trace = "";
  while (true) {
    const p = parts[k % parts.length];
    if (x + p.period * xh > x1) break;
    let seg = "";
    for (let i = 0; i <= p.steps; i++) {
      const [u, v] = p.fn(i / p.steps);
      seg += (i === 0 ? "M" : "L") + f(x + u * xh) + " " + f(base - v * xh);
    }
    if (k < modelRepeats) model += seg;
    else if (x < traceUntil) trace += seg;
    x += p.period * xh;
    k++;
  }
  return { model, trace };
}

export function patterns(d: Difficulty, r: Rng): Patterns {
  const level = d === "latwy" ? 0 : d === "sredni" ? 1 : 2;
  const single = P.filter((p) => p.level <= level && (level === 0 || p.level >= level - 1)).map((p) => p.id);
  const combos = level ? COMBOS.filter(([a, b]) => patternById(a)!.level <= level && patternById(b)!.level <= level).map(([a, b]) => `${a}+${b}`) : [];
  const pool = shuffle(r, [...single, ...combos]);
  const rows = Array.from({ length: 12 }, (_, i) => pool[i % pool.length]);
  return { kind: "szlaczki", rows, band: d === "latwy" ? 20 : d === "sredni" ? 15 : 11 };
}

// ---------------------------------------------------------------- writing

export const POLISH_LETTERS = ["A", "Ą", "B", "C", "Ć", "D", "E", "Ę", "F", "G", "H", "I", "J", "K", "L", "Ł", "M", "N", "Ń", "O", "Ó", "P", "R", "S", "Ś", "T", "U", "W", "Y", "Z", "Ź", "Ż"];

const lower = (w: string) => w.toLocaleLowerCase("pl-PL");
export const capitalize = (w: string) => w.charAt(0).toLocaleUpperCase("pl-PL") + w.slice(1).toLocaleLowerCase("pl-PL");

/** A letter page: the letter (upper + lower case) and a theme word that has it. */
export function letterPage(letter: string, words: WordClue[], script: Script, d: Difficulty, r: Rng): Writing {
  const has = words.filter((w) => w.w.includes(letter) && w.w.length <= 9);
  const lines = [letter, lower(letter)];
  if (has.length) lines.push(lower(pick(r, has).w));
  return { kind: "pisanie", mode: "litera", lines, script, band: d === "latwy" ? 18 : d === "sredni" ? 14 : 11 };
}

/** A words page: theme words (and the child's name first, if given). */
export function wordsPage(words: WordClue[], name: string, script: Script, d: Difficulty, r: Rng): Writing {
  const maxLen = d === "latwy" ? 5 : d === "sredni" ? 7 : 10;
  const pool = shuffle(r, words.filter((w) => w.w.length <= maxLen)).slice(0, 6).map((w) => lower(w.w));
  const lines = name ? [capitalize(name), ...pool.slice(0, 4)] : pool;
  return { kind: "pisanie", mode: "wyraz", lines, script, band: d === "latwy" ? 16 : d === "sredni" ? 13 : 10 };
}
