import { FORMATS, type PageFormat } from "./types";

export const isLandscape = (format: PageFormat) => format === "a4-poziomo";

export function formatInfo(format: PageFormat) {
  return FORMATS.find((f) => f.id === format) ?? FORMATS[0];
}
