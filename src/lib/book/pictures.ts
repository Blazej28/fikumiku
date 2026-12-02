// Simple line-art pictures drawn from code: dot-to-dot shapes and the objects
// used in "spot the difference". Everything is outlines, so kids can colour it.
import { pick, randInt, shuffle, type Rng } from "./rng";
import type { DiffItem, Differences, Difficulty, Dots } from "./types";

type Pt = [number, number];

// ---------------------------------------------------------------- dot to dot

const star = (n: number, r1: number, r2: number): Pt[] =>
  Array.from({ length: n * 2 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / n;
    const r = i % 2 ? r2 : r1;
    return [0.5 + r * Math.cos(a), 0.52 + r * Math.sin(a)];
  });

const heart = (n: number): Pt[] =>
  Array.from({ length: n }, (_, i) => {
    const t = Math.PI + (i / n) * 2 * Math.PI;
    const x = 16 * Math.sin(t) ** 3;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    return [0.5 + x / 36, 0.45 - y / 36];
  });

const balloon = (n: number): Pt[] => {
  const arc: Pt[] = Array.from({ length: n }, (_, i) => {
    const a = (4 * Math.PI) / 3 - (i / (n - 1)) * ((5 * Math.PI) / 3);
    return [0.5 + 0.32 * Math.cos(a), 0.38 - 0.32 * Math.sin(a)];
  });
  return [...arc, [0.58, 0.8], [0.58, 0.92], [0.42, 0.92], [0.42, 0.8]];
};

interface DotShape {
  name: string;
  pts: (d: Difficulty) => Pt[];
  closed: boolean;
  extras: number[][];
  subdivide: boolean;
}

const fixed = (pts: Pt[]) => () => pts;

export const DOT_SHAPES: DotShape[] = [
  { name: "gwiazda", pts: () => star(5, 0.45, 0.19), closed: true, extras: [], subdivide: true },
  { name: "serce", pts: (d) => heart(d === "latwy" ? 10 : d === "sredni" ? 18 : 28), closed: true, extras: [], subdivide: false },
  {
    name: "domek",
    pts: fixed([[0.15, 0.95], [0.15, 0.48], [0.05, 0.48], [0.5, 0.08], [0.68, 0.24], [0.68, 0.12], [0.78, 0.12], [0.78, 0.33], [0.95, 0.48], [0.85, 0.48], [0.85, 0.95]]),
    closed: true,
    extras: [[1, 0.42, 0.95, 0.42, 0.72, 0.58, 0.72, 0.58, 0.95], [1, 0.22, 0.56, 0.34, 0.56, 0.34, 0.66, 0.22, 0.66, 0.22, 0.56], [1, 0.66, 0.56, 0.78, 0.56, 0.78, 0.66, 0.66, 0.66, 0.66, 0.56]],
    subdivide: true,
  },
  {
    name: "ryba",
    pts: fixed([[0.05, 0.5], [0.2, 0.3], [0.4, 0.22], [0.6, 0.28], [0.75, 0.42], [0.95, 0.22], [0.88, 0.5], [0.95, 0.78], [0.75, 0.58], [0.6, 0.72], [0.4, 0.78], [0.2, 0.7]]),
    closed: true,
    extras: [[0, 0.22, 0.45, 0.03], [1, 0.34, 0.3, 0.38, 0.5, 0.34, 0.7]],
    subdivide: true,
  },
  {
    name: "choinka",
    pts: fixed([[0.5, 0.05], [0.66, 0.25], [0.58, 0.25], [0.76, 0.46], [0.66, 0.46], [0.86, 0.72], [0.56, 0.72], [0.56, 0.92], [0.44, 0.92], [0.44, 0.72], [0.14, 0.72], [0.34, 0.46], [0.24, 0.46], [0.42, 0.25], [0.34, 0.25]]),
    closed: true,
    extras: [[0, 0.5, 0.36, 0.025], [0, 0.4, 0.58, 0.025], [0, 0.62, 0.6, 0.025]],
    subdivide: true,
  },
  {
    name: "rakieta",
    pts: fixed([[0.5, 0.03], [0.62, 0.15], [0.66, 0.3], [0.66, 0.6], [0.8, 0.75], [0.8, 0.88], [0.64, 0.8], [0.6, 0.88], [0.4, 0.88], [0.36, 0.8], [0.2, 0.88], [0.2, 0.75], [0.34, 0.6], [0.34, 0.3], [0.38, 0.15]]),
    closed: true,
    extras: [[0, 0.5, 0.38, 0.07], [1, 0.44, 0.92, 0.47, 0.98], [1, 0.56, 0.92, 0.53, 0.98]],
    subdivide: true,
  },
  {
    name: "motyl",
    pts: fixed([[0.5, 0.3], [0.62, 0.12], [0.82, 0.08], [0.92, 0.2], [0.85, 0.42], [0.68, 0.5], [0.85, 0.6], [0.88, 0.8], [0.72, 0.9], [0.56, 0.75], [0.5, 0.85], [0.44, 0.75], [0.28, 0.9], [0.12, 0.8], [0.15, 0.6], [0.32, 0.5], [0.15, 0.42], [0.08, 0.2], [0.18, 0.08], [0.38, 0.12]]),
    closed: true,
    extras: [[1, 0.48, 0.3, 0.42, 0.12], [1, 0.52, 0.3, 0.58, 0.12], [0, 0.72, 0.28, 0.05], [0, 0.28, 0.28, 0.05]],
    subdivide: false,
  },
  {
    name: "grzyb",
    pts: fixed([[0.1, 0.52], [0.15, 0.32], [0.3, 0.15], [0.5, 0.09], [0.7, 0.15], [0.85, 0.32], [0.9, 0.52], [0.62, 0.52], [0.64, 0.92], [0.36, 0.92], [0.38, 0.52]]),
    closed: true,
    extras: [[0, 0.32, 0.32, 0.05], [0, 0.55, 0.22, 0.04], [0, 0.7, 0.38, 0.05]],
    subdivide: true,
  },
  {
    name: "żaglówka",
    pts: fixed([[0.08, 0.7], [0.47, 0.7], [0.47, 0.08], [0.86, 0.62], [0.53, 0.62], [0.53, 0.7], [0.92, 0.7], [0.78, 0.9], [0.22, 0.9]]),
    closed: true,
    extras: [[1, 0.05, 0.96, 0.2, 0.93, 0.35, 0.96, 0.5, 0.93, 0.65, 0.96, 0.8, 0.93, 0.95, 0.96]],
    subdivide: true,
  },
  {
    name: "kotek",
    pts: fixed([[0.2, 0.1], [0.38, 0.3], [0.62, 0.3], [0.8, 0.1], [0.82, 0.45], [0.75, 0.7], [0.5, 0.85], [0.25, 0.7], [0.18, 0.45]]),
    closed: true,
    extras: [[0, 0.38, 0.47, 0.04], [0, 0.62, 0.47, 0.04], [1, 0.47, 0.58, 0.53, 0.58, 0.5, 0.62, 0.47, 0.58], [1, 0.4, 0.62, 0.1, 0.58], [1, 0.4, 0.66, 0.12, 0.7], [1, 0.6, 0.62, 0.9, 0.58], [1, 0.6, 0.66, 0.88, 0.7]],
    subdivide: true,
  },
  { name: "balon", pts: (d) => balloon(d === "latwy" ? 9 : d === "sredni" ? 15 : 24), closed: true, extras: [[1, 0.42, 0.8, 0.3, 0.65], [1, 0.58, 0.8, 0.7, 0.65]], subdivide: false },
  {
    name: "jabłko",
    pts: fixed([[0.5, 0.26], [0.65, 0.18], [0.82, 0.25], [0.9, 0.45], [0.85, 0.7], [0.7, 0.9], [0.5, 0.85], [0.3, 0.9], [0.15, 0.7], [0.1, 0.45], [0.18, 0.25], [0.35, 0.18]]),
    closed: true,
    extras: [[1, 0.5, 0.26, 0.52, 0.08], [1, 0.52, 0.14, 0.62, 0.06, 0.72, 0.1, 0.62, 0.16, 0.52, 0.14]],
    subdivide: true,
  },
];

export function dots(d: Difficulty, r: Rng, avoid: string[] = []): Dots {
  const choices = DOT_SHAPES.filter((s) => !avoid.includes(s.name));
  const shape = pick(r, choices.length ? choices : DOT_SHAPES);
  let pts = shape.pts(d);
  if (shape.subdivide && d !== "latwy") {
    const parts = d === "sredni" ? 2 : 3;
    const out: Pt[] = [];
    const n = pts.length;
    for (let i = 0; i < (shape.closed ? n : n - 1); i++) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[(i + 1) % n];
      out.push(pts[i]);
      const len = Math.hypot(x2 - x1, y2 - y1);
      const k = len > 0.12 ? parts : len > 0.06 ? 2 : 1;
      for (let j = 1; j < k; j++) out.push([x1 + ((x2 - x1) * j) / k, y1 + ((y2 - y1) * j) / k]);
    }
    if (!shape.closed) out.push(pts[n - 1]);
    pts = out;
  }
  // Start at a random point so the same shape doesn't always start in one place.
  const start = randInt(r, 0, pts.length - 1);
  pts = [...pts.slice(start), ...pts.slice(0, start)];
  return { kind: "kropki", shape: shape.name, pts: pts.map(([x, y]) => [round(x), round(y)]), closed: shape.closed, extras: shape.extras };
}

const round = (v: number) => Math.round(v * 1000) / 1000;

// ---------------------------------------------------------------- spot the difference

// Path helpers (absolute coordinates, y down).
export const circle = (cx: number, cy: number, r: number) =>
  `M${f(cx - r)} ${f(cy)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z`;
export const poly = (pts: number[], close = false) =>
  pts.reduce((s, v, i) => s + (i % 2 === 0 ? (i === 0 ? "M" : "L") + f(v) : " " + f(v)), "") + (close ? "Z" : "");
export const rect = (x: number, y: number, w: number, h: number) => poly([x, y, x + w, y, x + w, y + h, x, y + h], true);
export const f = (v: number) => (Math.round(v * 100) / 100).toString();

interface DiffObject {
  details: number;
  sky: boolean;
  draw: (x: number, y: number, s: number, d: number[]) => string[];
}

export const DIFF_OBJECTS: Record<string, DiffObject> = {
  dom: {
    details: 3,
    sky: false,
    draw: (x, y, s, d) => [
      rect(x - 0.3 * s, y - 0.05 * s, 0.6 * s, 0.45 * s),
      poly([x - 0.38 * s, y - 0.05 * s, x, y - 0.4 * s, x + 0.38 * s, y - 0.05 * s], true),
      ...(d[0] ? [rect(x - 0.22 * s, y + 0.03 * s, 0.14 * s, 0.14 * s), poly([x - 0.15 * s, y + 0.03 * s, x - 0.15 * s, y + 0.17 * s]), poly([x - 0.22 * s, y + 0.1 * s, x - 0.08 * s, y + 0.1 * s])] : []),
      ...(d[1] ? [rect(x + 0.05 * s, y + 0.15 * s, 0.14 * s, 0.25 * s), circle(x + 0.16 * s, y + 0.28 * s, 0.012 * s)] : []),
      ...(d[2] ? [poly([x + 0.16 * s, y - 0.25 * s, x + 0.16 * s, y - 0.4 * s, x + 0.25 * s, y - 0.4 * s, x + 0.25 * s, y - 0.17 * s])] : []),
    ],
  },
  drzewo: {
    details: 3,
    sky: false,
    draw: (x, y, s, d) => [
      rect(x - 0.07 * s, y + 0.12 * s, 0.14 * s, 0.33 * s),
      circle(x, y - 0.1 * s, 0.28 * s),
      ...(d[0] ? [circle(x - 0.12 * s, y - 0.15 * s, 0.04 * s), circle(x + 0.1 * s, y - 0.2 * s, 0.04 * s), circle(x + 0.05 * s, y, 0.04 * s)] : []),
      ...(d[1] ? [circle(x, y + 0.26 * s, 0.03 * s)] : []),
      ...(d[2] ? [poly([x - 0.3 * s, y + 0.45 * s, x - 0.27 * s, y + 0.37 * s, x - 0.24 * s, y + 0.45 * s, x - 0.21 * s, y + 0.38 * s, x - 0.18 * s, y + 0.45 * s])] : []),
    ],
  },
  słońce: {
    details: 2,
    sky: true,
    draw: (x, y, s, d) => [
      circle(x, y, 0.18 * s),
      ...(d[0] ? Array.from({ length: 8 }, (_, i) => {
        const a = (i * Math.PI) / 4;
        return poly([x + Math.cos(a) * 0.24 * s, y + Math.sin(a) * 0.24 * s, x + Math.cos(a) * 0.34 * s, y + Math.sin(a) * 0.34 * s]);
      }) : []),
      ...(d[1] ? [circle(x - 0.06 * s, y - 0.04 * s, 0.018 * s), circle(x + 0.06 * s, y - 0.04 * s, 0.018 * s), `M${f(x - 0.08 * s)} ${f(y + 0.05 * s)}Q${f(x)} ${f(y + 0.13 * s)} ${f(x + 0.08 * s)} ${f(y + 0.05 * s)}`] : []),
    ],
  },
  chmurka: {
    details: 2,
    sky: true,
    draw: (x, y, s, d) => [
      `M${f(x - 0.32 * s)} ${f(y + 0.08 * s)}a${f(0.1 * s)} ${f(0.1 * s)} 0 0 1 ${f(0.06 * s)} ${f(-0.19 * s)}a${f(0.16 * s)} ${f(0.16 * s)} 0 0 1 ${f(0.3 * s)} ${f(-0.06 * s)}a${f(0.13 * s)} ${f(0.13 * s)} 0 0 1 ${f(0.24 * s)} ${f(0.1 * s)}a${f(0.08 * s)} ${f(0.08 * s)} 0 0 1 ${f(0.02 * s)} ${f(0.15 * s)}Z`,
      ...(d[0] ? [-0.15, 0, 0.15].map((dx) => poly([x + dx * s, y + 0.15 * s, x + (dx - 0.03) * s, y + 0.25 * s])) : []),
      ...(d[1] ? [`M${f(x + 0.22 * s)} ${f(y - 0.25 * s)}q${f(0.04 * s)} ${f(-0.04 * s)} ${f(0.07 * s)} 0q${f(0.03 * s)} ${f(-0.04 * s)} ${f(0.07 * s)} 0`] : []),
    ],
  },
  kwiatek: {
    details: 2,
    sky: false,
    draw: (x, y, s, d) => {
      const petals = d[1] ? 8 : 5;
      return [
        poly([x, y + 0.02 * s, x, y + 0.45 * s]),
        circle(x, y - 0.15 * s, 0.07 * s),
        ...Array.from({ length: petals }, (_, i) => {
          const a = (i * 2 * Math.PI) / petals;
          return circle(x + Math.cos(a) * 0.15 * s, y - 0.15 * s + Math.sin(a) * 0.15 * s, 0.075 * s);
        }),
        ...(d[0] ? [`M${f(x)} ${f(y + 0.3 * s)}q${f(0.12 * s)} ${f(-0.12 * s)} ${f(0.2 * s)} ${f(-0.08 * s)}q${f(-0.06 * s)} ${f(0.12 * s)} ${f(-0.2 * s)} ${f(0.08 * s)}Z`] : []),
      ];
    },
  },
  grzybek: {
    details: 2,
    sky: false,
    draw: (x, y, s, d) => [
      `M${f(x - 0.3 * s)} ${f(y + 0.05 * s)}a${f(0.3 * s)} ${f(0.28 * s)} 0 0 1 ${f(0.6 * s)} 0Z`,
      rect(x - 0.08 * s, y + 0.05 * s, 0.16 * s, 0.38 * s),
      ...(d[0] ? [circle(x - 0.13 * s, y - 0.08 * s, 0.04 * s), circle(x + 0.05 * s, y - 0.15 * s, 0.035 * s), circle(x + 0.17 * s, y - 0.04 * s, 0.035 * s)] : []),
      ...(d[1] ? [poly([x + 0.12 * s, y + 0.43 * s, x + 0.15 * s, y + 0.33 * s, x + 0.18 * s, y + 0.43 * s, x + 0.22 * s, y + 0.35 * s, x + 0.24 * s, y + 0.43 * s])] : []),
    ],
  },
  balonik: {
    details: 2,
    sky: true,
    draw: (x, y, s, d) => [
      `M${f(x)} ${f(y + 0.12 * s)}a${f(0.17 * s)} ${f(0.22 * s)} 0 1 1 0.01 0Z`,
      poly([x - 0.03 * s, y + 0.16 * s, x, y + 0.11 * s, x + 0.03 * s, y + 0.16 * s], true),
      ...(d[0] ? [`M${f(x)} ${f(y + 0.16 * s)}q${f(-0.08 * s)} ${f(0.1 * s)} 0 ${f(0.2 * s)}`] : []),
      ...(d[1] ? [`M${f(x - 0.16 * s)} ${f(y - 0.12 * s)}q${f(0.16 * s)} ${f(0.08 * s)} ${f(0.32 * s)} 0`] : []),
    ],
  },
  gwiazdka: {
    details: 2,
    sky: true,
    draw: (x, y, s, d) => [
      poly(star(5, 0.28, 0.12).flatMap(([px, py]) => [x + (px - 0.5) * s, y + (py - 0.52) * s]), true),
      ...(d[0] ? [circle(x - 0.05 * s, y - 0.01 * s, 0.015 * s), circle(x + 0.05 * s, y - 0.01 * s, 0.015 * s)] : []),
      ...(d[1] ? [poly([x + 0.3 * s, y - 0.3 * s, x + 0.3 * s, y - 0.18 * s]), poly([x + 0.24 * s, y - 0.24 * s, x + 0.36 * s, y - 0.24 * s])] : []),
    ],
  },
  piłka: {
    details: 2,
    sky: false,
    draw: (x, y, s, d) => [
      circle(x, y + 0.2 * s, 0.22 * s),
      ...(d[0] ? [`M${f(x - 0.22 * s)} ${f(y + 0.2 * s)}q${f(0.22 * s)} ${f(0.12 * s)} ${f(0.44 * s)} 0`] : []),
      ...(d[1] ? [`M${f(x)} ${f(y - 0.02 * s)}q${f(-0.12 * s)} ${f(0.22 * s)} 0 ${f(0.44 * s)}`] : []),
    ],
  },
};

export function differences(d: Difficulty, aspect: number, r: Rng): Differences {
  const [cols, rows] = d === "latwy" ? [3, 2] : d === "sredni" ? [4, 3] : [5, 3];
  const changesCount = d === "latwy" ? 3 : d === "sredni" ? 5 : 7;
  const sky = Object.keys(DIFF_OBJECTS).filter((k) => DIFF_OBJECTS[k].sky);
  const ground = Object.keys(DIFF_OBJECTS).filter((k) => !DIFF_OBJECTS[k].sky);
  const cw = 1 / cols;
  const ch = aspect / rows; // in panel-width units
  const s = Math.min(cw, ch) * 0.82;
  const items: DiffItem[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const type = pick(r, row === 0 ? sky : ground);
      const jx = (r() - 0.5) * 0.18 * cw;
      const jy = (r() - 0.5) * 0.12 * ch;
      items.push({
        type,
        x: round((col + 0.5) * cw + jx),
        y: round(((row + 0.5) * ch + jy) / aspect),
        s: round(s * (0.85 + r() * 0.15)),
        d: Array.from({ length: DIFF_OBJECTS[type].details }, () => (r() < 0.6 ? 1 : 0)),
      });
    }
  }
  const changes = shuffle(r, items.map((_, i) => i))
    .slice(0, changesCount)
    .map((i) => ({ i, detail: r() < 0.2 ? -1 : randInt(r, 0, items[i].d.length - 1) }));
  return { kind: "roznice", items, changes };
}
