import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { PDFDocument, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";

const PT = 72;
const W = 8.27 * PT; // A4
const H = 11.69 * PT;
const M = 0.6 * PT;
const MONTHS = ["stycznia", "lutego", "marca", "kwietnia", "maja", "czerwca", "lipca", "sierpnia", "września", "października", "listopada", "grudnia"];

export interface AlbumPhoto {
  jpg: Buffer;
  caption: string;
  takenOn: string; // YYYY-MM-DD
  kidName?: string;
}

const dateLabel = (d: string) => {
  const [y, m, day] = d.split("-").map(Number);
  return `${day} ${MONTHS[m - 1]} ${y}`;
};

/** Year-end album: a title page, then one photo per A4 page with its caption and date. */
export async function buildAlbum(title: string, subtitle: string, photos: AlbumPhoto[]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(title);
  doc.setCreator("Fikumiku");
  doc.registerFontkit(fontkit);
  const font = await doc.embedFont(await fs.readFile(path.join(process.cwd(), "assets/fonts/DejaVuSans-Bold.ttf")), { subset: true });
  const ink = rgb(0.17, 0.13, 0.25);
  const muted = rgb(0.44, 0.4, 0.53);
  const grape = rgb(0.49, 0.36, 1);

  const center = (page: ReturnType<typeof doc.addPage>, text: string, y: number, size: number, color = ink) => {
    let s = size;
    while (s > 8 && font.widthOfTextAtSize(text, s) > W - 2 * M) s -= 1;
    page.drawText(text, { x: (W - font.widthOfTextAtSize(text, s)) / 2, y, size: s, font, color });
  };

  const cover = doc.addPage([W, H]);
  cover.drawRectangle({ x: M / 2, y: M / 2, width: W - M, height: H - M, borderColor: grape, borderWidth: 4 });
  center(cover, title, H * 0.6, 36);
  center(cover, subtitle, H * 0.53, 16, muted);
  center(cover, `${photos.length} ${photos.length === 1 ? "praca" : photos.length % 10 >= 2 && photos.length % 10 <= 4 && (photos.length % 100 < 10 || photos.length % 100 >= 20) ? "prace" : "prac"}`, H * 0.48, 14, muted);
  center(cover, "fikumiku.studio", M, 10, muted);

  for (const ph of photos) {
    const page = doc.addPage([W, H]);
    const img = await doc.embedJpg(ph.jpg);
    const boxW = W - 2 * M;
    const boxH = H - 2 * M - 70;
    const scale = Math.min(boxW / img.width, boxH / img.height);
    const w = img.width * scale;
    const h = img.height * scale;
    const top = H - M;
    page.drawImage(img, { x: (W - w) / 2, y: top - h, width: w, height: h });
    const line = [ph.kidName, dateLabel(ph.takenOn)].filter(Boolean).join(" · ");
    const captionY = top - h - 34;
    if (ph.caption) center(page, ph.caption, captionY, 18);
    center(page, line, ph.caption ? captionY - 22 : captionY, 12, muted);
  }
  return doc.save();
}
