import { z } from "zod";

import { isValidTargetBandOption } from "@/lib/profile-options";

function coerceNumber(value: unknown) {
  if (typeof value !== "string") {
    return value;
  }

  const parsed = Number(value.trim());

  return Number.isFinite(parsed) ? parsed : value;
}

function extractJsonObject(rawContent: string) {
  const withoutFence = rawContent
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const firstBrace = withoutFence.indexOf("{");
  const lastBrace = withoutFence.lastIndexOf("}");

  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return withoutFence.slice(firstBrace, lastBrace + 1);
  }

  return withoutFence;
}

const numberSchema = z.preprocess(coerceNumber, z.number());
const bandScoreSchema = z.preprocess(
  coerceNumber,
  z
    .number()
    .min(0)
    .max(9)
    .transform((value) => Math.round(value * 2) / 2),
);
const nonEmptyStringSchema = z.string().trim().min(1);

const criterionSchema = z.object({
  score: bandScoreSchema,
  comment: nonEmptyStringSchema,
});

export const rubricAuditSchema = z.object({
  question_type: nonEmptyStringSchema,
  prompt_parts: z.array(nonEmptyStringSchema).min(1),
  coverage_verdict: z.enum(["full", "partial", "off_topic"]),
  position_consistency: z.enum([
    "clear_throughout",
    "mostly_clear",
    "unclear_or_shifting",
  ]),
  error_density: z.enum([
    "rare",
    "occasional",
    "frequent_non_impeding",
    "frequent_impeding",
  ]),
  gating_caps_triggered: z.array(z.string().trim()),
});

export const writingReportSchema = z.object({
  rubric_audit: rubricAuditSchema.optional(),
  coach_summary: nonEmptyStringSchema,
  diagnostic_band: bandScoreSchema,
  target_band: numberSchema.refine((value) => isValidTargetBandOption(value), {
    message: "target_band must be one of 5.5, 6.0, 6.5, 7.0, 7.5, 8.0, 8.5",
  }),
  word_count: z.preprocess(coerceNumber, z.number().int().min(0)),
  biggest_gap: nonEmptyStringSchema,
  priority_fix: nonEmptyStringSchema,
  next_practice_suggestion: nonEmptyStringSchema,
  criteria: z.object({
    task_response: criterionSchema,
    coherence_cohesion: criterionSchema,
    lexical_resource: criterionSchema,
    grammar_range_accuracy: criterionSchema,
  }),
  weakness_tags: z
    .array(
      z.object({
        category: nonEmptyStringSchema,
        tag: nonEmptyStringSchema,
        severity: z.enum(["low", "medium", "high"]),
        explanation: nonEmptyStringSchema,
        evidence: nonEmptyStringSchema,
      }),
    )
    .min(1),
  improvement_preview: z.object({
    original_essay: z.string().optional(),
    red_sentences: z.array(
      z.object({
        original: nonEmptyStringSchema,
        ai_answer: nonEmptyStringSchema,
        issue_type: nonEmptyStringSchema,
        category: nonEmptyStringSchema,
        explanation: nonEmptyStringSchema,
      }),
    ),
    yellow_sentences: z.array(
      z.object({
        original: nonEmptyStringSchema,
        ai_improvement: nonEmptyStringSchema,
        issue_type: nonEmptyStringSchema,
        category: nonEmptyStringSchema,
        why_it_works: nonEmptyStringSchema,
        practice_tip: nonEmptyStringSchema,
      }),
    ),
    criteria_advice: z
      .array(
        z.object({
          category: nonEmptyStringSchema,
          evaluation: nonEmptyStringSchema,
          evidence: nonEmptyStringSchema,
          next_step: nonEmptyStringSchema,
        }),
      )
      .min(1),
  }),
  reflection_questions: z.array(nonEmptyStringSchema).min(1).max(4),
  training_plan: z
    .array(
      z.object({
        title: nonEmptyStringSchema,
        description: nonEmptyStringSchema,
        estimated_minutes: z.preprocess(
          coerceNumber,
          z.number().transform((value) => Math.max(1, Math.round(value))),
        ),
        focus_area: nonEmptyStringSchema,
      }),
    )
    .min(1)
    .max(4),
  coach_memory: z.object({
    weakness_pattern: nonEmptyStringSchema,
    suggested_strategy: nonEmptyStringSchema,
  }),
  disclaimer: nonEmptyStringSchema,
});

export type WritingReportJson = z.infer<typeof writingReportSchema>;

export function parseWritingReportJson(rawContent: string) {
  const parsed = JSON.parse(extractJsonObject(rawContent));
  return writingReportSchema.parse(parsed);
}
