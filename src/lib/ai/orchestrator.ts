import { getServerEnv } from "@/lib/env";
import { geminiProvider } from "@/lib/ai/providers/gemini";
import { ollamaProvider } from "@/lib/ai/providers/ollama";
import { openaiProvider } from "@/lib/ai/providers/openai";
import type { AiCompletionRequest, AiOrchestrationResult, AiProviderAdapter } from "@/lib/ai/types";

const ADAPTERS: Record<"ollama" | "gemini" | "openai", AiProviderAdapter> = {
  ollama: ollamaProvider,
  gemini: geminiProvider,
  openai: openaiProvider,
};

// Sliding-window rate limiter per client key (in-memory for single-node Phase 4)
const rateBucket = new Map<string, number[]>();

function checkRateLimit(clientKey: string, maxPerMin: number): boolean {
  const now = Date.now();
  const windowStart = now - 60_000;
  const history = (rateBucket.get(clientKey) || []).filter((ts) => ts > windowStart);
  if (history.length >= maxPerMin) {
    rateBucket.set(clientKey, history);
    return false;
  }
  history.push(now);
  rateBucket.set(clientKey, history);
  return true;
}

function selectAdapter(): AiProviderAdapter | null {
  const env = getServerEnv();
  if (env.AI_PROVIDER === "none") return null;

  if (env.AI_PROVIDER !== "auto") {
    const specific = ADAPTERS[env.AI_PROVIDER];
    return specific.isConfigured() ? specific : null;
  }

  // Auto priority: local Ollama first if explicitly configured, then free-tier Gemini, then OpenAI
  const priorityOrder: AiProviderAdapter[] = [ollamaProvider, geminiProvider, openaiProvider];
  return priorityOrder.find((adapter) => adapter.isConfigured()) || null;
}

export async function runAiCompletion(
  req: AiCompletionRequest,
  clientKey: string
): Promise<AiOrchestrationResult> {
  const env = getServerEnv();

  if (!checkRateLimit(clientKey, env.AI_RATE_LIMIT_PER_MINUTE)) {
    return {
      ok: false,
      status: 429,
      code: "rate_limited",
      message: "Rate limit exceeded. Please wait a moment before sending another prompt.",
    };
  }

  const adapter = selectAdapter();
  if (!adapter) {
    return {
      ok: false,
      status: 503,
      code: "configuration_required",
      message:
        "No server-side AI provider is configured yet. JABZEN never simulates fake AI responses. Configure Gemini Free Tier (GEMINI_API_KEY) or local Ollama (OLLAMA_BASE_URL + OLLAMA_MODEL) in .env.local.",
    };
  }

  const systemPrompt = [
    "You are JABZEN AI, a calm, concise, human-centric personal and professional assistant.",
    `Active workspace scope: ${req.scope}.`,
    `Language preference: ${req.language} (support English, Hindi, and Hinglish naturally).`,
    "Never invent completed tasks, analytics, or unverified facts. Explicitly flag uncertainty.",
  ].join(" ");

  return adapter.complete(
    {
      ...req,
      messages: [{ role: "system", content: systemPrompt }, ...req.messages],
    },
    env.AI_TIMEOUT_MS
  );
}
