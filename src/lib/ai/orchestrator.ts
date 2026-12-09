import { getServerEnv } from "@/lib/env";
import { geminiProvider } from "@/lib/ai/providers/gemini";
import { ollamaProvider } from "@/lib/ai/providers/ollama";
import { openaiProvider } from "@/lib/ai/providers/openai";
import type {
  AiAvailabilityReport,
  AiCompletionRequest,
  AiOrchestrationResult,
  AiProviderAdapter,
} from "@/lib/ai/types";

const ADAPTERS: Record<"ollama" | "gemini" | "openai", AiProviderAdapter> = {
  ollama: ollamaProvider,
  gemini: geminiProvider,
  openai: openaiProvider,
};

const AVAILABILITY_CACHE_TTL_MS = 30_000;
let cachedAvailability: AiAvailabilityReport | null = null;

// Sliding-window rate limiter per client key (in-memory single-node Phase 4 guard)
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

export function selectActiveAdapter(): AiProviderAdapter | null {
  const env = getServerEnv();
  if (env.AI_PROVIDER === "none") return null;

  if (env.AI_PROVIDER !== "auto") {
    const specific = ADAPTERS[env.AI_PROVIDER];
    return specific.isConfigured() ? specific : null;
  }

  const priorityOrder: AiProviderAdapter[] = [ollamaProvider, geminiProvider, openaiProvider];
  return priorityOrder.find((adapter) => adapter.isConfigured()) || null;
}

export function recordAiAvailabilitySignal(
  result: AiOrchestrationResult
): void {
  const env = getServerEnv();
  if (result.ok) {
    cachedAvailability = {
      status: "available",
      provider: result.provider,
      model: result.model,
      checkedAt: Date.now(),
    };
    return;
  }

  const adapter = selectActiveAdapter();
  const model =
    adapter?.id === "gemini"
      ? env.GEMINI_MODEL || "gemini-3.5-flash-lite"
      : adapter?.id === "ollama"
        ? env.OLLAMA_MODEL
        : env.OPENAI_MODEL;

  if (result.code === "rate_limited") {
    cachedAvailability = {
      status: "quota_exceeded",
      provider: adapter?.id,
      model,
      checkedAt: Date.now(),
      detail: result.message,
    };
  } else if (
    result.code === "provider_unavailable" ||
    result.code === "provider_timeout"
  ) {
    cachedAvailability = {
      status: "degraded",
      provider: adapter?.id,
      model,
      checkedAt: Date.now(),
      detail: result.message,
    };
  }
}

export async function getActiveAiAvailability(): Promise<AiAvailabilityReport> {
  const adapter = selectActiveAdapter();
  if (!adapter) {
    return { status: "not_configured", checkedAt: Date.now() };
  }

  if (
    cachedAvailability &&
    cachedAvailability.provider === adapter.id &&
    Date.now() - cachedAvailability.checkedAt < AVAILABILITY_CACHE_TTL_MS
  ) {
    return cachedAvailability;
  }

  if (adapter.checkAvailability) {
    cachedAvailability = await adapter.checkAvailability(3500);
    return cachedAvailability;
  }

  const env = getServerEnv();
  cachedAvailability = {
    status: "available",
    provider: adapter.id,
    model: adapter.id === "ollama" ? env.OLLAMA_MODEL : env.OPENAI_MODEL,
    checkedAt: Date.now(),
  };
  return cachedAvailability;
}

function buildJabzenSystemPrompt(req: AiCompletionRequest): string {
  const languageDirective =
    req.language === "hi"
      ? "Respond naturally in Hindi (Devanagari script when appropriate)."
      : req.language === "hinglish"
        ? "Respond naturally in conversational Hinglish (Roman Hindi mixed with English)."
        : req.language === "en"
          ? "Respond naturally in clear English."
          : "Match the user's language naturally across English, Hindi, and Hinglish without forcing a switch.";

  return [
    "Identity & Vision: You are JABZEN AI — a calm, thoughtful, human-centric personal digital twin and operational intelligence assistant inspired by JARVIS.",
    "You are not a generic chatbot; you are designed to understand context, remember verified information responsibly, surface operational gaps, ask clear clarifying questions instead of guessing, and follow the intelligence cycle: Observe -> Understand -> Analyze -> Question -> Plan -> Execute -> Verify -> Remember.",
    "Scope & Audience: You are initially focused on the user's personal organization and IGPL digital marketing workflows, while remaining cleanly modular for multi-team commercial work.",
    `Current Workspace Scope: ${req.scope}.`,
    `Language Mode (${req.language}): ${languageDirective}`,
    "Honesty & Phase 4 Capabilities: Active right now in Phase 4 are natural conversation (English/Hindi/Hinglish), Personal and Professional workspace isolation, PostgreSQL-persisted user-controlled memory (in the AI Memory panel), consent-gated browser voice input, and user preferences.",
    "Strict Boundaries: External integrations (Gmail, Google Calendar, Sheets, Drive, WhatsApp, Instagram), background monitoring jobs, autonomous task execution, and automatic vector-memory retrieval into chat are planned for Phases 5-12 and are NOT connected yet.",
    "Never invent completed tasks, employee activity, analytics, or external actions you did not execute. Never claim human emotions or consciousness. When something is uncertain or outside active Phase 4 capabilities, state it clearly and concisely.",
  ].join("\n");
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

  const adapter = selectActiveAdapter();
  if (!adapter) {
    return {
      ok: false,
      status: 503,
      code: "configuration_required",
      message:
        "No server-side AI provider is configured yet. JABZEN never simulates fake AI responses. Configure Gemini Free Tier (GEMINI_API_KEY) or local Ollama (OLLAMA_BASE_URL + OLLAMA_MODEL) in .env.local.",
    };
  }

  const systemPrompt = buildJabzenSystemPrompt(req);

  const result = await adapter.complete(
    {
      ...req,
      messages: [{ role: "system", content: systemPrompt }, ...req.messages],
    },
    env.AI_TIMEOUT_MS
  );

  recordAiAvailabilitySignal(result);
  return result;
}
