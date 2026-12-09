import { getServerEnv } from "@/lib/env";
import type { AiCompletionRequest, AiOrchestrationResult, AiProviderAdapter } from "@/lib/ai/types";

export const geminiProvider: AiProviderAdapter = {
  id: "gemini",

  isConfigured() {
    const env = getServerEnv();
    return Boolean(env.GEMINI_API_KEY);
  },

  async complete(req: AiCompletionRequest, timeoutMs: number): Promise<AiOrchestrationResult> {
    const env = getServerEnv();
    const apiKey = env.GEMINI_API_KEY || "";
    const model = env.GEMINI_MODEL || "gemini-3.5-flash-lite";

    if (!apiKey) {
      return {
        ok: false,
        status: 503,
        code: "configuration_required",
        message: "Gemini API is not configured. Set GEMINI_API_KEY in .env.local.",
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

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

    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent`;

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        signal: controller.signal,
        body: JSON.stringify({
          ...(systemInstruction
            ? { systemInstruction: { parts: [{ text: systemInstruction }] } }
            : {}),
          contents,
          generationConfig: {
            temperature: req.temperature ?? 0.5,
            maxOutputTokens: req.maxTokens ?? 700,
          },
        }),
      });

      if (response.status === 429) {
        return {
          ok: false,
          status: 429,
          code: "rate_limited",
          message: "Gemini free-tier rate limit reached. Try again shortly.",
        };
      }

      if (!response.ok) {
        return {
          ok: false,
          status: 502,
          code: "provider_error",
          message: `Gemini API returned HTTP ${response.status}.`,
        };
      }

      const data = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        usageMetadata?: {
          promptTokenCount?: number;
          candidatesTokenCount?: number;
          totalTokenCount?: number;
        };
      };

      const reply = (data.candidates?.[0]?.content?.parts?.[0]?.text || "").trim();
      if (!reply) {
        return {
          ok: false,
          status: 502,
          code: "provider_error",
          message: "Gemini returned an empty response.",
        };
      }

      return {
        ok: true,
        provider: "gemini",
        model,
        reply,
        usage: {
          inputTokens: data.usageMetadata?.promptTokenCount,
          outputTokens: data.usageMetadata?.candidatesTokenCount,
          totalTokens: data.usageMetadata?.totalTokenCount,
        },
      };
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return {
          ok: false,
          status: 504,
          code: "provider_timeout",
          message: `Gemini request timed out after ${timeoutMs}ms.`,
        };
      }
      return {
        ok: false,
        status: 502,
        code: "provider_error",
        message: "Unable to reach Gemini API.",
      };
    } finally {
      clearTimeout(timer);
    }
  },
};
