import { getServerEnv } from "@/lib/env";
import {
  EMBEDDING_TARGET_DIMENSION,
  formatVectorLiteral,
  l2Normalize,
  type EmbeddingAdapter,
  type EmbeddingResult,
  type EmbeddingTaskType,
} from "@/lib/ai/embeddings/types";

const DEFAULT_GEMINI_EMBEDDING_MODEL = "gemini-embedding-001";
const MAX_TRANSIENT_ATTEMPTS = 2;

function redactGeminiError(raw: string, apiKey: string): string {
  const stripped = apiKey ? raw.split(apiKey).join("[REDACTED]") : raw;
  return stripped.replace(/AIza[0-9A-Za-z_-]+/g, "[REDACTED_KEY]").slice(0, 220);
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class GeminiEmbeddingAdapter implements EmbeddingAdapter {
  id = "gemini" as const;

  modelName(): string {
    return getServerEnv().GEMINI_EMBEDDING_MODEL || DEFAULT_GEMINI_EMBEDDING_MODEL;
  }

  isConfigured(): boolean {
    return Boolean(getServerEnv().GEMINI_API_KEY);
  }

  async embed(text: string, taskType: EmbeddingTaskType): Promise<EmbeddingResult> {
    const env = getServerEnv();
    if (!env.GEMINI_API_KEY) {
      return {
        ok: false,
        status: "lexical_only",
        provider: "gemini",
        model: null,
        code: "unconfigured",
        message: "GEMINI_API_KEY is not configured.",
      };
    }

    const model = this.modelName();
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:embedContent`;

    for (let attempt = 1; attempt <= MAX_TRANSIENT_ATTEMPTS; attempt++) {
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": env.GEMINI_API_KEY,
          },
          body: JSON.stringify({
            model: `models/${model}`,
            content: {
              parts: [{ text: text.slice(0, 8000) }],
            },
            taskType: taskType === "query" ? "RETRIEVAL_QUERY" : "RETRIEVAL_DOCUMENT",
            outputDimensionality: EMBEDDING_TARGET_DIMENSION,
          }),
          signal: AbortSignal.timeout(Math.min(env.AI_TIMEOUT_MS, 15000)),
        });

        if (res.status === 429) {
          const msg = await res.text().catch(() => "");
          if (attempt < MAX_TRANSIENT_ATTEMPTS) {
            await sleep(500 * attempt);
            continue;
          }
          return {
            ok: false,
            status: "failed",
            provider: "gemini",
            model,
            code: "quota_exhausted",
            message: `Gemini embedding quota/rate limit reached: ${redactGeminiError(msg, env.GEMINI_API_KEY)}`,
          };
        }

        if (res.status === 503 || res.status === 500 || res.status === 502) {
          if (attempt < MAX_TRANSIENT_ATTEMPTS) {
            await sleep(450 * attempt);
            continue;
          }
          return {
            ok: false,
            status: "failed",
            provider: "gemini",
            model,
            code: "provider_error",
            message: `Gemini embedding temporarily unavailable (HTTP ${res.status}).`,
          };
        }

        if (!res.ok) {
          const errText = await res.text().catch(() => "");
          return {
            ok: false,
            status: "failed",
            provider: "gemini",
            model,
            code: "provider_error",
            message: `Gemini embedding HTTP ${res.status}: ${redactGeminiError(errText, env.GEMINI_API_KEY)}`,
          };
        }

        const data = (await res.json()) as {
          embedding?: { values?: number[] };
        };
        const rawValues = data.embedding?.values;
        if (!Array.isArray(rawValues) || rawValues.length !== EMBEDDING_TARGET_DIMENSION) {
          return {
            ok: false,
            status: "failed",
            provider: "gemini",
            model,
            code: "dimension_mismatch",
            message: `Expected ${EMBEDDING_TARGET_DIMENSION} dims from ${model}, got ${
              Array.isArray(rawValues) ? rawValues.length : 0
            }.`,
          };
        }

        const { vector, normalized } = l2Normalize(rawValues);
        return {
          ok: true,
          provider: "gemini",
          model,
          dimension: vector.length,
          vector,
          vectorLiteral: formatVectorLiteral(vector),
          normalized,
        };
      } catch (err) {
        if (attempt < MAX_TRANSIENT_ATTEMPTS) {
          await sleep(400 * attempt);
          continue;
        }
        return {
          ok: false,
          status: "failed",
          provider: "gemini",
          model,
          code: "provider_error",
          message:
            err instanceof Error
              ? redactGeminiError(err.message, env.GEMINI_API_KEY)
              : "Gemini embedding request failed.",
        };
      }
    }

    return {
      ok: false,
      status: "failed",
      provider: "gemini",
      model,
      code: "provider_error",
      message: "Gemini embedding failed after retries.",
    };
  }
}
