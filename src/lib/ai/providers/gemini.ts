import { getServerEnv } from "@/lib/env";
import { withTransientRetry } from "@/lib/ai/retry";
import type {
  AiAvailabilityReport,
  AiCompletionRequest,
  AiOrchestrationResult,
  AiProviderAdapter,
} from "@/lib/ai/types";

interface GeminiPart {
  text?: string;
  thought?: boolean;
}

interface GeminiResponsePayload {
  candidates?: Array<{
    finishReason?: string;
    content?: { parts?: GeminiPart[] };
  }>;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    totalTokenCount?: number;
  };
  error?: {
    code?: number;
    status?: string;
    message?: string;
  };
}

const DEFAULT_PRIMARY_MODEL = "gemini-3.5-flash-lite";
const FREE_TIER_FALLBACK_MODELS = ["gemini-3.1-flash-lite", "gemini-flash-lite-latest"];
const TRANSIENT_HTTP_STATUSES = new Set([500, 502, 503, 504]);
const BLOCKED_FINISH_REASONS = new Set([
  "SAFETY",
  "RECITATION",
  "PROHIBITED_CONTENT",
  "BLOCKLIST",
  "SPII",
]);

function extractSanitizedErrorDetail(payload: GeminiResponsePayload | null): string {
  const status = payload?.error?.status || "";
  const msg = (payload?.error?.message || "")
    .slice(0, 120)
    .replace(/AIza[^\s]+|AQ\.[^\s]+/g, "[REDACTED]");
  return [status, msg].filter(Boolean).join(": ");
}

async function callSingleGeminiModel(input: {
  apiKey: string;
  model: string;
  systemInstruction: string;
  contents: Array<{ role: string; parts: Array<{ text: string }> }>;
  temperature: number;
  maxOutputTokens: number;
  timeoutMs: number;
  attemptLabel: string;
}): Promise<{ retryable: boolean; result: AiOrchestrationResult }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), input.timeoutMs);
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    input.model
  )}:generateContent`;

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": input.apiKey,
      },
      signal: controller.signal,
      body: JSON.stringify({
        ...(input.systemInstruction
          ? { systemInstruction: { parts: [{ text: input.systemInstruction }] } }
          : {}),
        contents: input.contents,
        generationConfig: {
          temperature: input.temperature,
          maxOutputTokens: input.maxOutputTokens,
        },
      }),
    });

    let payload: GeminiResponsePayload | null = null;
    try {
      payload = (await response.json()) as GeminiResponsePayload;
    } catch {
      payload = null;
    }

    if (response.status === 429) {
      console.warn(`[JABZEN Gemini] rate_limited attempt=${input.attemptLabel} model=${input.model}`);
      return {
        retryable: false,
        result: {
          ok: false,
          status: 429,
          code: "rate_limited",
          message:
            "Gemini free-tier quota or rate limit was reached. Please wait a moment and try again.",
        },
      };
    }

    if (TRANSIENT_HTTP_STATUSES.has(response.status)) {
      const detail = extractSanitizedErrorDetail(payload);
      console.warn(
        `[JABZEN Gemini] transient_http_${response.status} attempt=${input.attemptLabel} model=${input.model} detail="${detail}"`
      );
      return {
        retryable: true,
        result: {
          ok: false,
          status: 503,
          code: "provider_unavailable",
          retryable: true,
          message:
            "Gemini is experiencing temporary high demand (HTTP 503). Automatic retries finished; please try sending your message again in a few seconds.",
        },
      };
    }

    if (!response.ok) {
      const detail = extractSanitizedErrorDetail(payload);
      console.warn(
        `[JABZEN Gemini] http_${response.status} model=${input.model} detail="${detail}"`
      );
      return {
        retryable: false,
        result: {
          ok: false,
          status: 502,
          code: "provider_error",
          message:
            response.status === 404
              ? `Configured Gemini model (${input.model}) is unavailable. Check GEMINI_MODEL in .env.local.`
              : response.status === 401 || response.status === 403
                ? "Gemini API credentials were rejected. Verify GEMINI_API_KEY in .env.local without enabling paid billing."
                : `Gemini API returned HTTP ${response.status}.`,
        },
      };
    }

    const candidate = payload?.candidates?.[0];
    const finishReason = candidate?.finishReason;

    if (finishReason && BLOCKED_FINISH_REASONS.has(finishReason)) {
      return {
        retryable: false,
        result: {
          ok: false,
          status: 422,
          code: "content_blocked",
          message: `Response withheld by provider safety policy (${finishReason}). Please rephrase your request.`,
        },
      };
    }

    // Concatenate ALL non-thought text parts (Gemini 3.x frequently splits replies across multiple parts)
    const parts = candidate?.content?.parts || [];
    const reply = parts
      .filter((part) => !part.thought && typeof part.text === "string")
      .map((part) => part.text || "")
      .join("")
      .trim();

    if (!reply) {
      console.warn(
        `[JABZEN Gemini] empty_reply attempt=${input.attemptLabel} model=${input.model} finishReason=${finishReason || "unknown"}`
      );
      return {
        retryable: true,
        result: {
          ok: false,
          status: 502,
          code: "provider_error",
          message: "Gemini returned an empty response. Please try again.",
        },
      };
    }

    return {
      retryable: false,
      result: {
        ok: true,
        provider: "gemini",
        model: input.model,
        reply,
        finishReason,
        truncated: finishReason === "MAX_TOKENS",
        usage: {
          inputTokens: payload?.usageMetadata?.promptTokenCount,
          outputTokens: payload?.usageMetadata?.candidatesTokenCount,
          totalTokens: payload?.usageMetadata?.totalTokenCount,
        },
      },
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === "AbortError";
    console.warn(
      `[JABZEN Gemini] ${isAbort ? "timeout" : "network_error"} attempt=${input.attemptLabel} model=${input.model}`
    );
    return {
      retryable: true,
      result: {
        ok: false,
        status: isAbort ? 504 : 503,
        code: isAbort ? "provider_timeout" : "provider_unavailable",
        retryable: true,
        message: isAbort
          ? "Gemini request timed out under temporary load. Please try again."
          : "Unable to reach Gemini API cleanly. Please try again shortly.",
      },
    };
  } finally {
    clearTimeout(timer);
  }
}

export const geminiProvider: AiProviderAdapter = {
  id: "gemini",

  isConfigured() {
    const env = getServerEnv();
    return Boolean(env.GEMINI_API_KEY);
  },

  async checkAvailability(timeoutMs = 3500): Promise<AiAvailabilityReport> {
    const env = getServerEnv();
    const apiKey = env.GEMINI_API_KEY || "";
    const model = env.GEMINI_MODEL || DEFAULT_PRIMARY_MODEL;
    const checkedAt = Date.now();

    if (!apiKey) {
      return { status: "not_configured", provider: "gemini", model, checkedAt };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}`;
      const response = await fetch(endpoint, {
        method: "GET",
        headers: { "x-goog-api-key": apiKey },
        signal: controller.signal,
      });

      if (response.ok) {
        return { status: "available", provider: "gemini", model, checkedAt };
      }
      if (response.status === 429) {
        return {
          status: "quota_exceeded",
          provider: "gemini",
          model,
          checkedAt,
          detail: "Gemini free-tier rate limit or quota reached.",
        };
      }
      return {
        status: "degraded",
        provider: "gemini",
        model,
        checkedAt,
        detail: `Upstream model check returned HTTP ${response.status}.`,
      };
    } catch {
      return {
        status: "unreachable",
        provider: "gemini",
        model,
        checkedAt,
        detail: "Unable to reach Gemini API endpoint.",
      };
    } finally {
      clearTimeout(timer);
    }
  },

  async complete(req: AiCompletionRequest, timeoutMs: number): Promise<AiOrchestrationResult> {
    const env = getServerEnv();
    const apiKey = env.GEMINI_API_KEY || "";
    const primaryModel = env.GEMINI_MODEL || DEFAULT_PRIMARY_MODEL;

    if (!apiKey) {
      return {
        ok: false,
        status: 503,
        code: "configuration_required",
        message: "Gemini API is not configured. Set GEMINI_API_KEY in .env.local.",
      };
    }

    const systemInstruction = req.messages
      .filter((m) => m.role === "system")
      .map((m) => m.content)
      .join("\n\n");

    const contents = req.messages
      .filter((m) => m.role !== "system")
      .map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }],
      }));

    const candidatesQueue = [
      primaryModel,
      ...FREE_TIER_FALLBACK_MODELS.filter((m) => m !== primaryModel),
    ];

    return withTransientRetry<AiOrchestrationResult>(
      async (attempt, remainingMs) => {
        const model = candidatesQueue[Math.min(attempt, candidatesQueue.length - 1)];
        const perAttemptCap = attempt === 0 ? 7500 : 6000;
        const attemptTimeout = Math.max(2500, Math.min(remainingMs, perAttemptCap));

        const outcome = await callSingleGeminiModel({
          apiKey,
          model,
          systemInstruction,
          contents,
          temperature: req.temperature ?? 0.5,
          maxOutputTokens: req.maxTokens ?? 1200,
          timeoutMs: attemptTimeout,
          attemptLabel: `${attempt + 1}/${candidatesQueue.length}`,
        });

        return {
          retryable: outcome.retryable,
          value: outcome.result,
        };
      },
      { maxRetries: candidatesQueue.length - 1, baseDelayMs: 350, totalBudgetMs: timeoutMs }
    );
  },
};
