import "server-only";
import OpenAI from "openai";
import { config } from "../config";
import { demoDrawing } from "./demo";
import { openaiImageCost, replicateImageCost } from "../pricing";
import { trackUsage } from "../usage";

export interface GenerateInput {
  prompt: string;
  portrait: boolean;
  seed: string;
}

// Returns raw image bytes (PNG/JPEG/WebP) from the configured model.
export async function generateImage(input: GenerateInput): Promise<Buffer> {
  switch (config.imageProvider) {
    case "openai":
      return openaiImage(input);
    case "replicate":
      return replicateImage(input);
    default:
      return demoDrawing(input.seed, input.portrait);
  }
}

async function openaiImage({ prompt, portrait }: GenerateInput): Promise<Buffer> {
  const client = new OpenAI();
  const res = await client.images.generate({
    model: config.openaiImageModel,
    prompt,
    size: portrait ? "1024x1536" : "1024x1024",
    quality: "medium",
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

async function replicateImage({ prompt, portrait }: GenerateInput): Promise<Buffer> {
  const token = process.env.REPLICATE_API_TOKEN;
  const res = await fetch(`https://api.replicate.com/v1/models/${config.replicateModel}/predictions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Prefer: "wait=55" },
    body: JSON.stringify({
      input: { prompt, aspect_ratio: portrait ? "2:3" : "1:1", output_format: "png", num_outputs: 1 },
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
