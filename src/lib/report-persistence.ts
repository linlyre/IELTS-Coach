import type { SupabaseClient } from "@supabase/supabase-js";

import type { WritingReportJson } from "@/lib/ai/writing-report-schema";
import { isValidTargetBandOption } from "@/lib/profile-options";
import { normalizeCriterionName, normalizeWeaknessTag } from "@/lib/weakness-taxonomy";

function buildPreviewRows({
  reportJson,
}: {
  reportJson: WritingReportJson;
}) {
  return [
    ...reportJson.improvement_preview.red_sentences.map((item, index) => ({
      ai_response: item.ai_answer,
      category: normalizeCriterionName(item.category),
      explanation: item.explanation,
      issue: item.issue_type,
      item_type: "red_sentence",
      original_text: item.original,
      sort_order: index,
    })),
    ...reportJson.improvement_preview.yellow_sentences.map((item, index) => ({
      ai_response: item.ai_improvement,
      category: normalizeCriterionName(item.category),
      issue: item.issue_type,
      item_type: "yellow_sentence",
      original_text: item.original,
      practice_tip: item.practice_tip,
      sort_order: index,
      why_it_works: item.why_it_works,
    })),
    ...reportJson.improvement_preview.criteria_advice.map((item, index) => ({
      category: normalizeCriterionName(item.category),
      evaluation: item.evaluation,
      evidence: item.evidence,
      item_type: "criteria_advice",
      next_step: item.next_step,
      sort_order: index,
    })),
  ];
}

/**
 * 按雅思官方进位规则校准四维总分：
 * 小数部分 0.25 进为 0.5，0.75 进为下一个整数。
 */
export function roundToIeltsBand(average: number): number {
  const clamped = Math.max(0, Math.min(9, average));
  return Math.round(clamped * 2) / 2;
}

export function calibrateDiagnosticBand(
  criteria: WritingReportJson["criteria"],
  rawBand: number,
  wordCount: number,
): number {
  const average =
    (criteria.task_response.score +
      criteria.coherence_cohesion.score +
      criteria.lexical_resource.score +
      criteria.grammar_range_accuracy.score) /
    4;
  const expectedBand = roundToIeltsBand(average);

  if (wordCount < 150) {
    return roundToIeltsBand(Math.min(rawBand, expectedBand));
  }

  if (Math.abs(rawBand - expectedBand) > 0.5) {
    return expectedBand;
  }

  return roundToIeltsBand(rawBand);
}

export function normalizeReportJson({
  essayText,
  reportJson,
  targetBand,
  wordCount,
}: {
  essayText: string;
  reportJson: WritingReportJson;
  targetBand: number;
  wordCount: number;
}): WritingReportJson {
  const normalizedBiggestGap = normalizeCriterionName(reportJson.biggest_gap);
  const calibratedBand = calibrateDiagnosticBand(
    reportJson.criteria,
    reportJson.diagnostic_band,
    wordCount,
  );
  const normalizedTags = reportJson.weakness_tags.map((item) => {
    const category = normalizeCriterionName(item.category);
    return {
      ...item,
      category,
      tag: normalizeWeaknessTag(item.tag, category),
    };
  });

  return {
    ...reportJson,
    biggest_gap: normalizedBiggestGap,
    diagnostic_band: calibratedBand,
    improvement_preview: {
      ...reportJson.improvement_preview,
      criteria_advice: reportJson.improvement_preview.criteria_advice.map((item) => ({
        ...item,
        category: normalizeCriterionName(item.category),
      })),
      original_essay: essayText,
      red_sentences: reportJson.improvement_preview.red_sentences.map((item) => ({
        ...item,
        category: normalizeCriterionName(item.category),
      })),
      yellow_sentences: reportJson.improvement_preview.yellow_sentences.map((item) => ({
        ...item,
        category: normalizeCriterionName(item.category),
      })),
    },
    reflection_questions: reportJson.reflection_questions.slice(0, 3),
    target_band: isValidTargetBandOption(targetBand)
      ? targetBand
      : reportJson.target_band,
    training_plan: reportJson.training_plan.slice(0, 3).map((item) => ({
      ...item,
      focus_area: normalizeCriterionName(item.focus_area),
    })),
    weakness_tags: normalizedTags,
    word_count: wordCount,
  };
}

export async function saveCompletedReportAtomic({
  reportId,
  reportJson,
  supabase,
}: {
  reportId: string;
  reportJson: WritingReportJson;
  supabase: SupabaseClient;
}) {
  const { error } = await supabase.rpc("save_completed_writing_report", {
    p_ai_json: reportJson,
    p_biggest_gap: reportJson.biggest_gap,
    p_coach_summary: reportJson.coach_summary,
    p_criteria: reportJson.criteria,
    p_diagnostic_band: reportJson.diagnostic_band,
    p_drill_tasks: reportJson.training_plan,
    p_next_practice_suggestion: reportJson.next_practice_suggestion,
    p_preview_items: buildPreviewRows({ reportJson }),
    p_priority_fix: reportJson.priority_fix,
    p_reflection_questions: reportJson.reflection_questions,
    p_report_id: reportId,
    p_target_band: reportJson.target_band,
    p_weakness_tags: reportJson.weakness_tags,
    p_word_count: reportJson.word_count,
  });

  return error;
}
