import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { PDFDocument, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { formatInfo, MARGIN_IN } from "./images/process";
import type { Project } from "./types";

const PT = 72; // points per inch

type Font = { widthOfTextAtSize(text: string, size: number): number };

/** Breaks text into lines that fit the width. */
function wrap(text: string, font: Font, size: number, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.replace(/\s+/g, " ").split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (line && font.widthOfTextAtSize(next, size) > width) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

export async function buildPdf(project: Project, images: Buffer[], opts: { subtitle?: string; texts?: string[] } = {}): Promise<Uint8Array> {
  const f = formatInfo(project.format);
  const W = f.widthIn * PT;
  const H = f.heightIn * PT;
  const m = MARGIN_IN * PT;

  const doc = await PDFDocument.create();
  doc.setTitle(project.title);
  doc.setCreator("Fikumiku");
  doc.registerFontkit(fontkit);
  const fontBytes = await fs.readFile(path.join(process.cwd(), "assets/fonts/DejaVuSans-Bold.ttf"));
  const font = await doc.embedFont(fontBytes, { subset: true });

  const border = (page: ReturnType<typeof doc.addPage>) => {
    const t = project.options.border;
    if (!t) return;
    const inset = m - 8;
    page.drawRectangle({ x: inset, y: inset, width: W - 2 * inset, height: H - 2 * inset, borderColor: rgb(0, 0, 0), borderWidth: t * 1.5 });
  };

  if (project.options.titlePage) {
    const page = doc.addPage([W, H]);
    border(page);
    const size = Math.min(40, (W - 2 * m) / Math.max(8, project.title.length * 0.6));
    const tw = font.widthOfTextAtSize(project.title, size);
    page.drawText(project.title, { x: (W - tw) / 2, y: H * 0.6, size, font });
    const sub = opts.subtitle ?? "Ta kolorowanka należy do: ____________________";
    const ss = 14;
    page.drawText(sub, { x: (W - font.widthOfTextAtSize(sub, ss)) / 2, y: H * 0.45, size: ss, font });
    if (project.options.blankBacks) doc.addPage([W, H]);
  }

  for (const [i, img] of images.entries()) {
    const page = doc.addPage([W, H]);
    border(page);
    const png = await doc.embedPng(img);
    const boxW = W - 2 * m;
    const text = opts.texts?.[i]?.trim();
    const size = 15;
    const lineH = size * 1.4;
    const lines = text ? wrap(text, font, size, boxW) : [];
    const textH = lines.length ? lines.length * lineH + 16 : 0;
    const boxH = H - 2 * m - textH;
    const scale = Math.min(boxW / png.width, boxH / png.height);
    const w = png.width * scale;
    const h = png.height * scale;
    if (lines.length) {
      // Picture at the top, the story underneath.
      page.drawImage(png, { x: (W - w) / 2, y: H - m - h, width: w, height: h });
      lines.forEach((ln, j) => page.drawText(ln, { x: m, y: H - m - h - 16 - size - j * lineH, size, font, color: rgb(0.1, 0.1, 0.1) }));
    } else {
      page.drawImage(png, { x: (W - w) / 2, y: (H - h) / 2, width: w, height: h });
    }
    if (project.options.blankBacks) doc.addPage([W, H]);
  }

  return doc.save();
}
