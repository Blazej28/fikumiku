import { FORMATS, type PageFormat } from "./types";

export function formatInfo(format: PageFormat) {
  return FORMATS.find((f) => f.id === format) ?? FORMATS[0];
}
