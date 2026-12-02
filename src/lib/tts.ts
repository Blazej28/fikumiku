import "server-only";
import OpenAI from "openai";
import { trackUsage } from "./usage";

// Fiku's spoken voice: OpenAI text-to-speech with a warm, gentle style for small children.
// The superadmin picks the voice with TTS_VOICE (e.g. coral, shimmer, sage, nova) in Vercel.
export const ttsReady = () => Boolean(process.env.OPENAI_API_KEY) && process.env.TTS_PROVIDER !== "browser";
export const TTS_MODEL = process.env.TTS_MODEL ?? "gpt-4o-mini-tts";
export const TTS_VOICE = process.env.TTS_VOICE ?? "coral";

const STYLE =
  process.env.TTS_INSTRUCTIONS ??
  "Mówisz po polsku jako Fiku, mały, wesoły ołówek-stworek, do małego dziecka. Głos ciepły, miękki, słodki i uśmiechnięty, " +
    "spokojne tempo, wyraźna wymowa, łagodna intonacja jak przy czytaniu bajki na dobranoc. Bez krzyku i bez przesadnej ekscytacji.";

// gpt-4o-mini-tts: about $0.015 per minute of speech; Polish speech runs ~14 characters per second.
const USD_PER_CHAR = Number(process.env.TTS_PRICE_PER_CHAR ?? 0.015 / 60 / 14);

export async function speech(text: string): Promise<Buffer> {
  const res = await new OpenAI().audio.speech.create({
    model: TTS_MODEL,
    voice: TTS_VOICE,
    input: text,
    instructions: STYLE,
    response_format: "mp3",
  });
  await trackUsage({
    kind: "text",
    provider: "openai",
    model: TTS_MODEL,
    purpose: "głos Fiku",
    input_tokens: text.length,
    output_tokens: 0,
    cost_usd: text.length * USD_PER_CHAR,
  });
  return Buffer.from(await res.arrayBuffer());
}
