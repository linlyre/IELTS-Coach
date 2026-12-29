import "server-only";

type ChatMessage = {
  role: "system" | "user";
  content: string;
};

type GeminiPart = {
  text?: string;
  thought?: boolean;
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
  error?: {
    message?: string;
  };
};

const DEFAULT_GEMINI_API_BASE_URL = "https://generativelanguage.googleapis.com/v1beta";
const DEFAULT_GEMINI_MODEL_NAME = "gemini-3.5-flash-lite";
const DEFAULT_GEMINI_TIMEOUT_MS = 120_000;
const DEFAULT_GEMINI_MAX_RETRIES = 2;
const DEFAULT_GEMINI_RETRY_BASE_DELAY_MS = 800;

function getGeminiEndpoint(model: string) {
  const baseUrl = (
    process.env.GEMINI_API_BASE_URL?.trim() || DEFAULT_GEMINI_API_BASE_URL
  ).replace(/\/+$/, "");

  return `${baseUrl}/models/${encodeURIComponent(model)}:generateContent`;
}

function getPositiveNumber(names: string[], fallback: number) {
  for (const name of names) {
    const raw = process.env[name];
    if (raw === undefined || raw.trim() === "") {
      continue;
    }

    const value = Number(raw);
    if (Number.isFinite(value) && value > 0) {
      return value;
    }
  }

  return fallback;
}

function getNonNegativeInteger(names: string[], fallback: number) {
  for (const name of names) {
    const raw = process.env[name];
    if (raw === undefined || raw.trim() === "") {
      continue;
    }

    const value = Number(raw);
    if (Number.isInteger(value) && value >= 0) {
      return value;
    }
  }

  return fallback;
}

function getGeminiTimeoutMs() {
  return getPositiveNumber(
    ["GEMINI_TIMEOUT_MS", "MIMO_TIMEOUT_MS"],
    DEFAULT_GEMINI_TIMEOUT_MS,
  );
}

function getGeminiMaxRetries() {
  return getNonNegativeInteger(
    ["GEMINI_MAX_RETRIES", "MIMO_MAX_RETRIES"],
    DEFAULT_GEMINI_MAX_RETRIES,
  );
}

function getGeminiRetryBaseDelayMs() {
  return getPositiveNumber(
    ["GEMINI_RETRY_BASE_DELAY_MS", "MIMO_RETRY_BASE_DELAY_MS"],
    DEFAULT_GEMINI_RETRY_BASE_DELAY_MS,
  );
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetriableStatus(status: number) {
  return status === 408 || status === 429 || status >= 500;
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

function buildGeminiRequestBody(messages: ChatMessage[]) {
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
      temperature: 0.2,
      responseMimeType: "application/json",
    },
  };
}

async function fetchGeminiContent({
  apiKey,
  messages,
  model,
}: {
  apiKey: string;
  messages: ChatMessage[];
  model: string;
}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), getGeminiTimeoutMs());

  try {
    return await fetch(getGeminiEndpoint(model), {
      body: JSON.stringify(buildGeminiRequestBody(messages)),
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

export async function createGeminiChatCompletion(messages: ChatMessage[]) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL_NAME?.trim() || DEFAULT_GEMINI_MODEL_NAME;

  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured");
  }

  const maxRetries = getGeminiMaxRetries();

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    let response: Response;

    try {
      response = await fetchGeminiContent({
        apiKey,
        messages,
        model,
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
      if (attempt < maxRetries && isRetriableStatus(response.status)) {
        await sleep(getRetryDelayMs(response, attempt));
        continue;
      }

      throw new Error(payload.error?.message ?? "Gemini API request failed");
    }

    return extractGeminiText(payload);
  }

  throw new Error("Gemini API request failed");
}
