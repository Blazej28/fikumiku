import "server-only";
import OpenAI, { toFile } from "openai";
import { config } from "../config";
import { demoDrawing } from "./demo";
import sharp from "sharp";
import { openaiImageCost, recraftImageCost, replicateImageCost } from "../pricing";
import { trackUsage } from "../usage";

export interface GenerateInput {
  prompt: string;
  portrait: boolean;
  /** Wide picture (for landscape pages); wins over portrait. */
  landscape?: boolean;
  seed: string;
}

// Returns raw image bytes (PNG/JPEG/WebP) from the configured model.
/** Explains OpenAI access problems in plain Polish (shown on the page card). */
function openaiError(e: unknown): never {
  const msg = e instanceof Error ? e.message : String(e);
  if (/does not exist|must be verified|verify/i.test(msg))
    throw new Error(`OpenAI nie udostępnia modelu ${config.openaiImageModel} (mógł zostać wyłączony albo projekt nie ma do niego dostępu). Ustaw inny model w zmiennej OPENAI_IMAGE_MODEL.`);
  if (/quota|billing|insufficient/i.test(msg)) throw new Error("Brak środków na koncie OpenAI. Doładuj kredyty (Billing → Add credits).");
  throw e instanceof Error ? e : new Error(msg);
}

export async function generateImage(input: GenerateInput): Promise<Buffer> {
  switch (config.imageProvider) {
    case "openai":
      return openaiImage(input).catch(openaiError);
    case "replicate":
      return replicateImage(input);
    case "recraft":
      return recraftImage(input);
    default:
      return demoDrawing(input.seed, input.portrait, input.landscape);
  }
}

async function openaiImage({ prompt, portrait, landscape }: GenerateInput): Promise<Buffer> {
  const client = new OpenAI();
  const res = await client.images.generate({
    model: config.openaiImageModel,
    prompt,
    size: landscape ? "1536x1024" : portrait ? "1024x1536" : "1024x1024",
    quality: config.openaiImageQuality,
    n: 1,
  });
  await trackUsage({
    kind: "image",
    provider: "openai",
    model: config.openaiImageModel,
    purpose: "kolorowanka",
    input_tokens: res.usage?.input_tokens ?? 0,
    output_tokens: res.usage?.output_tokens ?? 0,
    cost_usd: openaiImageCost(res.usage),
  });
  const b64 = res.data?.[0]?.b64_json;
  if (!b64) throw new Error("Model nie zwrócił obrazka.");
  return Buffer.from(b64, "base64");
}

async function replicateImage({ prompt, portrait, landscape }: GenerateInput): Promise<Buffer> {
  const token = process.env.REPLICATE_API_TOKEN;
  const res = await fetch(`https://api.replicate.com/v1/models/${config.replicateModel}/predictions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Prefer: "wait=55" },
    body: JSON.stringify({
      input: { prompt, aspect_ratio: landscape ? "3:2" : portrait ? "2:3" : "1:1", output_format: "png", num_outputs: 1 },
    }),
  });
  if (!res.ok) throw new Error(`Replicate: ${res.status} ${await res.text()}`);
  const json = (await res.json()) as { output?: string | string[]; error?: string; status?: string };
  if (json.error) throw new Error(json.error);
  const url = Array.isArray(json.output) ? json.output[0] : json.output;
  if (!url) throw new Error("Replicate nie zdążył wygenerować obrazka, spróbuj ponownie.");
  await trackUsage({
    kind: "image",
    provider: "replicate",
    model: config.replicateModel,
    purpose: "kolorowanka",
    input_tokens: 0,
    output_tokens: 0,
    cost_usd: replicateImageCost(),
  });
  const img = await fetch(url);
  return Buffer.from(await img.arrayBuffer());
}

/** Turns a parent's photo (PNG bytes) into black-and-white line art for coloring. */
export async function photoToLineArt(photo: Buffer, opts: { portrait: boolean; ageHint: string; seed: string }): Promise<Buffer> {
  if (config.imageProvider === "demo") return demoDrawing(opts.seed, opts.portrait, !opts.portrait);
  if (config.imageProvider === "recraft") return recraftPhoto(photo, opts);
  if (config.imageProvider !== "openai") throw new Error("Kolorowanki ze zdjęć wymagają modelu OpenAI.");
  const client = new OpenAI();
  const res = await client.images
    .edit({
    model: config.openaiImageModel,
    image: await toFile(photo, "zdjecie.png", { type: "image/png" }),
    prompt:
      `Turn this photo into a printable coloring page for children (${opts.ageHint}). ` +
      "Pure black outlines on a plain white background, no shading, no gray, no color fills, no text. " +
      "Keep the people, pets and main objects recognizable but simplified and friendly, in a cute cartoon style. " +
      "Simplify the background. Leave large empty areas to color in.",
    size: opts.portrait ? "1024x1536" : "1536x1024",
    quality: config.openaiImageQuality,
    n: 1,
  })
    .catch(openaiError);
  await trackUsage({
    kind: "image",
    provider: "openai",
    model: config.openaiImageModel,
    purpose: "zdjecie",
    input_tokens: res.usage?.input_tokens ?? 0,
    output_tokens: res.usage?.output_tokens ?? 0,
    cost_usd: openaiImageCost(res.usage),
  });
  const b64 = res.data?.[0]?.b64_json;
  if (!b64) throw new Error("Model nie zwrócił obrazka.");
  return Buffer.from(b64, "base64");
}

// Recraft (https://www.recraft.ai/docs/api-reference): raster or vector models;
// vector ones return SVG, which we rasterize at print resolution.
const RECRAFT_API = "https://external.api.recraft.ai/v1";
const WHITE = { background_color: { rgb: [255, 255, 255] } };

interface RecraftResponse {
  credits?: number;
  data?: { url?: string; b64_json?: string }[];
  message?: string;
  error?: string;
}

async function recraftResult(res: Response, purpose: string): Promise<Buffer> {
  const json = (await res.json().catch(() => ({}))) as RecraftResponse;
  if (!res.ok) {
    const msg = json.message ?? json.error ?? `HTTP ${res.status}`;
    if (res.status === 402 || /balance|credit|units/i.test(msg)) throw new Error("Brak środków w Recraft. Doładuj jednostki API (recraft.ai → API → Billing).");
    throw new Error(`Recraft: ${msg}`);
  }
  await trackUsage({
    kind: "image",
    provider: "recraft",
    model: config.recraftModel,
    purpose,
    input_tokens: 0,
    output_tokens: 0,
    cost_usd: recraftImageCost(config.recraftModel, json.credits),
  });
  const item = json.data?.[0];
  let bytes: Buffer;
  if (item?.b64_json) bytes = Buffer.from(item.b64_json, "base64");
  else if (item?.url) bytes = Buffer.from(await (await fetch(item.url)).arrayBuffer());
  else throw new Error("Recraft nie zwrócił obrazka.");
  // Vector models answer with SVG: turn it into a big PNG for the print pipeline.
  if (bytes.subarray(0, 512).toString("utf8").includes("<svg")) return sharp(bytes, { density: 300 }).png().toBuffer();
  return bytes;
}

const recraftHeaders = () => ({ Authorization: `Bearer ${process.env.RECRAFT_API_TOKEN}` });

async function recraftImage({ prompt, portrait, landscape }: GenerateInput): Promise<Buffer> {
  const res = await fetch(`${RECRAFT_API}/images/generations`, {
    method: "POST",
    headers: { ...recraftHeaders(), "Content-Type": "application/json" },
    body: JSON.stringify({
      prompt,
      model: config.recraftModel,
      size: landscape ? "3:2" : portrait ? "2:3" : "1:1",
      n: 1,
      response_format: "url",
      ...(config.recraftModel.includes("vector") ? {} : { image_format: "png" }),
      controls: WHITE,
    }),
  });
  return recraftResult(res, "kolorowanka");
}

async function recraftPhoto(photo: Buffer, opts: { portrait: boolean; ageHint: string }): Promise<Buffer> {
  const form = new FormData();
  form.append("image", new Blob([new Uint8Array(photo)], { type: "image/png" }), "zdjecie.png");
  form.append(
    "prompt",
    `Black and white coloring page for children (${opts.ageHint}): clean bold black outlines on a plain white background, ` +
      "no shading, no gray, no color, no text. Keep the people, pets and main objects recognizable but simplified, cute cartoon style, simple background.",
  );
  form.append("strength", "0.85");
  form.append("model", config.recraftModel.replace(/_vector$/, ""));
  form.append("response_format", "url");
  form.append("image_format", "png");
  const res = await fetch(`${RECRAFT_API}/images/imageToImage`, { method: "POST", headers: recraftHeaders(), body: form });
  return recraftResult(res, "zdjecie");
}
