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

export function openaiImageCost(usage: { input_tokens?: number; output_tokens?: number } | undefined): number {
  if (!usage?.output_tokens) return num(process.env.OPENAI_IMAGE_PRICE_PER_IMAGE, 0.05);
  const pin = num(process.env.OPENAI_IMAGE_PRICE_IN, 5);
  const pout = num(process.env.OPENAI_IMAGE_PRICE_OUT, 30);
  return ((usage.input_tokens ?? 0) * pin + usage.output_tokens * pout) / 1e6;
}

export const replicateImageCost = () => num(process.env.REPLICATE_PRICE_PER_IMAGE, 0.003);
