import "server-only";

import { CANONICAL_CRITERIA } from "@/lib/weakness-taxonomy";

type ChatMessage = {
  role: "system" | "user";
  content: string;
};

type GeminiPart = {
  text?: string;
  thought?: boolean;
};

type GeminiUsageMetadata = {
  promptTokenCount?: number;
  candidatesTokenCount?: number;
  totalTokenCount?: number;
};

type GeminiGenerateContentResponse = {
  candidates?: Array<{
    content?: {
      parts?: GeminiPart[];
    };
    finishReason?: string;
  }>;
  promptFeedback?: {
    blockReason?: string;
  };
  usageMetadata?: GeminiUsageMetadata;
  error?: {
    message?: string;
  };
};

export type GeminiUsageSummary = {
  promptTokens: number | null;
  completionTokens: number | null;
  totalTokens: number | null;
};

export type GeminiCompletionResult = {
  text: string;
  model: string;
  usage: GeminiUsageSummary;
  estimatedCostUsd: number | null;
};

const DEFAULT_GEMINI_API_BASE_URL = "https://generativelanguage.googleapis.com/v1beta";
const DEFAULT_GEMINI_MODEL_NAME = "gemini-3.5-flash-lite";
const DEFAULT_GEMINI_TIMEOUT_MS = 120_000;
const DEFAULT_GEMINI_MAX_RETRIES = 2;
const DEFAULT_GEMINI_RETRY_BASE_DELAY_MS = 800;

const CRITERION_SCHEMA = {
  type: "OBJECT",
  properties: {
    score: { type: "NUMBER" },
    comment: { type: "STRING" },
  },
  required: ["score", "comment"],
};

const WRITING_REPORT_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    rubric_audit: {
      type: "OBJECT",
      properties: {
        question_type: { type: "STRING" },
        prompt_parts: {
          type: "ARRAY",
          items: { type: "STRING" },
        },
        coverage_verdict: {
          type: "STRING",
          enum: ["full", "partial", "off_topic"],
        },
        position_consistency: {
          type: "STRING",
          enum: ["clear_throughout", "mostly_clear", "unclear_or_shifting"],
        },
        error_density: {
          type: "STRING",
          enum: [
            "rare",
            "occasional",
            "frequent_non_impeding",
            "frequent_impeding",
          ],
        },
        gating_caps_triggered: {
          type: "ARRAY",
          items: { type: "STRING" },
        },
      },
      required: [
        "question_type",
        "prompt_parts",
        "coverage_verdict",
        "position_consistency",
        "error_density",
        "gating_caps_triggered",
      ],
    },
    weakness_tags: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          category: { type: "STRING", enum: [...CANONICAL_CRITERIA] },
          tag: { type: "STRING" },
          severity: { type: "STRING", enum: ["low", "medium", "high"] },
          explanation: { type: "STRING" },
          evidence: { type: "STRING" },
        },
        required: ["category", "tag", "severity", "explanation", "evidence"],
      },
    },
    improvement_preview: {
      type: "OBJECT",
      properties: {
        red_sentences: {
          type: "ARRAY",
          items: {
            type: "OBJECT",
            properties: {
              original: { type: "STRING" },
              ai_answer: { type: "STRING" },
              issue_type: { type: "STRING" },
              category: { type: "STRING", enum: [...CANONICAL_CRITERIA] },
              explanation: { type: "STRING" },
            },
            required: ["original", "ai_answer", "issue_type", "category", "explanation"],
          },
        },
        yellow_sentences: {
          type: "ARRAY",
          items: {
            type: "OBJECT",
            properties: {
              original: { type: "STRING" },
              ai_improvement: { type: "STRING" },
              issue_type: { type: "STRING" },
              category: { type: "STRING", enum: [...CANONICAL_CRITERIA] },
              why_it_works: { type: "STRING" },
              practice_tip: { type: "STRING" },
            },
            required: [
              "original",
              "ai_improvement",
              "issue_type",
              "category",
              "why_it_works",
              "practice_tip",
            ],
          },
        },
        criteria_advice: {
          type: "ARRAY",
          items: {
            type: "OBJECT",
            properties: {
              category: { type: "STRING", enum: [...CANONICAL_CRITERIA] },
              evaluation: { type: "STRING" },
              evidence: { type: "STRING" },
              next_step: { type: "STRING" },
            },
            required: ["category", "evaluation", "evidence", "next_step"],
          },
        },
      },
      required: ["red_sentences", "yellow_sentences", "criteria_advice"],
    },
    criteria: {
      type: "OBJECT",
      properties: {
        task_response: CRITERION_SCHEMA,
        coherence_cohesion: CRITERION_SCHEMA,
        lexical_resource: CRITERION_SCHEMA,
        grammar_range_accuracy: CRITERION_SCHEMA,
      },
      required: [
        "task_response",
        "coherence_cohesion",
        "lexical_resource",
        "grammar_range_accuracy",
      ],
    },
    diagnostic_band: { type: "NUMBER" },
    target_band: { type: "NUMBER" },
    word_count: { type: "INTEGER" },
    biggest_gap: {
      type: "STRING",
      enum: [...CANONICAL_CRITERIA],
    },
    priority_fix: { type: "STRING" },
    coach_summary: { type: "STRING" },
    next_practice_suggestion: { type: "STRING" },
    reflection_questions: {
      type: "ARRAY",
      items: { type: "STRING" },
    },
    training_plan: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          title: { type: "STRING" },
          description: { type: "STRING" },
          estimated_minutes: { type: "INTEGER" },
          focus_area: { type: "STRING", enum: [...CANONICAL_CRITERIA] },
        },
        required: ["title", "description", "estimated_minutes", "focus_area"],
      },
    },
    coach_memory: {
      type: "OBJECT",
      properties: {
        weakness_pattern: { type: "STRING" },
        suggested_strategy: { type: "STRING" },
      },
      required: ["weakness_pattern", "suggested_strategy"],
    },
    disclaimer: { type: "STRING" },
  },
  propertyOrdering: [
    "rubric_audit",
    "weakness_tags",
    "improvement_preview",
    "criteria",
    "diagnostic_band",
    "target_band",
    "word_count",
    "biggest_gap",
    "priority_fix",
    "coach_summary",
    "next_practice_suggestion",
    "reflection_questions",
    "training_plan",
    "coach_memory",
    "disclaimer",
  ],
  required: [
    "rubric_audit",
    "weakness_tags",
    "improvement_preview",
    "criteria",
    "diagnostic_band",
    "target_band",
    "word_count",
    "biggest_gap",
    "priority_fix",
    "coach_summary",
    "next_practice_suggestion",
    "reflection_questions",
    "training_plan",
    "coach_memory",
    "disclaimer",
  ],
};

function getGeminiEndpoint(model: string) {
  const baseUrl = (
    process.env.GEMINI_API_BASE_URL?.trim() || DEFAULT_GEMINI_API_BASE_URL
  ).replace(/\/+$/, "");

  return `${baseUrl}/models/${encodeURIComponent(model)}:generateContent`;
}

function getPositiveNumber(name: string, fallback: number) {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === "") {
    return fallback;
  }

  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

function getNonNegativeInteger(name: string, fallback: number) {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === "") {
    return fallback;
  }

  const value = Number(raw);
  return Number.isInteger(value) && value >= 0 ? value : fallback;
}

function getGeminiTimeoutMs() {
  return getPositiveNumber("GEMINI_TIMEOUT_MS", DEFAULT_GEMINI_TIMEOUT_MS);
}

function getGeminiMaxRetries() {
  return getNonNegativeInteger("GEMINI_MAX_RETRIES", DEFAULT_GEMINI_MAX_RETRIES);
}

function getGeminiRetryBaseDelayMs() {
  return getPositiveNumber(
    "GEMINI_RETRY_BASE_DELAY_MS",
    DEFAULT_GEMINI_RETRY_BASE_DELAY_MS,
  );
}

export function getPrimaryGeminiModelName() {
  return process.env.GEMINI_MODEL_NAME?.trim() || DEFAULT_GEMINI_MODEL_NAME;
}

function getCandidateGeminiModels() {
  const primary = getPrimaryGeminiModelName();
  const fallback = process.env.GEMINI_FALLBACK_MODEL_NAME?.trim();

  if (fallback && fallback !== primary) {
    return [primary, fallback];
  }

  return [primary];
}

function estimateGeminiCostUsd(model: string, usage: GeminiUsageSummary): number | null {
  if (usage.promptTokens === null && usage.completionTokens === null) {
    return null;
  }

  const normalized = model.toLowerCase();
  // 每百万 Token 的保守估算单价（USD），用于原型阶段单位经济模型监控
  let inputPerMillion = 0.1;
  let outputPerMillion = 0.4;

  if (normalized.includes("pro") || normalized.includes("carbon")) {
    inputPerMillion = 1.25;
    outputPerMillion = 5.0;
  } else if (normalized.includes("neon")) {
    inputPerMillion = 0.5;
    outputPerMillion = 2.0;
  } else if (normalized.includes("flash") && !normalized.includes("lite")) {
    inputPerMillion = 0.3;
    outputPerMillion = 2.5;
  }

  const promptCost = ((usage.promptTokens ?? 0) / 1_000_000) * inputPerMillion;
  const outputCost = ((usage.completionTokens ?? 0) / 1_000_000) * outputPerMillion;

  return Number((promptCost + outputCost).toFixed(6));
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetriableStatus(status: number) {
  return status === 408 || status === 429 || status >= 500;
}

function isSchemaUnsupportedError(status: number, message?: string) {
  if (status !== 400 || !message) {
    return false;
  }

  return /responseschema|response_schema|schema/i.test(message);
}

function getRetryDelayMs(response: Response, attempt: number) {
  const retryAfter = response.headers.get("retry-after");

  if (retryAfter) {
    const retryAfterSeconds = Number(retryAfter);

    if (Number.isFinite(retryAfterSeconds) && retryAfterSeconds >= 0) {
      return retryAfterSeconds * 1000;
    }
  }

  return getGeminiRetryBaseDelayMs() * 2 ** attempt;
}

export type GeminiCompletionOptions = {
  responseSchema?: Record<string, unknown> | null;
  temperature?: number;
};

function buildGeminiRequestBody(
  messages: ChatMessage[],
  responseSchema: Record<string, unknown> | null,
  temperature: number,
) {
  const systemTexts = messages
    .filter((message) => message.role === "system")
    .map((message) => message.content.trim())
    .filter(Boolean);
  const contents = messages
    .filter((message) => message.role === "user")
    .map((message) => ({
      role: "user",
      parts: [{ text: message.content }],
    }));

  return {
    ...(systemTexts.length > 0
      ? {
          systemInstruction: {
            parts: [{ text: systemTexts.join("\n\n") }],
          },
        }
      : {}),
    contents,
    generationConfig: {
      temperature,
      responseMimeType: "application/json",
      ...(responseSchema ? { responseSchema } : {}),
    },
  };
}

async function fetchGeminiContent({
  apiKey,
  messages,
  model,
  responseSchema,
  temperature,
}: {
  apiKey: string;
  messages: ChatMessage[];
  model: string;
  responseSchema: Record<string, unknown> | null;
  temperature: number;
}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), getGeminiTimeoutMs());

  try {
    return await fetch(getGeminiEndpoint(model), {
      body: JSON.stringify(
        buildGeminiRequestBody(messages, responseSchema, temperature),
      ),
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      method: "POST",
      signal: controller.signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("Gemini API request timed out");
    }

    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

function extractGeminiText(payload: GeminiGenerateContentResponse) {
  const parts = payload.candidates?.[0]?.content?.parts ?? [];
  const text = parts
    .filter((part) => typeof part.text === "string" && !part.thought)
    .map((part) => part.text as string)
    .join("");

  if (text.trim()) {
    return text;
  }

  const blockReason = payload.promptFeedback?.blockReason;
  if (blockReason) {
    throw new Error(`Gemini API blocked the prompt (${blockReason})`);
  }

  const finishReason = payload.candidates?.[0]?.finishReason;
  if (finishReason) {
    throw new Error(`Gemini API returned empty content (${finishReason})`);
  }

  throw new Error("Gemini API returned an empty message");
}

function extractUsageSummary(payload: GeminiGenerateContentResponse): GeminiUsageSummary {
  const metadata = payload.usageMetadata;
  const promptTokens =
    typeof metadata?.promptTokenCount === "number" ? metadata.promptTokenCount : null;
  const completionTokens =
    typeof metadata?.candidatesTokenCount === "number"
      ? metadata.candidatesTokenCount
      : null;
  const totalTokens =
    typeof metadata?.totalTokenCount === "number"
      ? metadata.totalTokenCount
      : promptTokens !== null || completionTokens !== null
        ? (promptTokens ?? 0) + (completionTokens ?? 0)
        : null;

  return {
    completionTokens,
    promptTokens,
    totalTokens,
  };
}

async function runSingleGeminiModel({
  apiKey,
  messages,
  model,
  options,
}: {
  apiKey: string;
  messages: ChatMessage[];
  model: string;
  options?: GeminiCompletionOptions;
}): Promise<GeminiCompletionResult> {
  const maxRetries = getGeminiMaxRetries();
  const configuredSchema =
    options?.responseSchema === undefined
      ? WRITING_REPORT_RESPONSE_SCHEMA
      : options.responseSchema;
  const temperature = options?.temperature ?? 0.2;
  let activeSchema: Record<string, unknown> | null = configuredSchema;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    let response: Response;

    try {
      response = await fetchGeminiContent({
        apiKey,
        messages,
        model,
        responseSchema: activeSchema,
        temperature,
      });
    } catch (error) {
      if (attempt < maxRetries) {
        await sleep(getGeminiRetryBaseDelayMs() * 2 ** attempt);
        continue;
      }

      throw error;
    }

    const payload = (await response
      .json()
      .catch(() => ({}))) as GeminiGenerateContentResponse;

    if (!response.ok) {
      if (
        activeSchema &&
        isSchemaUnsupportedError(response.status, payload.error?.message)
      ) {
        activeSchema = null;
        attempt -= 1;
        continue;
      }

      if (attempt < maxRetries && isRetriableStatus(response.status)) {
        await sleep(getRetryDelayMs(response, attempt));
        continue;
      }

      throw new Error(payload.error?.message ?? `Gemini API request failed (${model})`);
    }

    const text = extractGeminiText(payload);
    const usage = extractUsageSummary(payload);

    return {
      estimatedCostUsd: estimateGeminiCostUsd(model, usage),
      model,
      text,
      usage,
    };
  }

  throw new Error(`Gemini API request failed (${model})`);
}

export async function createGeminiChatCompletion(
  messages: ChatMessage[],
  options?: GeminiCompletionOptions,
): Promise<GeminiCompletionResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured");
  }

  const models = getCandidateGeminiModels();
  let lastError: unknown;

  for (const model of models) {
    try {
      return await runSingleGeminiModel({ apiKey, messages, model, options });
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Gemini API request failed");
}
