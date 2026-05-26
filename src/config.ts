import { config as loadDotenv } from "dotenv";
import { z } from "zod";

loadDotenv();

const ConfigSchema = z.object({
  figmaToken: z.string().min(1, "FIGMA_TOKEN is required"),
  mistralApiKey: z.string().min(1, "MISTRAL_API_KEY is required"),
  mistralModel: z.string().default("mistral-large-latest"),
  logLevel: z.string().default("info"),
});

export type Config = z.infer<typeof ConfigSchema>;

let cached: Config | null = null;

export function getConfig(): Config {
  if (cached) return cached;
  const parsed = ConfigSchema.safeParse({
    figmaToken: process.env.FIGMA_TOKEN,
    mistralApiKey: process.env.MISTRAL_API_KEY,
    mistralModel: process.env.MISTRAL_MODEL,
    logLevel: process.env.LOG_LEVEL,
  });
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Invalid configuration:\n${issues}\n\nCopy .env.example to .env and fill in the values.`);
  }
  cached = parsed.data;
  return cached;
}
