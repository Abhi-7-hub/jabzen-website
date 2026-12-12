import { getServerEnv } from "@/lib/env";
import type { AiCompletionRequest, AiOrchestrationResult, AiProviderAdapter } from "@/lib/ai/types";

export const openaiProvider: AiProviderAdapter = {
  id: "openai",

  isConfigured() {
    const env = getServerEnv();
    return Boolean(env.OPENAI_API_KEY);
  },

  async complete(
    req: AiCompletionRequest,
    timeoutMs: number,
    signal?: AbortSignal,
  ): Promise<AiOrchestrationResult> {
    const env = getServerEnv();
    const apiKey = env.OPENAI_API_KEY || "";
    const baseUrl = (env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
    const model = env.OPENAI_MODEL || "gpt-4o-mini";

    if (!apiKey) {
      return {
        ok: false,
        status: 503,
        code: "configuration_required",
        message: "OpenAI-compatible provider is not configured. Set OPENAI_API_KEY in .env.local.",
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        signal: signal ? AbortSignal.any([signal, controller.signal]) : controller.signal,
        body: JSON.stringify({
          model,
          messages: req.messages,
          temperature: req.temperature ?? 0.5,
          max_tokens: req.maxTokens ?? 700,
        }),
      });

      if (response.status === 429) {
        return {
          ok: false,
          status: 429,
          code: "rate_limited",
          message: "Provider rate limit reached. Try again shortly.",
        };
      }

      if (!response.ok) {
        return {
          ok: false,
          status: 502,
          code: "provider_error",
          message: `OpenAI-compatible API returned HTTP ${response.status}.`,
        };
      }

      const data = (await response.json()) as {
        choices?: Array<{ finish_reason?: string; message?: { content?: string } }>;
        usage?: {
          prompt_tokens?: number;
          completion_tokens?: number;
          total_tokens?: number;
        };
      };

      const reply = (data.choices?.[0]?.message?.content || "").trim();
      if (!reply) {
        return {
          ok: false,
          status: 502,
          code: "provider_error",
          message: "Provider returned an empty response.",
        };
      }

      return {
        ok: true,
        provider: "openai",
        model,
        reply,
        finishReason:
          data.choices?.[0]?.finish_reason === "stop"
            ? "STOP"
            : data.choices?.[0]?.finish_reason === "length"
              ? "MAX_TOKENS"
              : "STREAM_INTERRUPTED",
        truncated: data.choices?.[0]?.finish_reason !== "stop",
        usage: {
          inputTokens: data.usage?.prompt_tokens,
          outputTokens: data.usage?.completion_tokens,
          totalTokens: data.usage?.total_tokens,
        },
      };
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return {
          ok: false,
          status: 504,
          code: "provider_timeout",
          message: `Provider request timed out after ${timeoutMs}ms.`,
        };
      }
      return {
        ok: false,
        status: 502,
        code: "provider_error",
        message: "Unable to reach OpenAI-compatible API.",
      };
    } finally {
      clearTimeout(timer);
    }
  },
};
