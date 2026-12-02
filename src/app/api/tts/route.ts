import { withUser, fail } from "@/lib/api";
import { setUsageMeta } from "@/lib/usage";
import { speech, ttsReady } from "@/lib/tts";
import { fundsProblem } from "@/lib/billing";

export const maxDuration = 30;

// Fiku's reply as an MP3. 204 tells the page to use the browser's own voice instead.
export const POST = withUser(async (req, { store }) => {
  if (!ttsReady()) return new Response(null, { status: 204 });
  // Out of kredki: the page falls back to the browser's own (free) voice.
  if ((await fundsProblem({ pages: 0 })) && !(await store.isAdmin())) return new Response(null, { status: 204 });
  const b = await req.json().catch(() => ({}));
  const text = String(b.text ?? "").trim().slice(0, 600);
  if (!text) return fail("Brak tekstu.");
  const kid = b.kid_id ? await store.getKid(String(b.kid_id)) : null;
  if (kid) setUsageMeta({ kid_id: kid.id, kid_name: kid.name });
  const mp3 = await speech(text);
  return new Response(new Uint8Array(mp3), { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" } });
});
