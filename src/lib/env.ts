import { z } from "zod";

const ServerEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().trim().url().optional().or(z.literal("")),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().trim().optional().or(z.literal("")),
  SUPABASE_SERVICE_ROLE_KEY: z.string().trim().optional().or(z.literal("")),
  AI_PROVIDER: z.enum(["auto", "ollama", "gemini", "openai", "none"]).optional().default("auto"),
  AI_TIMEOUT_MS: z.coerce.number().int().min(2000).max(60000).optional().default(20000),
  AI_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).max(200).optional().default(20),
  OLLAMA_BASE_URL: z.string().trim().url().optional().or(z.literal("")),
  OLLAMA_MODEL: z.string().trim().optional().or(z.literal("")),
  GEMINI_API_KEY: z.string().trim().optional().or(z.literal("")),
  GEMINI_MODEL: z.string().trim().optional().or(z.literal("")),
  EMBEDDING_PROVIDER: z.enum(["auto", "gemini", "ollama", "none"]).optional().default("auto"),
  GEMINI_EMBEDDING_MODEL: z.string().trim().optional().or(z.literal("")),
  OLLAMA_EMBEDDING_MODEL: z.string().trim().optional().or(z.literal("")),
  EMBEDDING_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).max(120).optional().default(30),
  OPENAI_API_KEY: z.string().trim().optional().or(z.literal("")),
  OPENAI_BASE_URL: z.string().trim().url().optional().or(z.literal("")),
  OPENAI_MODEL: z.string().trim().optional().or(z.literal("")),
  JABZEN_CREATOR_USER_ID: z.string().trim().uuid().optional().or(z.literal("")),
});

export type ServerEnv = z.infer<typeof ServerEnvSchema>;

/**
 * Parses process.env resiliently per field so a single malformed optional variable
 * (for example, an improperly formatted OLLAMA_BASE_URL or JABZEN_CREATOR_USER_ID)
 * never resets valid Supabase or AI credentials across the entire server.
 */
export function parseServerEnv(source: Record<string, string | undefined>): ServerEnv {
  const direct = ServerEnvSchema.safeParse(source);
  if (direct.success) {
    return direct.data;
  }

  const defaults = ServerEnvSchema.parse({});
  const result: Record<string, unknown> = { ...defaults };
  const shape = ServerEnvSchema.shape;

  for (const key of Object.keys(shape) as Array<keyof typeof shape>) {
    const fieldSchema = shape[key];
    const parsedField = fieldSchema.safeParse(source[key]);
    if (parsedField.success) {
      result[key] = parsedField.data;
    } else {
      console.warn(`[JABZEN Env] Invalid format for optional env key "${String(key)}"; using safe default.`);
    }
  }

  return result as ServerEnv;
}

export function getServerEnv(): ServerEnv {
  return parseServerEnv(process.env);
}

export function getSystemConfigStatus() {
  const env = getServerEnv();
  const supabaseConfigured = Boolean(
    env.NEXT_PUBLIC_SUPABASE_URL && env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
  const ollamaConfigured = Boolean(env.OLLAMA_BASE_URL && env.OLLAMA_MODEL);
  const geminiConfigured = Boolean(env.GEMINI_API_KEY);
  const openaiConfigured = Boolean(env.OPENAI_API_KEY);

  return {
    supabaseConfigured,
    serviceRoleConfigured: Boolean(env.SUPABASE_SERVICE_ROLE_KEY),
    providers: {
      ollama: ollamaConfigured,
      gemini: geminiConfigured,
      openai: openaiConfigured,
    },
    anyAiConfigured: ollamaConfigured || geminiConfigured || openaiConfigured,
    selectedProviderMode: env.AI_PROVIDER,
  };
}
