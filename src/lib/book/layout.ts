// Lays out activity-book pages as simple shapes (paths and text, in points,
// origin top-left). The same shapes become the PDF and the SVG preview.
import { formatInfo } from "../formats";
import type { PageFormat } from "../types";
import { solveMaze } from "./generators";
import { DIFF_OBJECTS, circle, f, poly, rect } from "./pictures";
import { patternRow } from "./handwriting";
import type {
  Arithmetic, BookPage, Cipher, Crossword, Differences, Dots, Exercise, Maze, MissingLetters, Patterns, Scramble, Script, Sudoku, WordSearch, Writing,
} from "./types";

export interface Box { x: number; y: number; w: number; h: number }

export type Shape =
  | { t: "path"; d: string; stroke?: string; fill?: string; w?: number; dash?: number[] }
  | { t: "text"; x: number; y: number; s: string; size: number; bold?: boolean; anchor?: "start" | "middle" | "end"; color?: string }
  | { t: "image"; x: number; y: number; w: number; h: number; path: string };

export interface Fonts {
  measure(text: string, size: number, bold?: boolean): number;
  /** Text as outline path data, x-height = xh, sitting on `base`. */
  write(text: string, script: Script, xh: number, x: number, base: number): { d: string; width: number; start: [number, number] | null };
}

export interface RenderedPage { w: number; h: number; shapes: Shape[]; label: string }

export const MARGIN = 36;
const HEADER = 58;
const FOOTER = 18;
const INK = "#2b2140";
const SOFT = "#9a9a9a";
const ACCENT = "#ef476f";
const LINE_LIGHT = "#b9c6dd";
const LINE_DARK = "#5b7bbd";

export function pageSize(format: PageFormat) {
  const fi = formatInfo(format);
  return { w: fi.widthIn * 72, h: fi.heightIn * 72 };
}

export function contentBox(format: PageFormat): Box {
  const { w, h } = pageSize(format);
  return { x: MARGIN, y: MARGIN + HEADER, w: w - 2 * MARGIN, h: h - 2 * MARGIN - HEADER - FOOTER };
}

// ---------------------------------------------------------------- helpers

const text = (x: number, y: number, s: string, size: number, o: { bold?: boolean; anchor?: "start" | "middle" | "end"; color?: string } = {}): Shape => ({ t: "text", x, y, s, size, ...o });
const stroke = (d: string, w = 1, color = INK, dash?: number[]): Shape => ({ t: "path", d, stroke: color, w, dash });
const fill = (d: string, color = INK): Shape => ({ t: "path", d, fill: color });
const roundRect = (x: number, y: number, w: number, h: number, r: number) =>
  `M${f(x + r)} ${f(y)}H${f(x + w - r)}Q${f(x + w)} ${f(y)} ${f(x + w)} ${f(y + r)}V${f(y + h - r)}Q${f(x + w)} ${f(y + h)} ${f(x + w - r)} ${f(y + h)}H${f(x + r)}Q${f(x)} ${f(y + h)} ${f(x)} ${f(y + h - r)}V${f(y + r)}Q${f(x)} ${f(y)} ${f(x + r)} ${f(y)}Z`;

function wrap(F: Fonts, s: string, width: number, size: number, bold = false): string[] {
  const out: string[] = [];
  let line = "";
  for (const word of s.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && F.measure(next, size, bold) > width) {
      out.push(line);
      line = word;
    } else line = next;
  }
  if (line) out.push(line);
  return out;
}

/** Centered letter in a cell. */
const cellText = (cx: number, cy: number, s: string, size: number, bold = true, color = INK) => text(cx, cy + size * 0.36, s, size, { bold, anchor: "middle", color });

// ---------------------------------------------------------------- instructions

export function instruction(p: BookPage): string {
  switch (p.kind) {
    case "wykreslanka": {
      const dirs = new Set(p.words.map((w) => `${w.dr},${w.dc}`));
      const how = [...dirs].some((d) => d.includes("-")) ? "we wszystkich kierunkach, także wspak" : dirs.size > 2 ? "poziomo, pionowo i po skosie" : "poziomo i pionowo";
      return `Znajdź i skreśl ukryte słowa. Szukaj ${how}.`;
    }
    case "krzyzowka": return "Odgadnij hasła i wpisz je w kratki. Liczba w nawiasie to liczba liter.";
    case "labirynt": return "Znajdź drogę od startu do mety.";
    case "kropki": return `Połącz kropki po kolei od 1 do ${p.pts.length}, a potem pokoloruj obrazek.`;
    case "roznice": return `Znajdź ${p.changes.length} ${p.changes.length < 5 ? "różnice" : "różnic"} między obrazkami i zaznacz je kółkiem.`;
    case "sudoku": return `Wpisz cyfry od 1 do ${p.n}: każda tylko raz w wierszu, w kolumnie i w ramce.`;
    case "szyfr": return "Rozwiąż działania, zamień wyniki na litery z tabelki i odkryj hasło.";
    case "dzialania": return "Policz i wpisz brakujące liczby w okienka.";
    case "rozsypanka": return "Ułóż słowa z rozsypanych liter i wpisz je w kratki.";
    case "literki": return p.items.some((i) => i.choices.length) ? "Wpisz brakujące litery. Podpowiedź obok wyrazu." : "Wpisz brakujące litery.";
    case "szlaczki": return "Rysuj szlaczki po śladzie, a potem dokończ je sama lub sam do końca linii.";
    case "pisanie": return "Pisz po śladzie. Zaczynaj od zielonej kropki, potem pisz samodzielnie.";
  }
}

export const hasSolution = (p: BookPage) => p.kind !== "szlaczki" && p.kind !== "pisanie";

// ---------------------------------------------------------------- puzzles

function drawWordSearch(p: WordSearch, b: Box, F: Fonts, sol: boolean): Shape[] {
  const out: Shape[] = [];
  const n = p.size;
  const cols = 3;
  const listH = sol ? 0 : Math.ceil(p.words.length / cols) * 20 + 16;
  const cell = Math.min(b.w / n, (b.h - listH - 8) / n, 40);
  const gw = cell * n;
  const gx = b.x + (b.w - gw) / 2;
  const gy = b.y + 4;
  out.push(stroke(roundRect(gx - 5, gy - 5, gw + 10, gw + 10, 8), 1.4));
  if (sol) {
    for (const w of p.words) {
      const x1 = gx + (w.c + 0.5) * cell;
      const y1 = gy + (w.r + 0.5) * cell;
      const x2 = gx + (w.c + w.dc * (w.w.length - 1) + 0.5) * cell;
      const y2 = gy + (w.r + w.dr * (w.w.length - 1) + 0.5) * cell;
      out.push({ t: "path", d: poly([x1, y1, x2, y2]), stroke: "#ffd23f", w: cell * 0.72 });
    }
  }
  p.grid.forEach((row, r) => [...row].forEach((ch, c) => out.push(cellText(gx + (c + 0.5) * cell, gy + (r + 0.5) * cell, ch, cell * 0.56))));
  if (!sol) {
    const colW = b.w / cols;
    const size = 12;
    p.words.forEach((w, i) => {
      const x = b.x + (i % cols) * colW + 12;
      const y = gy + gw + 28 + Math.floor(i / cols) * 20;
      out.push(stroke(rect(x, y - 9, 9, 9), 0.9));
      out.push(text(x + 15, y, w.w, size, { bold: true }));
    });
  }
  return out;
}

function drawCrossword(p: Crossword, b: Box, F: Fonts, sol: boolean): Shape[] {
  const out: Shape[] = [];
  const colW = (b.w - 18) / 2;
  let cell = 0;
  let fs = 11;
  let columns: { head: string; lines: { s: string; indent: boolean }[] }[] = [];
  if (sol) cell = Math.min(b.w / p.w, b.h / p.h, 30);
  else {
    for (fs = 11; fs >= 7; fs--) {
      columns = [true, false].map((across) => ({
        head: across ? "POZIOMO" : "PIONOWO",
        lines: p.entries
          .filter((e) => e.across === across)
          .flatMap((e) => {
            const clue = e.clue || `Zaczyna się na literę ${e.w[0]}`;
            const lines = wrap(F, `${e.n}. ${clue} (${e.w.length})`, colW - 10, fs);
            return lines.map((s, i) => ({ s, indent: i > 0 }));
          }),
      }));
      const clueH = Math.max(...columns.map((c) => c.lines.length)) * fs * 1.35 + 22;
      cell = Math.min(30, b.w / p.w, (b.h - clueH - 14) / p.h);
      if (cell >= 15) break;
    }
  }
  const gw = cell * p.w;
  const gh = cell * p.h;
  const gx = b.x + (b.w - gw) / 2;
  const gy = b.y + 2;
  const filled = new Map<string, string>();
  const numbers = new Map<string, number>();
  for (const e of p.entries) {
    numbers.set(`${e.r},${e.c}`, e.n);
    for (let i = 0; i < e.w.length; i++) filled.set(`${e.r + (e.across ? 0 : i)},${e.c + (e.across ? i : 0)}`, e.w[i]);
  }
  for (const [k, ch] of filled) {
    const [r, c] = k.split(",").map(Number);
    const x = gx + c * cell;
    const y = gy + r * cell;
    out.push(stroke(rect(x, y, cell, cell), 1.1));
    const n = numbers.get(k);
    if (n) out.push(text(x + 1.8, y + cell * 0.3, String(n), Math.max(5.5, cell * 0.28)));
    if (sol) out.push(cellText(x + cell / 2, y + cell * 0.56, ch, cell * 0.5));
  }
  if (!sol) {
    let y0 = gy + gh + 26;
    columns.forEach((col, ci) => {
      const x = b.x + ci * (colW + 18);
      out.push(text(x, y0, col.head, fs + 1, { bold: true }));
      out.push(stroke(poly([x, y0 + 4, x + colW, y0 + 4]), 0.6, SOFT));
      col.lines.forEach((l, i) => out.push(text(x + (l.indent ? 12 : 0), y0 + 18 + i * fs * 1.35, l.s, fs)));
    });
    y0 += 0;
  }
  return out;
}

function drawMaze(p: Maze, b: Box, _F: Fonts, sol: boolean): Shape[] {
  const out: Shape[] = [];
  const cell = Math.min(b.w / p.cols, (b.h - 36) / p.rows);
  const W = cell * p.cols;
  const H = cell * p.rows;
  const gx = b.x + (b.w - W) / 2;
  const gy = b.y + 18 + (b.h - 36 - H) / 2;
  const w = [...p.cells].map(Number);
  if (sol) {
    const path = solveMaze(p);
    const pts = [gx - cell * 0.6, gy + cell / 2];
    for (const i of path) pts.push(gx + ((i % p.cols) + 0.5) * cell, gy + (Math.floor(i / p.cols) + 0.5) * cell);
    pts.push(gx + W + cell * 0.6, gy + H - cell / 2);
    out.push({ t: "path", d: poly(pts), stroke: ACCENT, w: Math.max(1.5, cell * 0.28) });
  }
  let d = `M${f(gx)} ${f(gy)}H${f(gx + W)}M${f(gx)} ${f(gy + cell)}V${f(gy + H)}`;
  for (let r = 0; r < p.rows; r++) {
    for (let c = 0; c < p.cols; c++) {
      const v = w[r * p.cols + c];
      const x = gx + c * cell;
      const y = gy + r * cell;
      const last = r === p.rows - 1 && c === p.cols - 1;
      if (v & 1 && !last) d += `M${f(x + cell)} ${f(y)}V${f(y + cell)}`;
      if (v & 2) d += `M${f(x)} ${f(y + cell)}H${f(x + cell)}`;
    }
  }
  out.push(stroke(d, Math.max(1.4, Math.min(3, cell * 0.09))));
  const fs = Math.min(13, Math.max(8, cell * 0.5));
  out.push(text(gx, gy - 6, "START ↓", fs, { bold: true, color: "#2ec4b6" }));
  out.push(text(gx + W, gy + H + fs + 4, "META", fs, { bold: true, anchor: "end", color: ACCENT }));
  out.push(fill(poly([gx - cell * 0.55, gy + cell * 0.3, gx - cell * 0.15, gy + cell * 0.5, gx - cell * 0.55, gy + cell * 0.7], true), "#2ec4b6"));
  return out;
}

function drawDots(p: Dots, b: Box, _F: Fonts, sol: boolean): Shape[] {
  const out: Shape[] = [];
  const S = Math.min(b.w, b.h);
  const pad = 26;
  const ox = b.x + (b.w - S) / 2 + pad;
  const oy = b.y + (b.h - S) / 2 + pad;
  const A = S - 2 * pad;
  const P = ([x, y]: [number, number]): [number, number] => [ox + x * A, oy + y * A];
  for (const e of p.extras) {
    if (e[0] === 0) out.push(stroke(circle(ox + e[1] * A, oy + e[2] * A, e[3] * A), 1.8));
    else out.push(stroke(poly(e.slice(1).map((v) => (v === undefined ? 0 : v)).map((v, i) => (i % 2 ? oy + v * A : ox + v * A))), 1.8));
  }
  const pts = p.pts.map(P);
  if (sol) {
    out.push(stroke(poly(pts.flat(), p.closed), 2.2));
    return out;
  }
  const cx = pts.reduce((s, q) => s + q[0], 0) / pts.length;
  const cy = pts.reduce((s, q) => s + q[1], 0) / pts.length;
  const fs = pts.length <= 12 ? 15 : pts.length <= 24 ? 12 : pts.length <= 40 ? 10 : 8.5;
  pts.forEach(([x, y], i) => {
    out.push(fill(circle(x, y, i === 0 ? 3.6 : 2.4)));
    let dx = x - cx;
    let dy = y - cy;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    out.push(text(x + dx * fs * 0.95, y + dy * fs * 0.95 + fs * 0.35, String(i + 1), fs, { anchor: "middle", bold: i === 0 }));
  });
  return out;
}

function drawDifferences(p: Differences, b: Box, _F: Fonts, sol: boolean): Shape[] {
  const out: Shape[] = [];
  const gap = 20;
  const ph = (b.h - gap) / 2;
  const pw = b.w;
  const changed = new Map(p.changes.map((c) => [c.i, c.detail]));
  [0, 1].forEach((panel) => {
    const y0 = b.y + panel * (ph + gap);
    out.push(stroke(roundRect(b.x, y0, pw, ph, 10), 1.6));
    p.items.forEach((it, i) => {
      const obj = DIFF_OBJECTS[it.type];
      if (!obj) return;
      let d = it.d;
      const ch = changed.get(i);
      if (panel === 1 && ch !== undefined) {
        if (ch < 0) return;
        d = d.map((v, k) => (k === ch ? 1 - v : v));
      }
      const x = b.x + it.x * pw;
      const y = y0 + it.y * ph;
      for (const path of obj.draw(x, y, it.s * pw, d)) out.push(stroke(path, 1.6));
    });
    if (sol && panel === 1) {
      for (const c of p.changes) {
        const it = p.items[c.i];
        out.push(stroke(circle(b.x + it.x * pw, y0 + it.y * ph, it.s * pw * 0.52), 2.4, ACCENT));
      }
    }
  });
  return out;
}

function drawSudoku(p: Sudoku, b: Box, _F: Fonts, sol: boolean): Shape[] {
  const out: Shape[] = [];
  const S = Math.min(b.w, b.h, p.n === 4 ? 300 : p.n === 6 ? 380 : 440);
  const cell = S / p.n;
  const gx = b.x + (b.w - S) / 2;
  const gy = b.y + (b.h - S) / 2;
  let thin = "";
  let thick = "";
  for (let i = 0; i <= p.n; i++) {
    const h = `M${f(gx)} ${f(gy + i * cell)}H${f(gx + S)}`;
    const v = `M${f(gx + i * cell)} ${f(gy)}V${f(gy + S)}`;
    if (i % p.br === 0) thick += h; else thin += h;
    if (i % p.bc === 0) thick += v; else thin += v;
  }
  out.push(stroke(thin, 0.8), stroke(thick, 2.4));
  for (let i = 0; i < p.n * p.n; i++) {
    const given = p.puzzle[i] !== "0";
    if (!given && !sol) continue;
    out.push(cellText(gx + ((i % p.n) + 0.5) * cell, gy + (Math.floor(i / p.n) + 0.5) * cell, p.solution[i], cell * 0.52, given, given ? INK : "#7c5cff"));
  }
  return out;
}

/** One exercise in a row: numbers as text, the blank as a box. Returns the width used. */
function exercise(e: Exercise, x: number, y: number, size: number, F: Fonts, sol: boolean, out: Shape[]): number {
  const tokens: (string | number)[] = [e.a, e.op, e.b, "=", e.res];
  const hidden = e.hide === 0 ? 4 : e.hide === 1 ? 0 : 2;
  let cx = x;
  tokens.forEach((tok, i) => {
    if (i === hidden) {
      const bw = size * 2.3;
      out.push(stroke(roundRect(cx, y - size * 1.05, bw, size * 1.45, 4), 1.1));
      if (sol) out.push(text(cx + bw / 2, y, String(tok), size, { anchor: "middle", bold: true, color: "#7c5cff" }));
      cx += bw + size * 0.45;
    } else {
      const s = String(tok);
      out.push(text(cx, y, s, size, { bold: typeof tok === "number" }));
      cx += F.measure(s, size, typeof tok === "number") + size * 0.45;
    }
  });
  return cx - x;
}

function drawCipher(p: Cipher, b: Box, F: Fonts, sol: boolean): Shape[] {
  const out: Shape[] = [];
  // Legend: numbers over letters.
  const lw = 34;
  const perRow = Math.max(1, Math.floor(b.w / lw));
  const legendRows = Math.ceil(p.legend.length / perRow);
  const lx0 = b.x + (b.w - Math.min(perRow, p.legend.length) * lw) / 2;
  p.legend.forEach((l, i) => {
    const x = lx0 + (i % perRow) * lw;
    const y = b.y + Math.floor(i / perRow) * 54;
    out.push(stroke(rect(x, y, lw, 22), 1), stroke(rect(x, y + 22, lw, 24), 1));
    out.push(text(x + lw / 2, y + 16, String(l.num), 12, { anchor: "middle" }));
    out.push(text(x + lw / 2, y + 40, l.letter, 16, { anchor: "middle", bold: true }));
  });
  // Exercises, two columns.
  const top = b.y + legendRows * 54 + 26;
  const answerH = 90;
  const rows = Math.ceil(p.items.length / 2);
  const size = Math.min(17, b.w / 2 / 11, Math.max(9, (b.h - (top - b.y) - answerH) / rows / 2.2));
  const rowH = Math.min(size * 2.6, (b.h - (top - b.y) - answerH) / rows);
  p.items.forEach((e, i) => {
    const col = i < rows ? 0 : 1;
    const x = b.x + col * (b.w / 2) + 6;
    const y = top + (i % rows) * rowH + size;
    out.push(text(x, y, `${i + 1})`, size * 0.8, { color: SOFT }));
    exercise(e, x + size * 2, y, size, F, sol, out);
  });
  // The secret word.
  const box = Math.min(38, (b.w - 70) / p.word.length - 4);
  const wy = b.y + b.h - 64;
  out.push(text(b.x, wy + box * 0.68, "Hasło:", 15, { bold: true }));
  [...p.word].forEach((ch, i) => {
    const x = b.x + 70 + i * (box + 4);
    out.push(stroke(roundRect(x, wy, box, box, 5), 1.4));
    out.push(text(x + box / 2, wy + box + 13, String(i + 1), 9, { anchor: "middle", color: SOFT }));
    if (sol) out.push(cellText(x + box / 2, wy + box / 2, ch, box * 0.55, true, "#7c5cff"));
  });
  return out;
}

function drawArithmetic(p: Arithmetic, b: Box, F: Fonts, sol: boolean): Shape[] {
  const out: Shape[] = [];
  const cols = 2;
  const rows = Math.ceil(p.items.length / cols);
  const rowH = Math.min(52, b.h / rows);
  const size = Math.min(20, rowH * 0.42, b.w / cols / 9);
  p.items.forEach((e, i) => {
    const x = b.x + Math.floor(i / rows) * (b.w / cols) + 10;
    const y = b.y + (i % rows) * rowH + rowH * 0.62;
    exercise(e, x, y, size, F, sol, out);
  });
  return out;
}

function drawScramble(p: Scramble, b: Box, F: Fonts, sol: boolean): Shape[] {
  const out: Shape[] = [];
  const rowH = Math.min(78, b.h / p.items.length);
  const maxLen = Math.max(...p.items.map((i) => i.w.length));
  const tile = Math.min(26, rowH * 0.36, (b.w * 0.6) / maxLen - 4);
  p.items.forEach((it, k) => {
    const y = b.y + k * rowH;
    out.push(text(b.x, y + tile * 0.75, `${k + 1}.`, 13, { bold: true }));
    const x0 = b.x + 26;
    [...it.s].forEach((ch, i) => {
      const x = x0 + i * (tile + 4);
      out.push(stroke(circle(x + tile / 2, y + tile / 2, tile / 2), 1, SOFT));
      out.push(cellText(x + tile / 2, y + tile / 2, ch, tile * 0.55));
    });
    if (it.clue) {
      const cx = x0 + it.s.length * (tile + 4) + 14;
      const lines = wrap(F, it.clue, b.x + b.w - cx, 10);
      lines.slice(0, 2).forEach((l, i) => out.push(text(cx, y + 11 + i * 12, l, 10, { color: "#6f6787" })));
    }
    [...it.w].forEach((ch, i) => {
      const x = x0 + i * (tile + 4);
      const yy = y + tile + 6;
      out.push(stroke(rect(x, yy, tile, tile), 1.1));
      if (sol) out.push(cellText(x + tile / 2, yy + tile / 2, ch, tile * 0.55, true, "#7c5cff"));
    });
  });
  return out;
}

function drawMissing(p: MissingLetters, b: Box, F: Fonts, sol: boolean): Shape[] {
  const out: Shape[] = [];
  const rowH = Math.min(56, b.h / p.items.length);
  const size = Math.min(24, rowH * 0.5);
  p.items.forEach((it, k) => {
    const y = b.y + k * rowH + rowH * 0.65;
    const word = it.w.toLocaleLowerCase("pl-PL");
    const before = word.slice(0, it.start);
    const gap = word.slice(it.start, it.start + it.len);
    const after = word.slice(it.start + it.len);
    let x = b.x + 30;
    out.push(text(b.x, y, `${k + 1}.`, 12, { color: SOFT }));
    out.push(text(x, y, before, size));
    x += F.measure(before, size) + 2;
    const bw = Math.max(size * 0.9, F.measure("m", size) * it.len * 1.05);
    out.push(stroke(rect(x, y - size * 0.95, bw, size * 1.3), 1.1));
    if (sol) out.push(text(x + bw / 2, y, gap, size, { anchor: "middle", bold: true, color: "#7c5cff" }));
    x += bw + 2;
    out.push(text(x, y, after, size));
    x += F.measure(after, size);
    if (it.choices.length) out.push(text(Math.max(x + 24, b.x + b.w * 0.6), y, it.choices.join(" czy "), size * 0.6, { color: "#6f6787" }));
  });
  return out;
}

function lines(out: Shape[], x0: number, x1: number, base: number, xh: number) {
  out.push({ t: "path", d: rect(x0, base - xh, x1 - x0, xh), fill: "#eef3fb" });
  out.push(stroke(`M${f(x0)} ${f(base - 2 * xh)}H${f(x1)}M${f(x0)} ${f(base + xh)}H${f(x1)}`, 0.6, LINE_LIGHT));
  out.push(stroke(`M${f(x0)} ${f(base - xh)}H${f(x1)}M${f(x0)} ${f(base)}H${f(x1)}`, 0.9, LINE_DARK));
}

const startDot = (out: Shape[], x: number, y: number, xh: number) => out.push(fill(circle(x, y, Math.max(1.8, xh * 0.13)), "#2ec4b6"));

function drawPatterns(p: Patterns, b: Box): Shape[] {
  const out: Shape[] = [];
  const xh = p.band;
  const rowH = xh * 3.9;
  const rows = Math.max(1, Math.floor(b.h / rowH));
  const x0 = b.x + 4;
  const x1 = b.x + b.w - 4;
  for (let i = 0; i < rows; i++) {
    const base = b.y + i * rowH + xh * 2.2;
    lines(out, b.x, b.x + b.w, base, xh);
    const id = p.rows[i % p.rows.length];
    const { model, trace } = patternRow(id, x0 + 6, x1, base, xh, id.includes("+") ? 2 : 2, x0 + (x1 - x0) * 0.62);
    out.push(stroke(trace, Math.max(1.1, xh * 0.09), "#8a8a8a", [3, 3]));
    out.push(stroke(model, Math.max(1.4, xh * 0.1)));
    const m = /M([\d.]+) ([\d.]+)/.exec(trace);
    if (m) startDot(out, Number(m[1]), Number(m[2]), xh);
  }
  return out;
}

function drawWriting(p: Writing, b: Box, F: Fonts): Shape[] {
  const out: Shape[] = [];
  const xh = p.band;
  const rowH = xh * 3.9;
  const rows = Math.max(1, Math.floor(b.h / rowH));
  const x1 = b.x + b.w - 4;
  for (let i = 0; i < rows; i++) {
    const base = b.y + i * rowH + xh * 2.2;
    lines(out, b.x, b.x + b.w, base, xh);
    const round = Math.floor(i / p.lines.length);
    const word = p.lines[i % p.lines.length];
    let x = b.x + 6;
    // First round: black model and a row of grey copies to trace.
    // Later rounds: one grey copy, the rest of the line is empty for own writing.
    if (round === 0) {
      const m = F.write(word, p.script, xh, x, base);
      out.push(fill(m.d));
      x += m.width + xh * 1.2;
    }
    const copies = round === 0 ? 99 : 1;
    for (let k = 0; k < copies; k++) {
      const probe = F.write(word, p.script, xh, x, base);
      if (x + probe.width > x1) break;
      out.push(fill(probe.d, "#bdbdbd"));
      if (probe.start) startDot(out, probe.start[0], probe.start[1], xh);
      x += probe.width + xh * 1.2;
    }
  }
  return out;
}

export function drawPuzzle(p: BookPage, b: Box, F: Fonts, sol = false): Shape[] {
  switch (p.kind) {
    case "wykreslanka": return drawWordSearch(p, b, F, sol);
    case "krzyzowka": return drawCrossword(p, b, F, sol);
    case "labirynt": return drawMaze(p, b, F, sol);
    case "kropki": return drawDots(p, b, F, sol);
    case "roznice": return drawDifferences(p, b, F, sol);
    case "sudoku": return drawSudoku(p, b, F, sol);
    case "szyfr": return drawCipher(p, b, F, sol);
    case "dzialania": return drawArithmetic(p, b, F, sol);
    case "rozsypanka": return drawScramble(p, b, F, sol);
    case "literki": return drawMissing(p, b, F, sol);
    case "szlaczki": return drawPatterns(p, b);
    case "pisanie": return drawWriting(p, b, F);
  }
}

// ---------------------------------------------------------------- whole book

export interface BookInput {
  title: string;
  subtitle: string;
  format: PageFormat;
  name: string;
  titlePage: boolean;
  answers: boolean;
  coverImage: string | null; // stored image path
  pages: BookPage[];
}

function header(out: Shape[], w: number, title: string, note: string, F: Fonts) {
  out.push(text(MARGIN, MARGIN + 20, title, 20, { bold: true }));
  let size = 11;
  while (size > 8 && F.measure(note, size) > w - 2 * MARGIN) size -= 0.5;
  if (note) out.push(text(MARGIN, MARGIN + 40, note, size, { color: "#4a4360" }));
}

function footer(out: Shape[], w: number, h: number, n: number) {
  out.push(text(w / 2, h - MARGIN + 14, String(n), 10, { anchor: "middle", color: SOFT }));
}

function titlePage(input: BookInput, F: Fonts): RenderedPage {
  const { w, h } = pageSize(input.format);
  const out: Shape[] = [];
  out.push(stroke(roundRect(MARGIN - 8, MARGIN - 8, w - 2 * MARGIN + 16, h - 2 * MARGIN + 16, 18), 2.2, INK, [7, 5]));
  const tLines = wrap(F, input.title, w - 2 * MARGIN - 30, 32, true);
  const tSize = tLines.length > 2 ? 26 : 32;
  const tl = wrap(F, input.title, w - 2 * MARGIN - 30, tSize, true);
  tl.forEach((l, i) => out.push(text(w / 2, MARGIN + 58 + i * tSize * 1.2, l, tSize, { bold: true, anchor: "middle" })));
  let y = MARGIN + 58 + tl.length * tSize * 1.2;
  out.push(text(w / 2, y + 4, input.subtitle, 14, { anchor: "middle", color: "#6f6787" }));
  y += 28;
  const bottom = h - MARGIN - 90;
  if (input.coverImage) {
    out.push({ t: "image", x: MARGIN + 10, y, w: w - 2 * MARGIN - 20, h: bottom - y, path: input.coverImage });
  } else {
    // Stars to colour in.
    const cx = w / 2;
    const cy = (y + bottom) / 2;
    const R = Math.min(w - 2 * MARGIN, bottom - y) * 0.32;
    const star = (x: number, yy: number, r: number) =>
      poly(Array.from({ length: 10 }, (_, i) => {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const rr = i % 2 ? r * 0.45 : r;
        return [x + rr * Math.cos(a), yy + rr * Math.sin(a)];
      }).flat(), true);
    out.push(stroke(star(cx, cy, R), 2.4));
    [[-1.25, -0.7, 0.3], [1.3, -0.5, 0.24], [-1.1, 0.85, 0.2], [1.15, 0.8, 0.28]].forEach(([dx, dy, s]) => out.push(stroke(star(cx + dx * R, cy + dy * R, R * s), 1.8)));
  }
  out.push(text(w / 2, h - MARGIN - 52, "Ta książeczka należy do:", 13, { anchor: "middle" }));
  if (input.name) {
    const xh = 11;
    const probe = F.write(input.name, "pisane", xh, 0, 0);
    const m = F.write(input.name, "pisane", xh, w / 2 - probe.width / 2, h - MARGIN - 18);
    out.push(fill(m.d));
  } else {
    out.push(stroke(`M${f(w / 2 - 120)} ${f(h - MARGIN - 18)}H${f(w / 2 + 120)}`, 1, SOFT));
  }
  return { w, h, shapes: out, label: "Strona tytułowa" };
}

export function renderBook(input: BookInput, F: Fonts): RenderedPage[] {
  const { w, h } = pageSize(input.format);
  const pages: RenderedPage[] = [];
  if (input.titlePage) pages.push(titlePage(input, F));
  const box = contentBox(input.format);
  input.pages.forEach((p, i) => {
    const out: Shape[] = [];
    header(out, w, p.title, instruction(p), F);
    out.push(...drawPuzzle(p, box, F));
    footer(out, w, h, i + 1);
    pages.push({ w, h, shapes: out, label: p.title });
  });
  if (input.answers) {
    const solvable = input.pages.filter(hasSolution);
    const per = 4;
    for (let k = 0; k < solvable.length; k += per) {
      const out: Shape[] = [];
      header(out, w, "Rozwiązania", "", F);
      const gap = 18;
      const cw = (box.w - gap) / 2;
      const chh = (box.h - gap) / 2;
      solvable.slice(k, k + per).forEach((p, j) => {
        const x = box.x + (j % 2) * (cw + gap);
        const y = box.y + Math.floor(j / 2) * (chh + gap) - 14;
        out.push(text(x, y + 10, p.title, 11, { bold: true }));
        out.push(...drawPuzzle(p, { x, y: y + 20, w: cw, h: chh - 10 }, F, true));
      });
      footer(out, w, h, input.pages.length + k / per + 1);
      pages.push({ w, h, shapes: out, label: "Rozwiązania" });
    }
  }
  return pages;
}
