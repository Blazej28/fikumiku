import "server-only";
import { promises as fs } from "fs";
import path from "path";
import sharp from "sharp";
import fontkit from "@pdf-lib/fontkit";
import type { PageFormat } from "../types";
import { DPI, printableArea } from "./process";
import { isLandscape } from "../formats";

// Baloo 2 ExtraBold (SIL OFL), split into two files: basic Latin and Polish letters.
type Font = ReturnType<typeof fontkit.create>;
let fonts: Promise<Font[]> | null = null;
function loadFonts() {
  return (fonts ??= Promise.all(
    ["Baloo2-ExtraBold-latin.woff", "Baloo2-ExtraBold-latin-ext.woff"].map(async (f) =>
      fontkit.create(await fs.readFile(path.join(process.cwd(), "assets/fonts", f))),
    ),
  ));
}

export const cleanName = (name: string) => name.replace(/\s+/g, " ").trim().slice(0, 24);

/** SVG paths of the text in font units, baseline at y = 0, plus the total width. */
async function textPaths(text: string) {
  const list = await loadFonts();
  let x = 0;
  const paths: string[] = [];
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    const font = list.find((f) => f.hasGlyphForCodePoint(cp)) ?? list[0];
    const scale = 1000 / font.unitsPerEm;
    const glyph = font.glyphForCodePoint(cp);
    if (ch.trim()) paths.push(`<path transform="translate(${x.toFixed(1)} 0) scale(${scale} ${-scale})" d="${glyph.path.toSVG()}"/>`);
    x += glyph.advanceWidth * scale + (ch.trim() ? 40 : 0); // a little air so every letter can be coloured on its own
  }
  return { paths, width: Math.max(1, x - 40) };
}

const star = (cx: number, cy: number, r: number) => {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 ? r * 0.48 : r;
    return `${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`;
  });
  return `<polygon points="${pts.join(" ")}"/>`;
};

/** The name in fat outline (bubble) letters with two stars, ready to colour. */
export async function nameBannerSvg(name: string, width: number, height: number): Promise<string> {
  const { paths, width: textW } = await textPaths(cleanName(name));
  // Glyph box in font units: Baloo sits roughly between -280 (descenders) and 900 (accents).
  const textH = 1180;
  const starR = height * 0.24;
  const room = width - 2 * (starR * 2.4);
  const s = Math.min((room * 0.95) / textW, (height * 0.86) / textH);
  const line = Math.max(6, Math.round(height * 0.035)); // black line thickness in px
  const puff = 34; // outer "bubble" outline around the letters, in font units
  const tx = (width - textW * s) / 2;
  const ty = height / 2 + (900 - textH / 2) * s;
  const g = paths.join("");
  const starsX = [tx - starR * 1.5, tx + textW * s + starR * 1.5];
  const stars = starsX.map((x, i) => star(x, height * (i ? 0.38 : 0.6), starR)).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="100%" height="100%" fill="#fff"/>
  <g transform="translate(${tx.toFixed(1)} ${ty.toFixed(1)}) scale(${s.toFixed(5)})" stroke-linejoin="round" stroke-linecap="round">
    <g fill="#000" stroke="#000" stroke-width="${(puff * 2 + (2 * line) / s).toFixed(1)}">${g}</g>
    <g fill="#fff" stroke="#fff" stroke-width="${puff * 2}">${g}</g>
    <g fill="#fff" stroke="#000" stroke-width="${((line * 0.75) / s).toFixed(1)}">${g}</g>
  </g>
  <g fill="#fff" stroke="#000" stroke-width="${line}" stroke-linejoin="round">${stars}</g>
</svg>`;
}

/**
 * Puts the child's name at the top of a print-ready page and shrinks the
 * drawing into the space below. Output stays black-and-white at 300 DPI.
 */
export async function addNameBanner(png: Buffer, name: string, format: PageFormat): Promise<Buffer> {
  if (!cleanName(name)) return png;
  const { width, height } = printableArea(format);
  const bandH = Math.round(height * (isLandscape(format) ? 0.2 : 0.15));
  const gap = Math.round(height * 0.015);
  const banner = Buffer.from(await nameBannerSvg(name, width, bandH));
  const drawing = await sharp(png)
    .flatten({ background: "#ffffff" })
    .trim({ background: "#ffffff", threshold: 10 })
    .toBuffer()
    .catch(() => png);
  const fitted = await sharp(drawing)
    .resize(width, height - bandH - gap, { fit: "contain", background: "#ffffff" })
    .toBuffer();
  const composed = await sharp({ create: { width, height, channels: 3, background: "#ffffff" } })
    .composite([
      { input: await sharp(banner).png().toBuffer(), top: 0, left: 0 },
      { input: fitted, top: bandH + gap, left: 0 },
    ])
    .png()
    .toBuffer();
  return sharp(composed)
    .grayscale()
    .threshold(170)
    .png({ compressionLevel: 9, palette: true, colours: 2 })
    .withMetadata({ density: DPI })
    .toBuffer();
}
