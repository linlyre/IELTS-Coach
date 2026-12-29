import "server-only";

import type { UserProfile } from "@/lib/auth";
import { createGeminiChatCompletion } from "@/lib/ai/gemini-client";
import { createMimoChatCompletion } from "@/lib/ai/mimo-client";
import { buildWritingCoachPrompt } from "@/lib/ai/writing-coach-prompt";
import {
  parseWritingReportJson,
  type WritingReportJson,
} from "@/lib/ai/writing-report-schema";

type AiProvider = "gemini" | "mimo";

function resolveAiProvider(): AiProvider {
  const configured = process.env.AI_PROVIDER?.trim().toLowerCase();

  if (configured === "gemini") {
    return "gemini";
  }

  if (configured === "mimo") {
    return "mimo";
  }

  if (process.env.GEMINI_API_KEY?.trim()) {
    return "gemini";
  }

  if (process.env.MIMO_API_KEY?.trim()) {
    return "mimo";
  }

  throw new Error(
    "No AI provider API key is configured (set GEMINI_API_KEY or MIMO_API_KEY)",
  );
}

export class WritingReportParseError extends Error {
  constructor(message = "Writing report JSON could not be parsed") {
    super(message);
    this.name = "WritingReportParseError";
  }
}

export async function generateWritingReport({
  userProfile,
  questionPrompt,
  essayText,
  targetBand,
  previousWeaknessSummary,
}: {
  userProfile: UserProfile;
  questionPrompt: string;
  essayText: string;
  targetBand: number;
  previousWeaknessSummary?: string;
}): Promise<WritingReportJson> {
  const { systemPrompt, userPrompt } = buildWritingCoachPrompt({
    userProfile,
    questionPrompt,
    essayText,
    targetBand,
    previousWeaknessSummary,
  });

  const messages = [
    { role: "system" as const, content: systemPrompt },
    { role: "user" as const, content: userPrompt },
  ];
  const provider = resolveAiProvider();
  const rawContent =
    provider === "gemini"
      ? await createGeminiChatCompletion(messages)
      : await createMimoChatCompletion(messages);

  try {
    return parseWritingReportJson(rawContent);
  } catch (error) {
    throw new WritingReportParseError(
      error instanceof Error ? error.message : undefined,
    );
  }
}
