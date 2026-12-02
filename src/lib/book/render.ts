import "server-only";
import { promises as fs } from "fs";
import path from "path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { Fonts, RenderedPage, Shape } from "./layout";
import { f } from "./pictures";

// fontkit's font object (the subset of it we use).
interface FkGlyph { path: { scale(x: number, y?: number): FkPath; commands: { command: string; args: number[] }[] } }
interface FkPath { translate(x: number, y: number): FkPath; toSVG(): string; commands: { command: string; args: number[] }[] }
interface FkFont {
  unitsPerEm: number;
  xHeight: number;
  glyphForCodePoint(cp: number): { bbox: { maxY: number } };
  layout(text: string): { glyphs: FkGlyph[]; positions: { xAdvance: number; xOffset: number; yOffset: number }[]; advanceWidth: number };
}

const FONT_DIR = path.join(process.cwd(), "assets/fonts");
const FILES = { regular: "DejaVuSans.ttf", bold: "DejaVuSans-Bold.ttf", script: "PlaywritePL-Regular.ttf" } as const;
type FontName = keyof typeof FILES;

let cache: Promise<{ bytes: Record<FontName, Buffer>; fk: Record<FontName, FkFont> }> | null = null;

function loadFonts() {
  cache ??= (async () => {
    const bytes = {} as Record<FontName, Buffer>;
    const fk = {} as Record<FontName, FkFont>;
    for (const name of Object.keys(FILES) as FontName[]) {
      bytes[name] = await fs.readFile(path.join(FONT_DIR, FILES[name]));
      fk[name] = (fontkit as unknown as { create(b: Buffer): FkFont }).create(bytes[name]);
    }
    return { bytes, fk };
  })();
  return cache;
}

export async function bookFonts(): Promise<Fonts> {
  const { fk } = await loadFonts();
  return {
    measure(text, size, bold) {
      const font = bold ? fk.bold : fk.regular;
      return (font.layout(text).advanceWidth / font.unitsPerEm) * size;
    },
    write(text, script, xh, x, base) {
      const font = script === "pisane" ? fk.script : fk.regular;
      // Some fonts (DejaVu) don't state their x-height: measure the letter x instead.
      const xHeight = font.xHeight || font.glyphForCodePoint(0x78).bbox.maxY;
      const size = (xh * font.unitsPerEm) / xHeight;
      const s = size / font.unitsPerEm;
      const run = font.layout(text);
      let d = "";
      let cx = x;
      let start: [number, number] | null = null;
      run.glyphs.forEach((g, i) => {
        const pos = run.positions[i];
        const p = g.path.scale(s, -s).translate(cx + pos.xOffset * s, base - pos.yOffset * s);
        if (!start && p.commands.length) {
          const a = p.commands[0].args;
          start = [a[0], a[1]];
        }
        // Round numbers (fontkit can print tiny values like 1e-14, which the PDF path parser rejects).
        d += p.toSVG().replace(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi, (n) => f(Number(n)));
        cx += pos.xAdvance * s;
      });
      return { d, width: cx - x, start };
    },
  };
}

// ---------------------------------------------------------------- SVG (preview)

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function toSvg(page: RenderedPage, imageUrl: (path: string) => string): string {
  const body = page.shapes
    .map((s) => {
      if (s.t === "path") {
        if (!s.d) return "";
        const st = s.stroke ? ` stroke="${s.stroke}" stroke-width="${f(s.w ?? 1)}" stroke-linecap="round" stroke-linejoin="round"` : "";
        const dash = s.dash ? ` stroke-dasharray="${s.dash.join(" ")}"` : "";
        return `<path d="${s.d}" fill="${s.fill ?? "none"}"${st}${dash}/>`;
      }
      if (s.t === "text") {
        const anchor = s.anchor && s.anchor !== "start" ? ` text-anchor="${s.anchor}"` : "";
        return `<text x="${f(s.x)}" y="${f(s.y)}" font-size="${f(s.size)}"${s.bold ? ' font-weight="700"' : ""}${anchor} fill="${s.color ?? "#2b2140"}">${esc(s.s)}</text>`;
      }
      return `<image href="${esc(imageUrl(s.path))}" x="${f(s.x)}" y="${f(s.y)}" width="${f(s.w)}" height="${f(s.h)}" preserveAspectRatio="xMidYMid meet"/>`;
    })
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f(page.w)} ${f(page.h)}" font-family="'DejaVu Sans', Verdana, Arial, sans-serif"><rect width="100%" height="100%" fill="#fff"/>${body}</svg>`;
}

// ---------------------------------------------------------------- PDF

function color(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

function drawShape(page: PDFPage, s: Shape, H: number, fonts: { regular: PDFFont; bold: PDFFont }, images: Map<string, Awaited<ReturnType<PDFDocument["embedPng"]>>>) {
  if (s.t === "path") {
    if (!s.d) return;
    page.drawSvgPath(s.d, {
      x: 0,
      y: H,
      color: s.fill ? color(s.fill) : undefined,
      borderColor: s.stroke ? color(s.stroke) : undefined,
      borderWidth: s.stroke ? s.w ?? 1 : 0,
      borderDashArray: s.dash,
      borderLineCap: 1, // round
    });
  } else if (s.t === "text") {
    const font = s.bold ? fonts.bold : fonts.regular;
    const width = font.widthOfTextAtSize(s.s, s.size);
    const x = s.anchor === "middle" ? s.x - width / 2 : s.anchor === "end" ? s.x - width : s.x;
    page.drawText(s.s, { x, y: H - s.y, size: s.size, font, color: color(s.color ?? "#2b2140") });
  } else {
    const img = images.get(s.path);
    if (!img) return;
    const scale = Math.min(s.w / img.width, s.h / img.height);
    const w = img.width * scale;
    const h = img.height * scale;
    page.drawImage(img, { x: s.x + (s.w - w) / 2, y: H - s.y - s.h + (s.h - h) / 2, width: w, height: h });
  }
}

export async function toPdf(title: string, pages: RenderedPage[], loadImage: (path: string) => Promise<Buffer | null>): Promise<Uint8Array> {
  const { bytes } = await loadFonts();
  const doc = await PDFDocument.create();
  doc.setTitle(title);
  doc.setCreator("Fikumiku");
  doc.registerFontkit(fontkit);
  const fonts = {
    regular: await doc.embedFont(bytes.regular, { subset: true }),
    bold: await doc.embedFont(bytes.bold, { subset: true }),
  };
  const images = new Map<string, Awaited<ReturnType<PDFDocument["embedPng"]>>>();
  for (const p of pages) {
    for (const s of p.shapes) {
      if (s.t === "image" && !images.has(s.path)) {
        const data = await loadImage(s.path);
        if (data) images.set(s.path, await doc.embedPng(data));
      }
    }
  }
  for (const p of pages) {
    const page = doc.addPage([p.w, p.h]);
    for (const s of p.shapes) drawShape(page, s, p.h, fonts, images);
  }
  return doc.save();
}
