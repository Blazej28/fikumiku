// Flood fill for on-screen colouring. Runs in the browser on raw pixel arrays.

/** Marks the line art's dark pixels as walls and thickens them by 1 px so tiny gaps in the drawing don't leak. */
export function buildWalls(line: Uint8ClampedArray, w: number, h: number, threshold = 185): Uint8Array {
  const raw = new Uint8Array(w * h);
  for (let i = 0, p = 0; i < raw.length; i++, p += 4) {
    const a = line[p + 3] / 255;
    const lum = (0.299 * line[p] + 0.587 * line[p + 1] + 0.114 * line[p + 2]) * a + 255 * (1 - a);
    if (lum < threshold) raw[i] = 1;
  }
  const walls = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (raw[i] || (x > 0 && raw[i - 1]) || (x < w - 1 && raw[i + 1]) || (y > 0 && raw[i - w]) || (y < h - 1 && raw[i + w])) walls[i] = 1;
    }
  }
  return walls;
}

/** Finds the closest pixel that is not a wall (the child tapped right on a line). */
function nearestOpen(walls: Uint8Array, w: number, h: number, x: number, y: number, radius = 10): number {
  for (let r = 0; r <= radius; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        if (!walls[yy * w + xx]) return yy * w + xx;
      }
    }
  }
  return -1;
}

/**
 * Paints the area enclosed by the line art around (x, y) with `rgb`, then
 * bleeds a few pixels under the lines so no white seams are left.
 * Returns false when there is nothing to fill.
 */
export function floodFill(
  paint: Uint8ClampedArray,
  walls: Uint8Array,
  w: number,
  h: number,
  x: number,
  y: number,
  rgb: [number, number, number],
  bleed = 3,
): boolean {
  const start = nearestOpen(walls, w, h, Math.round(x), Math.round(y));
  if (start < 0) return false;
  const filled = new Uint8Array(w * h);
  const stack = [start];
  const set = (i: number) => {
    const p = i * 4;
    paint[p] = rgb[0];
    paint[p + 1] = rgb[1];
    paint[p + 2] = rgb[2];
    paint[p + 3] = 255;
  };
  while (stack.length) {
    const i = stack.pop()!;
    if (filled[i] || walls[i]) continue;
    const yy = (i / w) | 0;
    const row = yy * w;
    let l = i - row;
    let r = l;
    while (l > 0 && !walls[row + l - 1] && !filled[row + l - 1]) l--;
    while (r < w - 1 && !walls[row + r + 1] && !filled[row + r + 1]) r++;
    let upOpen = false;
    let downOpen = false;
    for (let xx = l; xx <= r; xx++) {
      const j = row + xx;
      filled[j] = 1;
      set(j);
      if (yy > 0) {
        const u = j - w;
        const open = !walls[u] && !filled[u];
        if (open && !upOpen) stack.push(u);
        upOpen = open;
      }
      if (yy < h - 1) {
        const d = j + w;
        const open = !walls[d] && !filled[d];
        if (open && !downOpen) stack.push(d);
        downOpen = open;
      }
    }
  }
  // Bleed under the lines (they are drawn on top, so this is invisible but removes seams).
  let edge: number[] = [];
  for (let i = 0; i < filled.length; i++) if (filled[i]) edge.push(i);
  for (let step = 0; step < bleed && edge.length; step++) {
    const next: number[] = [];
    for (const i of edge) {
      const x0 = i % w;
      const around = [x0 > 0 ? i - 1 : -1, x0 < w - 1 ? i + 1 : -1, i - w, i + w];
      for (const n of around) {
        if (n < 0 || n >= filled.length || filled[n] || !walls[n]) continue;
        filled[n] = 1;
        set(n);
        next.push(n);
      }
    }
    edge = next;
  }
  return true;
}

export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
