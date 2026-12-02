import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { PDFDocument, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { formatInfo, MARGIN_IN } from "./images/process";
import type { Project } from "./types";

const PT = 72; // points per inch

export async function buildPdf(project: Project, images: Buffer[], opts: { subtitle?: string } = {}): Promise<Uint8Array> {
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

  const borderOn = (page: ReturnType<typeof doc.addPage>, pw: number, ph: number) => {
    const t = project.options.border;
    if (!t) return;
    const inset = m - 8;
    page.drawRectangle({ x: inset, y: inset, width: pw - 2 * inset, height: ph - 2 * inset, borderColor: rgb(0, 0, 0), borderWidth: t * 1.5 });
  };
  const border = (page: ReturnType<typeof doc.addPage>) => borderOn(page, W, H);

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

  for (const img of images) {
    const png = await doc.embedPng(img);
    // A landscape drawing gets a landscape sheet (and the other way round).
    const wide = png.width > png.height;
    const [PW, PH] = W === H ? [W, H] : wide ? [Math.max(W, H), Math.min(W, H)] : [Math.min(W, H), Math.max(W, H)];
    const page = doc.addPage([PW, PH]);
    borderOn(page, PW, PH);
    const boxW = PW - 2 * m;
    const boxH = PH - 2 * m;
    const scale = Math.min(boxW / png.width, boxH / png.height);
    const w = png.width * scale;
    const h = png.height * scale;
    page.drawImage(png, { x: (PW - w) / 2, y: (PH - h) / 2, width: w, height: h });
    if (project.options.blankBacks) doc.addPage([PW, PH]);
  }

  return doc.save();
}
