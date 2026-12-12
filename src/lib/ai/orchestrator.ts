import { inspectSensitiveMemoryContent } from "@/lib/ai/embeddings/credential-guard";
import { getServerEnv } from "@/lib/env";
import {
  buildCognitiveSystemPrompt,
  type CognitiveContextAdditions,
} from "@/lib/ai/cognitive-pipeline";
import { checkRateLimit } from "@/lib/ai/rate-limit";
import { geminiProvider } from "@/lib/ai/providers/gemini";
import { ollamaProvider } from "@/lib/ai/providers/ollama";
import { openaiProvider } from "@/lib/ai/providers/openai";
import type {
  AiAvailabilityReport,
  AiCompletionRequest,
  AiOrchestrationResult,
  AiProviderAdapter,
  AiStreamCallbacks,
} from "@/lib/ai/types";

const ADAPTERS: Record<"ollama" | "gemini" | "openai", AiProviderAdapter> = {
  ollama: ollamaProvider,
  gemini: geminiProvider,
  openai: openaiProvider,
};

const AVAILABILITY_CACHE_TTL_MS = 30_000;
let cachedAvailability: AiAvailabilityReport | null = null;

function isWithinRateLimit(clientKey: string, maxPerMin: number): boolean {
  return checkRateLimit(`chat:${clientKey}`, maxPerMin, 60_000).allowed;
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

export function recordAiAvailabilitySignal(result: AiOrchestrationResult): void {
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
  } else if (result.code === "provider_unavailable" || result.code === "provider_timeout") {
    cachedAvailability = {
      status: "degraded",
      provider: adapter?.id,
      model,
      checkedAt: Date.now(),
      detail: result.message,
    };
  }
}

// Concurrent health checks share a model probe within this server instance.
const probes = new Map<AiProviderAdapter, Promise<AiAvailabilityReport>>();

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
    const pending = probes.get(adapter);
    if (pending) return pending;
    const previous = cachedAvailability;
    const probe = adapter.checkAvailability(3500).then((report) => {
      if (cachedAvailability === previous) cachedAvailability = report;
      return cachedAvailability?.provider === adapter.id ? cachedAvailability : report;
    }).finally(() => probes.delete(adapter));
    probes.set(adapter, probe);
    return probe;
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

export type ContextPromptAdditions = CognitiveContextAdditions;

export function buildJabzenSystemPrompt(
  req: AiCompletionRequest,
  extra?: ContextPromptAdditions
): string {
  const built = buildCognitiveSystemPrompt(req, {
    ...extra,
    aiAvailability: cachedAvailability,
  });
  if (!built.ok) {
    throw new Error(built.reason);
  }
  return built.prompt;
}

export async function runAiCompletion(
  req: AiCompletionRequest,
  clientKey: string,
  extra?: ContextPromptAdditions
): Promise<AiOrchestrationResult> {
  const env = getServerEnv();

  if (!isWithinRateLimit(clientKey, env.AI_RATE_LIMIT_PER_MINUTE)) {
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
        "No server-side AI provider is configured yet. JABZEN never simulates fake AI responses.",
    };
  }

  const systemPrompt = buildJabzenSystemPrompt(req, extra);
  if (
    [systemPrompt, ...req.messages.map((m) => m.content)].some(
      (s) => !inspectSensitiveMemoryContent(s).safe,
    )
  ) {
    return {
      ok: false,
      status: 400,
      code: "invalid_request",
      message: "Remove credentials or start a clean conversation.",
    };
  }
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

export async function runAiStreaming(
  req: AiCompletionRequest,
  callbacks: AiStreamCallbacks,
  signal?: AbortSignal,
  extra?: ContextPromptAdditions,
): Promise<AiOrchestrationResult> {
  const env = getServerEnv();

  // The authenticated route admits the request before the atomic turn claim.
  if (signal?.aborted)
    return { ok: false, status: 504, code: "provider_timeout", message: "Generation stopped." };

  const adapter = selectActiveAdapter();
  if (!adapter) {
    return {
      ok: false,
      status: 503,
      code: "configuration_required",
      message: "No server-side AI provider is configured yet. JABZEN never simulates fake AI responses.",
    };
  }

  const systemPrompt = buildJabzenSystemPrompt(req, extra);
  if (
    [systemPrompt, ...req.messages.map((m) => m.content)].some(
      (s) => !inspectSensitiveMemoryContent(s).safe,
    )
  ) {
    return {
      ok: false,
      status: 400,
      code: "invalid_request",
      message: "Remove credentials or start a clean conversation.",
    };
  }
  const fullReq: AiCompletionRequest = {
    ...req,
    messages: [{ role: "system", content: systemPrompt }, ...req.messages],
  };

  const result = adapter.streamComplete
    ? await adapter.streamComplete(fullReq, Math.max(env.AI_TIMEOUT_MS, 45000), callbacks, signal)
    : await adapter.complete(fullReq, env.AI_TIMEOUT_MS, signal).then((res) => {
        if (res.ok && res.reply) callbacks.onDelta(res.reply);
        return res;
      });

  recordAiAvailabilitySignal(result);
  return result;
}
