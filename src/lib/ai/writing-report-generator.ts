import "server-only";

import type { UserProfile } from "@/lib/auth";
import {
  createGeminiChatCompletion,
  type GeminiUsageSummary,
} from "@/lib/ai/gemini-client";
import { buildWritingCoachPrompt } from "@/lib/ai/writing-coach-prompt";
import {
  parseWritingReportJson,
  type WritingReportJson,
} from "@/lib/ai/writing-report-schema";

export class WritingReportParseError extends Error {
  constructor(message = "Writing report JSON could not be parsed") {
    super(message);
    this.name = "WritingReportParseError";
  }
}

export type GeneratedWritingReportResult = {
  reportJson: WritingReportJson;
  model: string;
  usage: GeminiUsageSummary;
  estimatedCostUsd: number | null;
};

export async function generateWritingReport({
  userProfile,
  questionPrompt,
  essayText,
  targetBand,
  wordCount,
  previousWeaknessSummary,
  coachMemoryContext,
}: {
  userProfile: UserProfile;
  questionPrompt: string;
  essayText: string;
  targetBand: number;
  wordCount: number;
  previousWeaknessSummary?: string;
  coachMemoryContext?: string;
}): Promise<GeneratedWritingReportResult> {
  const { systemPrompt, userPrompt } = buildWritingCoachPrompt({
    coachMemoryContext,
    essayText,
    previousWeaknessSummary,
    questionPrompt,
    targetBand,
    userProfile,
    wordCount,
  });

  const messages = [
    { role: "system" as const, content: systemPrompt },
    { role: "user" as const, content: userPrompt },
  ];
  const completion = await createGeminiChatCompletion(messages);

  try {
    return {
      estimatedCostUsd: completion.estimatedCostUsd,
      model: completion.model,
      reportJson: parseWritingReportJson(completion.text),
      usage: completion.usage,
    };
  } catch (error) {
    throw new WritingReportParseError(
      error instanceof Error ? error.message : undefined,
    );
  }
}
