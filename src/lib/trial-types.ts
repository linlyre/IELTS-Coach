import type { WritingReportJson } from "@/lib/ai/writing-report-schema";

export const TRIAL_STORAGE_KEY = "ielts-coach.trial-report.v1";

export type TrialReportPayload = {
  claimToken?: string;
  createdAt: string;
  essayText: string;
  prompt: string;
  reportJson: WritingReportJson;
  targetBand: number;
  topicType: string;
  wordCount: number;
};
