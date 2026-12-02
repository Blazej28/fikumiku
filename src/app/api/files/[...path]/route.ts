import { withUser, fail } from "@/lib/api";
import sharp from "sharp";
import { thumbnail } from "@/lib/images/process";

// Serves the logged-in user's images. ?w=480 for a thumbnail, ?download=1 to save.
export const GET = withUser<{ path: string[] }>(async (req, { store }, { path }) => {
  const p = path.join("/");
  if (p.includes("..")) return fail("Zła ścieżka.", 400);
  const data = await store.getImage(p);
  if (!data) return fail("Nie znaleziono.", 404);
  const url = new URL(req.url);
  const w = Number(url.searchParams.get("w"));
  // Photos of finished pages (gallery) are JPEG; drawings are PNG line art.
  const jpeg = p.endsWith(".jpg");
  const small = w > 0 && w <= 1200;
  const body = small ? (jpeg ? await sharp(data).resize({ width: w }).jpeg({ quality: 80 }).toBuffer() : await thumbnail(data, w)) : data;
  const headers: Record<string, string> = {
    "Content-Type": jpeg ? "image/jpeg" : "image/png",
    "Cache-Control": "private, max-age=31536000, immutable",
  };
  if (url.searchParams.get("download")) headers["Content-Disposition"] = `attachment; filename="${jpeg ? "praca.jpg" : "kolorowanka.png"}"`;
  return new Response(new Uint8Array(body), { headers });
});
