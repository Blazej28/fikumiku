import sharp from "sharp";

// Placeholder drawings used when no image model is configured. They are real,
// printable coloring pages (simple scenes) so the whole flow can be tested for free.

function rng(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

export async function demoDrawing(seed: string, portrait: boolean, landscape = false): Promise<Buffer> {
  const r = rng(seed);
  const W = landscape ? 1536 : 1024;
  const H = portrait && !landscape ? 1536 : 1024;
  const line = 'stroke="black" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"';
  const s = `fill="white" ${line}`;
  const parts: string[] = [];

  // hills
  const g = H * 0.72;
  parts.push(`<path ${s} d="M -20 ${g} Q ${W * 0.25} ${g - 120} ${W * 0.5} ${g} T ${W + 20} ${g - 40} L ${W + 20} ${H + 20} L -20 ${H + 20} Z"/>`);
  // sun
  const sx = 140 + r() * 120, sy = 150 + r() * 60;
  parts.push(`<circle ${s} cx="${sx}" cy="${sy}" r="70"/>`);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    parts.push(`<line ${s} x1="${sx + Math.cos(a) * 95}" y1="${sy + Math.sin(a) * 95}" x2="${sx + Math.cos(a) * 135}" y2="${sy + Math.sin(a) * 135}"/>`);
  }
  // clouds
  for (let i = 0; i < 2; i++) {
    const cx = 480 + i * 280 + r() * 60, cy = 160 + r() * 120;
    parts.push(`<path ${s} d="M ${cx - 90} ${cy + 30} a 45 45 0 0 1 30 -75 a 60 60 0 0 1 110 -10 a 45 45 0 0 1 45 85 Z"/>`);
  }
  // flowers
  const n = 3 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const fx = 80 + (i + 0.5) * ((W - 160) / n), fy = g + 140 + r() * (H - g - 260);
    parts.push(`<line ${s} x1="${fx}" y1="${fy}" x2="${fx}" y2="${fy + 120}"/>`);
    parts.push(`<path ${s} d="M ${fx} ${fy + 80} q 40 -30 60 0 q -30 30 -60 0"/>`);
    for (let p = 0; p < 6; p++) {
      const a = (p / 6) * Math.PI * 2;
      parts.push(`<ellipse ${s} cx="${fx + Math.cos(a) * 34}" cy="${fy + Math.sin(a) * 34}" rx="24" ry="24"/>`);
    }
    parts.push(`<circle ${s} cx="${fx}" cy="${fy}" r="22"/>`);
  }
  // friendly creature in the middle
  const bx = W / 2 + (r() - 0.5) * 120, by = g - 60;
  parts.push(`<ellipse ${s} cx="${bx}" cy="${by}" rx="170" ry="190"/>`);
  parts.push(`<ellipse ${s} cx="${bx - 110}" cy="${by + 170}" rx="60" ry="35"/>`);
  parts.push(`<ellipse ${s} cx="${bx + 110}" cy="${by + 170}" rx="60" ry="35"/>`);
  parts.push(`<path ${s} d="M ${bx - 120} ${by - 150} L ${bx - 150} ${by - 260} L ${bx - 50} ${by - 180}"/>`);
  parts.push(`<path ${s} d="M ${bx + 120} ${by - 150} L ${bx + 150} ${by - 260} L ${bx + 50} ${by - 180}"/>`);
  parts.push(`<ellipse ${s} cx="${bx}" cy="${by + 50}" rx="95" ry="90"/>`);
  parts.push(`<circle ${s} cx="${bx - 60}" cy="${by - 60}" r="34"/><circle cx="${bx - 52}" cy="${by - 64}" r="12" fill="black"/>`);
  parts.push(`<circle ${s} cx="${bx + 60}" cy="${by - 60}" r="34"/><circle cx="${bx + 68}" cy="${by - 64}" r="12" fill="black"/>`);
  parts.push(`<path ${line} fill="none" d="M ${bx - 45} ${by} Q ${bx} ${by + 45} ${bx + 45} ${by}"/>`);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="100%" height="100%" fill="white"/>${parts.join("")}</svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}
