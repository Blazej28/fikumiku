import "server-only";

// Prices in USD per 1M tokens. Estimates for the admin cost counter – the
// provider's own billing page is the source of truth. Override with env vars.
const num = (v: string | undefined, d: number) => (v && !Number.isNaN(Number(v)) ? Number(v) : d);

const CLAUDE: Record<string, [number, number]> = {
  "claude-haiku-5-5": [0.1, 0.5],
  "claude-sonnet-5-5": [2, 10],
  "claude-opus-5-5": [4, 20],
};

export function claudeCost(model: string, input: number, output: number): number {
  const [pin, pout] = CLAUDE[model] ?? [num(process.env.CLAUDE_PRICE_IN, 4), num(process.env.CLAUDE_PRICE_OUT, 20)];
  return (input * pin + output * pout) / 1e6;
}

type ImageUsage = {
  input_tokens?: number;
  output_tokens?: number;
  input_tokens_details?: { text_tokens?: number; image_tokens?: number };
};

/** OpenAI image models bill text input, image input (photo edits) and output at different rates. */
// OpenAI text models: [input, cached input, output] USD per 1M tokens.
const OPENAI_TEXT: Record<string, [number, number, number]> = {
  "gpt-5.4-mini": [0.75, 0.075, 4.5],
  "gpt-5.4-nano": [0.2, 0.02, 1.25],
};

export function openaiTextCost(model: string, input: number, cached: number, output: number): number {
  const [pin, pcache, pout] = OPENAI_TEXT[model] ?? [num(process.env.OPENAI_TEXT_PRICE_IN, 0.75), num(process.env.OPENAI_TEXT_PRICE_CACHED, 0.075), num(process.env.OPENAI_TEXT_PRICE_OUT, 4.5)];
  return ((input - cached) * pin + cached * pcache + output * pout) / 1e6;
}

export function openaiImageCost(usage: ImageUsage | undefined): number {
  if (!usage?.output_tokens) return num(process.env.OPENAI_IMAGE_PRICE_PER_IMAGE, 0.05);
  const pText = num(process.env.OPENAI_IMAGE_PRICE_IN, 5);
  const pImage = num(process.env.OPENAI_IMAGE_PRICE_IN_IMAGE, 8);
  const pout = num(process.env.OPENAI_IMAGE_PRICE_OUT, 30);
  const input = usage.input_tokens ?? 0;
  const image = usage.input_tokens_details?.image_tokens ?? 0;
  const text = usage.input_tokens_details?.text_tokens ?? input - image;
  return (text * pText + image * pImage + usage.output_tokens * pout) / 1e6;
}

export const replicateImageCost = () => num(process.env.REPLICATE_PRICE_PER_IMAGE, 0.003);

// Recraft list prices (USD per image) for when a response does not report its cost.
const RECRAFT_PRICES: Record<string, number> = {
  recraftv4_1: 0.035,
  recraftv4_1_vector: 0.08,
  recraftv4_1_pro: 0.21,
  recraftv4_1_pro_vector: 0.3,
  recraftv4_1_flash: 0.007,
  recraftv4: 0.04,
  recraftv4_vector: 0.08,
  recraftv3: 0.04,
  recraftv3_vector: 0.08,
  recraftv2: 0.022,
  recraftv2_vector: 0.044,
};

/** Recraft returns the units it charged (1,000 units = $1); otherwise use the list price. */
export function recraftImageCost(model: string, credits?: number): number {
  if (typeof credits === "number" && credits > 0) return credits / 1000;
  return num(process.env.RECRAFT_PRICE_PER_IMAGE, RECRAFT_PRICES[model] ?? 0.04);
}
