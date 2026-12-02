// Algorithmic puzzle generators. No AI, no cost: every puzzle comes from a seed.
import { pick, randInt, shuffle, type Rng } from "./rng";
import type {
  Arithmetic, Cipher, Crossword, Difficulty, Exercise, Maze, MissingLetters, Scramble, Sudoku, WordSearch,
} from "./types";
import type { WordClue } from "./words";

const ALPHABET = "AĄBCĆDEĘFGHIJKLŁMNŃOÓPRSŚTUWYZŹŻ";
const lvl = <T>(d: Difficulty, easy: T, mid: T, hard: T) => (d === "latwy" ? easy : d === "sredni" ? mid : hard);

// ---------------------------------------------------------------- word search

export function wordSearch(words: WordClue[], d: Difficulty, r: Rng): WordSearch {
  const size = lvl(d, 8, 11, 14);
  const max = lvl(d, 6, 10, 14);
  const dirs: [number, number][] = lvl(d,
    [[0, 1], [1, 0]],
    [[0, 1], [1, 0], [1, 1], [-1, 1]],
    [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]],
  );
  const grid: string[][] = Array.from({ length: size }, () => Array(size).fill(""));
  const placed: WordSearch["words"] = [];
  const pool = shuffle(r, words.filter((w) => w.w.length <= size && w.w.length >= 3)).slice(0, max * 2);
  pool.sort((a, b) => b.w.length - a.w.length);

  for (const { w } of pool) {
    if (placed.length >= max || placed.some((p) => p.w === w)) continue;
    for (let tries = 0; tries < 300; tries++) {
      const [dr, dc] = pick(r, dirs);
      const r0 = randInt(r, 0, size - 1);
      const c0 = randInt(r, 0, size - 1);
      const rEnd = r0 + dr * (w.length - 1);
      const cEnd = c0 + dc * (w.length - 1);
      if (rEnd < 0 || rEnd >= size || cEnd < 0 || cEnd >= size) continue;
      let ok = true;
      for (let i = 0; i < w.length && ok; i++) {
        const cell = grid[r0 + dr * i][c0 + dc * i];
        if (cell && cell !== w[i]) ok = false;
      }
      if (!ok) continue;
      for (let i = 0; i < w.length; i++) grid[r0 + dr * i][c0 + dc * i] = w[i];
      placed.push({ w, r: r0, c: c0, dr, dc });
      break;
    }
  }
  // Filler letters: mostly letters from the hidden words, so they don't stand out.
  const source = placed.map((p) => p.w).join("") + ALPHABET;
  for (const row of grid) for (let c = 0; c < size; c++) if (!row[c]) row[c] = source[Math.floor(r() * source.length)];
  placed.sort((a, b) => a.w.localeCompare(b.w, "pl"));
  return { kind: "wykreslanka", size, grid: grid.map((row) => row.join("")), words: placed };
}

// ---------------------------------------------------------------- crossword

interface Placed { w: string; clue: string; r: number; c: number; across: boolean }

function tryCrossword(words: WordClue[], max: number, r: Rng): Placed[] {
  const cells = new Map<string, { ch: string; a: boolean; d: boolean }>();
  const key = (row: number, col: number) => `${row},${col}`;
  const placed: Placed[] = [];

  const fits = (w: string, row: number, col: number, across: boolean): number => {
    const dr = across ? 0 : 1;
    const dc = across ? 1 : 0;
    if (cells.has(key(row - dr, col - dc)) || cells.has(key(row + dr * w.length, col + dc * w.length))) return -1;
    let crossings = 0;
    for (let i = 0; i < w.length; i++) {
      const rr = row + dr * i;
      const cc = col + dc * i;
      const cell = cells.get(key(rr, cc));
      if (cell) {
        if (cell.ch !== w[i] || (across ? cell.a : cell.d)) return -1;
        crossings++;
      } else if (cells.has(key(rr + dc, cc + dr)) || cells.has(key(rr - dc, cc - dr))) {
        return -1; // would touch a parallel word
      }
    }
    return crossings;
  };
  const put = (p: Placed) => {
    for (let i = 0; i < p.w.length; i++) {
      const k = key(p.r + (p.across ? 0 : i), p.c + (p.across ? i : 0));
      const cell = cells.get(k) ?? { ch: p.w[i], a: false, d: false };
      if (p.across) cell.a = true;
      else cell.d = true;
      cells.set(k, cell);
    }
    placed.push(p);
  };

  const [first, ...rest] = words;
  put({ ...first, r: 0, c: 0, across: r() < 0.5 });
  let pending = rest;
  for (let round = 0; round < 3 && placed.length < max; round++) {
    const left: WordClue[] = [];
    for (const wc of pending) {
      if (placed.length >= max) break;
      let best: { p: Placed; score: number } | null = null;
      for (const p of placed) {
        for (let i = 0; i < p.w.length; i++) {
          for (let j = 0; j < wc.w.length; j++) {
            if (p.w[i] !== wc.w[j]) continue;
            const across = !p.across;
            const row = p.across ? p.r - j : p.r + i;
            const col = p.across ? p.c + i : p.c - j;
            const n = fits(wc.w, row, col, across);
            if (n < 1) continue;
            const score = n * 10 + r();
            if (!best || score > best.score) best = { p: { ...wc, r: row, c: col, across }, score };
          }
        }
      }
      if (best) put(best.p);
      else left.push(wc);
    }
    pending = left;
  }
  return placed;
}

export function crossword(words: WordClue[], d: Difficulty, r: Rng): Crossword {
  const max = lvl(d, 6, 9, 12);
  const maxLen = lvl(d, 8, 11, 13);
  const pool = words.filter((w) => w.w.length >= 3 && w.w.length <= maxLen);
  let best: Placed[] = [];
  for (let attempt = 0; attempt < 12 && best.length < max; attempt++) {
    const list = shuffle(r, pool).slice(0, max + 6).sort((a, b) => b.w.length - a.w.length);
    const got = tryCrossword(list, max, r);
    const span = (ps: Placed[]) => {
      const rs = ps.flatMap((p) => [p.r, p.r + (p.across ? 0 : p.w.length - 1)]);
      const cs = ps.flatMap((p) => [p.c, p.c + (p.across ? p.w.length - 1 : 0)]);
      return Math.max(Math.max(...rs) - Math.min(...rs), Math.max(...cs) - Math.min(...cs));
    };
    if (got.length > best.length || (got.length === best.length && span(got) < span(best))) best = got;
  }
  const minR = Math.min(...best.map((p) => p.r));
  const minC = Math.min(...best.map((p) => p.c));
  const norm = best.map((p) => ({ ...p, r: p.r - minR, c: p.c - minC }));
  const h = Math.max(...norm.map((p) => p.r + (p.across ? 1 : p.w.length)));
  const w = Math.max(...norm.map((p) => p.c + (p.across ? p.w.length : 1)));
  // Number the starting cells in reading order.
  const starts = [...new Set(norm.map((p) => p.r * 100 + p.c))].sort((a, b) => a - b);
  const entries = norm.map((p) => ({ ...p, n: starts.indexOf(p.r * 100 + p.c) + 1 }));
  entries.sort((a, b) => a.n - b.n);
  return { kind: "krzyzowka", w, h, entries };
}

// ---------------------------------------------------------------- maze

export function maze(d: Difficulty, aspect: number, r: Rng): Maze {
  const cols = lvl(d, 7, 13, 20);
  const rows = Math.max(5, Math.round(cols * aspect));
  // Every cell starts with both walls; the walk knocks them down.
  const walls = new Array(cols * rows).fill(3);
  const seen = new Array(cols * rows).fill(false);
  const stack = [0];
  seen[0] = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const cr = Math.floor(cur / cols);
    const cc = cur % cols;
    const next = shuffle(r, [[0, 1], [1, 0], [0, -1], [-1, 0]])
      .map(([dr, dc]) => [cr + dr, cc + dc])
      .filter(([nr, nc]) => nr >= 0 && nc >= 0 && nr < rows && nc < cols && !seen[nr * cols + nc]);
    if (!next.length) {
      stack.pop();
      continue;
    }
    const [nr, nc] = next[0];
    const n = nr * cols + nc;
    if (nr === cr) walls[cr * cols + Math.min(cc, nc)] &= ~1;
    else walls[Math.min(cr, nr) * cols + cc] &= ~2;
    seen[n] = true;
    stack.push(n);
  }
  return { kind: "labirynt", cols, rows, cells: walls.join("") };
}

/** Shortest path from the top-left cell to the bottom-right cell. */
export function solveMaze(m: Maze): number[] {
  const { cols, rows } = m;
  const w = [...m.cells].map(Number);
  const prev = new Array(cols * rows).fill(-1);
  const queue = [0];
  prev[0] = 0;
  while (queue.length) {
    const cur = queue.shift()!;
    if (cur === cols * rows - 1) break;
    const r = Math.floor(cur / cols);
    const c = cur % cols;
    const moves: number[] = [];
    if (c < cols - 1 && !(w[cur] & 1)) moves.push(cur + 1);
    if (r < rows - 1 && !(w[cur] & 2)) moves.push(cur + cols);
    if (c > 0 && !(w[cur - 1] & 1)) moves.push(cur - 1);
    if (r > 0 && !(w[cur - cols] & 2)) moves.push(cur - cols);
    for (const n of moves) if (prev[n] === -1) { prev[n] = cur; queue.push(n); }
  }
  const path = [cols * rows - 1];
  while (path[0] !== 0) path.unshift(prev[path[0]]);
  return path;
}

// ---------------------------------------------------------------- sudoku

function countSolutions(g: number[], n: number, br: number, bc: number, limit = 2): number {
  const i = g.indexOf(0);
  if (i < 0) return 1;
  const r = Math.floor(i / n);
  const c = i % n;
  let total = 0;
  for (let v = 1; v <= n && total < limit; v++) {
    if (allowed(g, n, br, bc, r, c, v)) {
      g[i] = v;
      total += countSolutions(g, n, br, bc, limit - total);
      g[i] = 0;
    }
  }
  return total;
}

function allowed(g: number[], n: number, br: number, bc: number, r: number, c: number, v: number) {
  for (let k = 0; k < n; k++) if (g[r * n + k] === v || g[k * n + c] === v) return false;
  const r0 = r - (r % br);
  const c0 = c - (c % bc);
  for (let i = 0; i < br; i++) for (let j = 0; j < bc; j++) if (g[(r0 + i) * n + c0 + j] === v) return false;
  return true;
}

function fill(g: number[], n: number, br: number, bc: number, rng: Rng): boolean {
  const i = g.indexOf(0);
  if (i < 0) return true;
  for (const v of shuffle(rng, Array.from({ length: n }, (_, k) => k + 1))) {
    if (allowed(g, n, br, bc, Math.floor(i / n), i % n, v)) {
      g[i] = v;
      if (fill(g, n, br, bc, rng)) return true;
      g[i] = 0;
    }
  }
  return false;
}

export function sudoku(d: Difficulty, r: Rng): Sudoku {
  const [n, br, bc, keep] = lvl(d, [4, 2, 2, 7], [6, 2, 3, 16], [9, 3, 3, 32]);
  const g = new Array(n * n).fill(0);
  fill(g, n, br, bc, r);
  const solution = g.join("");
  const puzzle = [...g];
  for (const i of shuffle(r, Array.from({ length: n * n }, (_, k) => k))) {
    if (puzzle.filter(Boolean).length <= keep) break;
    const v = puzzle[i];
    puzzle[i] = 0;
    if (countSolutions([...puzzle], n, br, bc) !== 1) puzzle[i] = v;
  }
  return { kind: "sudoku", n, br, bc, puzzle: puzzle.join(""), solution };
}

// ---------------------------------------------------------------- arithmetic

function exerciseFor(res: number, d: Difficulty, r: Rng): Exercise {
  if (d !== "latwy" && res > 1 && r() < (d === "trudny" ? 0.6 : 0.25)) {
    const divisors = Array.from({ length: res }, (_, k) => k + 1).filter((k) => res % k === 0 && k > 1 && k < res && k <= 10 && res / k <= 10);
    if (divisors.length) {
      const a = pick(r, divisors);
      return { a, op: "×", b: res / a, res, hide: 0 };
    }
    if (d === "trudny" && res <= 10) {
      const b = randInt(r, 2, 9);
      return { a: res * b, op: ":", b, res, hide: 0 };
    }
  }
  const top = lvl(d, 10, 20, 100);
  if (r() < 0.5 && res < top) {
    const b = randInt(r, 1, Math.min(top - res, lvl(d, 9, 15, 50)));
    return { a: res + b, op: "-", b, res, hide: 0 };
  }
  const a = randInt(r, 0, res);
  return { a, op: "+", b: res - a, res, hide: 0 };
}

export function arithmetic(d: Difficulty, r: Rng): Arithmetic {
  const count = lvl(d, 12, 16, 20);
  const max = lvl(d, 10, 20, 100);
  const items: Exercise[] = [];
  for (let i = 0; i < count; i++) {
    const e = exerciseFor(randInt(r, d === "latwy" ? 1 : 2, max), d, r);
    if (d !== "latwy" && r() < (d === "trudny" ? 0.4 : 0.25)) e.hide = r() < 0.5 ? 1 : 2;
    items.push(e);
  }
  return { kind: "dzialania", items };
}

export function cipher(words: WordClue[], d: Difficulty, r: Rng): Cipher {
  const maxLen = lvl(d, 5, 8, 10);
  const pool = words.filter((w) => w.w.length >= 3 && w.w.length <= maxLen && new Set(w.w).size <= 9);
  const word = (pool.length ? pick(r, pool) : { w: "FIKUMIKU" }).w;
  const letters = [...new Set(word)];
  const max = lvl(d, 10, 20, 50);
  const nums = shuffle(r, Array.from({ length: max }, (_, k) => k + 1));
  const decoys = shuffle(r, [...ALPHABET].filter((ch) => !letters.includes(ch))).slice(0, Math.max(0, lvl(d, 8, 10, 12) - letters.length));
  const map = new Map<string, number>();
  [...letters, ...decoys].forEach((ch, i) => map.set(ch, nums[i]));
  const legend = [...map.entries()].map(([letter, num]) => ({ letter, num })).sort((a, b) => a.num - b.num);
  const items = [...word].map((ch) => exerciseFor(map.get(ch)!, d, r));
  return { kind: "szyfr", word, items, legend };
}

// ---------------------------------------------------------------- letters

export function scramble(words: WordClue[], d: Difficulty, r: Rng): Scramble {
  const count = lvl(d, 5, 7, 9);
  const maxLen = lvl(d, 5, 8, 12);
  const pool = shuffle(r, words.filter((w) => w.w.length >= 3 && w.w.length <= maxLen)).slice(0, count);
  return {
    kind: "rozsypanka",
    items: pool.map(({ w, clue }) => {
      let s = w;
      for (let k = 0; k < 10 && s === w; k++) s = shuffle(r, [...w]).join("");
      return { w, s, clue: d === "trudny" ? "" : clue };
    }),
  };
}

// Polish spelling traps first: ó/u, rz/ż, ch/h; then letters with a tail or a dot.
const TRAPS: { find: string; choices: string[] }[] = [
  { find: "Ó", choices: ["ó", "u"] },
  { find: "RZ", choices: ["rz", "ż"] },
  { find: "Ż", choices: ["ż", "rz"] },
  { find: "CH", choices: ["ch", "h"] },
  { find: "U", choices: ["u", "ó"] },
  { find: "H", choices: ["h", "ch"] },
  { find: "Ą", choices: ["ą", "o"] },
  { find: "Ę", choices: ["ę", "e"] },
  { find: "Ś", choices: ["ś", "s"] },
  { find: "Ć", choices: ["ć", "c"] },
  { find: "Ł", choices: ["ł", "l"] },
  { find: "Ń", choices: ["ń", "n"] },
  { find: "Ź", choices: ["ź", "ż"] },
];

export function missingLetters(words: WordClue[], d: Difficulty, r: Rng): MissingLetters {
  const count = lvl(d, 8, 10, 12);
  const items: MissingLetters["items"] = [];
  const pool = shuffle(r, words.filter((w) => w.w.length >= 3));
  // Words with a spelling trap go first.
  const scored = pool.map((wc) => ({ wc, trap: TRAPS.find((t) => wc.w.includes(t.find) && !(t.find === "H" && wc.w.includes("CH")) && !(t.find === "Ż" && wc.w.includes("RZ"))) }));
  scored.sort((a, b) => Number(Boolean(b.trap)) - Number(Boolean(a.trap)));
  for (const { wc, trap } of scored.slice(0, count)) {
    if (trap) {
      const start = wc.w.indexOf(trap.find);
      items.push({ w: wc.w, start, len: trap.find.length, choices: d === "trudny" ? [] : trap.choices });
    } else {
      const start = randInt(r, 1, wc.w.length - 1);
      items.push({ w: wc.w, start, len: 1, choices: [] });
    }
  }
  return { kind: "literki", items };
}
