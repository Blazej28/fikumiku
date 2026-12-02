// Central place that tells the app which services are configured.
// Everything works without any keys in "demo" mode (local file storage,
// placeholder drawings, simple assistant), so the app can be tried at once.

export const config = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  imageProvider: (process.env.IMAGE_PROVIDER ?? "demo") as "demo" | "openai" | "replicate" | "recraft",
  openaiImageModel: process.env.OPENAI_IMAGE_MODEL ?? "gpt-image-2.6-flare",
  openaiImageQuality: (process.env.OPENAI_IMAGE_QUALITY ?? "medium") as "low" | "medium" | "high" | "auto",
  recraftModel: process.env.RECRAFT_MODEL ?? "recraftv4_1",
  replicateModel: process.env.REPLICATE_MODEL ?? "black-forest-labs/flux-schnell",
  claudeModel: process.env.CLAUDE_MODEL ?? "claude-haiku-5-5",
  sessionSecret: process.env.SESSION_SECRET ?? "fikumiku-dev-secret-change-me",
  defaultKidDailyLimit: Number(process.env.KID_DAILY_LIMIT ?? 10),
};

export const supabaseEnabled = () => Boolean(config.supabaseUrl && config.supabaseAnonKey);
export const hasClaude = () => Boolean(process.env.ANTHROPIC_API_KEY);

export function imageProviderReady(): boolean {
  if (config.imageProvider === "openai") return Boolean(process.env.OPENAI_API_KEY);
  if (config.imageProvider === "replicate") return Boolean(process.env.REPLICATE_API_TOKEN);
  if (config.imageProvider === "recraft") return Boolean(process.env.RECRAFT_API_TOKEN);
  return true;
}
