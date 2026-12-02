import "server-only";
import sharp from "sharp";
import type { PageFormat } from "../types";
import { formatInfo } from "../formats";
export { formatInfo };

export const DPI = 300;
export const MARGIN_IN = 0.5;

/** Printable area in pixels at 300 DPI (page minus margins). */
export function printableArea(format: PageFormat) {
  const f = formatInfo(format);
  return {
    width: Math.round((f.widthIn - 2 * MARGIN_IN) * DPI),
    height: Math.round((f.heightIn - 2 * MARGIN_IN) * DPI),
  };
}

/**
 * Turns a model image into a clean, print-ready coloring page:
 * white background, pure black lines, upscaled to fill the printable
 * area at 300 DPI.
 */
export async function toPrintableLineArt(input: Buffer, format: PageFormat): Promise<Buffer> {
  const { width, height } = printableArea(format);
  const upscaled = await sharp(input)
    .flatten({ background: "#ffffff" })
    .grayscale()
    .normalise()
    .resize(width, height, { fit: "contain", background: "#ffffff", kernel: "lanczos3" })
    .blur(0.8)
    .toBuffer();
  return sharp(upscaled)
    .threshold(170)
    .png({ compressionLevel: 9, palette: true, colours: 2 })
    .withMetadata({ density: DPI })
    .toBuffer();
}

/** Fits an existing page into another page shape (e.g. portrait → landscape) without redrawing. */
export async function refitLineArt(png: Buffer, format: PageFormat): Promise<Buffer> {
  const trimmed = await sharp(png).flatten({ background: "#ffffff" }).trim({ background: "#ffffff", threshold: 10 }).toBuffer().catch(() => png);
  return toPrintableLineArt(trimmed, format);
}

export async function thumbnail(input: Buffer, width = 480): Promise<Buffer> {
  return sharp(input).resize({ width }).png({ palette: true }).toBuffer();
}
