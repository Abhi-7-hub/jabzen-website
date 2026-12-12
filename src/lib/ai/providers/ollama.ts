import { getServerEnv } from "@/lib/env";
import type { AiCompletionRequest, AiOrchestrationResult, AiProviderAdapter } from "@/lib/ai/types";

export const ollamaProvider: AiProviderAdapter = {
  id: "ollama",

  isConfigured() {
    const env = getServerEnv();
    return Boolean(env.OLLAMA_BASE_URL && env.OLLAMA_MODEL);
  },

  async complete(
    req: AiCompletionRequest,
    timeoutMs: number,
    signal?: AbortSignal,
  ): Promise<AiOrchestrationResult> {
    const env = getServerEnv();
    const baseUrl = (env.OLLAMA_BASE_URL || "").replace(/\/$/, "");
    const model = env.OLLAMA_MODEL || "";

    if (!baseUrl || !model) {
      return {
        ok: false,
        status: 503,
        code: "configuration_required",
        message: "Ollama is not configured. Set OLLAMA_BASE_URL and OLLAMA_MODEL in .env.local.",
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(`${baseUrl}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: signal ? AbortSignal.any([signal, controller.signal]) : controller.signal,
        body: JSON.stringify({
          model,
          stream: false,
          messages: req.messages,
          options: {
            temperature: req.temperature ?? 0.5,
            num_predict: req.maxTokens ?? 512,
          },
        }),
      });

      if (!response.ok) {
        return {
          ok: false,
          status: 502,
          code: "provider_error",
          message: `Local Ollama endpoint returned HTTP ${response.status}.`,
        };
      }

      const data = (await response.json()) as {
        done?: boolean;
        done_reason?: string;
        message?: { content?: string };
        prompt_eval_count?: number;
        eval_count?: number;
      };

      const reply = (data.message?.content || "").trim();
      if (!reply) {
        return {
          ok: false,
          status: 502,
          code: "provider_error",
          message: "Ollama returned an empty response.",
        };
      }

      return {
        ok: true,
        provider: "ollama",
        model,
        reply,
        finishReason:
          data.done_reason === "length"
            ? "MAX_TOKENS"
            : data.done && (!data.done_reason || data.done_reason === "stop")
              ? "STOP"
              : "STREAM_INTERRUPTED",
        truncated: !data.done || Boolean(data.done_reason && data.done_reason !== "stop"),
        usage: {
          inputTokens: data.prompt_eval_count,
          outputTokens: data.eval_count,
          totalTokens:
            data.prompt_eval_count !== undefined && data.eval_count !== undefined
              ? data.prompt_eval_count + data.eval_count
              : undefined,
        },
      };
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return {
          ok: false,
          status: 504,
          code: "provider_timeout",
          message: `Ollama request timed out after ${timeoutMs}ms.`,
        };
      }
      return {
        ok: false,
        status: 502,
        code: "provider_error",
        message: "Unable to reach local Ollama server.",
      };
    } finally {
      clearTimeout(timer);
    }
  },
};
