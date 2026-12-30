import type { SupabaseClient } from "@supabase/supabase-js";

import type { WritingReportJson } from "@/lib/ai/writing-report-schema";
import { findGroundedExcerptInEssay } from "@/lib/highlight-matcher";
import { isValidTargetBandOption } from "@/lib/profile-options";
import {
  normalizeCriterionName,
  normalizeWeaknessTag,
  type CanonicalCriterion,
} from "@/lib/weakness-taxonomy";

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

/**
 * 严格按雅思官方等权四维均值计算总分，杜绝四维分与总分自相矛盾；
 * 仅在极端欠字数（< 150 词）时允许取更保守分。
 */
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

  return expectedBand;
}

const BIGGEST_GAP_PRIORITY: CanonicalCriterion[] = [
  "Task Response",
  "Grammar Range & Accuracy",
  "Lexical Resource",
  "Coherence & Cohesion",
];

/**
 * 校验 biggest_gap 与四维分是否一致：
 * 若模型声明的最大短板分数高于最低分维度 0.5 分以上，自动修正为最低分维度。
 */
export function resolveConsistentBiggestGap(
  criteria: WritingReportJson["criteria"],
  rawBiggestGap: string,
): CanonicalCriterion {
  const scores: Record<CanonicalCriterion, number> = {
    "Coherence & Cohesion": criteria.coherence_cohesion.score,
    "Grammar Range & Accuracy": criteria.grammar_range_accuracy.score,
    "Lexical Resource": criteria.lexical_resource.score,
    "Task Response": criteria.task_response.score,
  };
  const normalizedGap = normalizeCriterionName(rawBiggestGap);
  const minScore = Math.min(...Object.values(scores));

  if (scores[normalizedGap] <= minScore + 0.5) {
    return normalizedGap;
  }

  return (
    BIGGEST_GAP_PRIORITY.find((criterion) => scores[criterion] === minScore) ??
    normalizedGap
  );
}

export type QuoteGroundingStats = {
  total: number;
  matched: number;
  unmatched: number;
  groundingRate: number;
};

/**
 * 统计原始 AI 输出中红黄句原句引用在学生作文里的真实锚定命中率（供评测脚本使用）。
 */
export function computeQuoteGroundingStats(
  essayText: string,
  reportJson: WritingReportJson,
): QuoteGroundingStats {
  const allQuotes = [
    ...reportJson.improvement_preview.red_sentences.map((item) => item.original),
    ...reportJson.improvement_preview.yellow_sentences.map((item) => item.original),
  ];
  const total = allQuotes.length;
  if (total === 0) {
    return { groundingRate: 1, matched: 0, total: 0, unmatched: 0 };
  }

  let matched = 0;
  for (const quote of allQuotes) {
    if (findGroundedExcerptInEssay(essayText, quote) !== null) {
      matched += 1;
    }
  }

  const unmatched = total - matched;
  return {
    groundingRate: Number((matched / total).toFixed(4)),
    matched,
    total,
    unmatched,
  };
}

function groundAndDedupeSentences<T extends { original: string; category: string }>(
  essayText: string,
  items: T[],
  seenNormalized: Set<string>,
): T[] {
  const result: T[] = [];

  for (const item of items) {
    const excerpt = findGroundedExcerptInEssay(essayText, item.original);
    if (!excerpt) {
      continue;
    }

    const dedupeKey = excerpt.toLowerCase().replace(/\s+/g, " ").trim();
    if (seenNormalized.has(dedupeKey)) {
      continue;
    }
    seenNormalized.add(dedupeKey);

    result.push({
      ...item,
      category: normalizeCriterionName(item.category),
      original: excerpt,
    });
  }

  return result;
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
  const normalizedBiggestGap = resolveConsistentBiggestGap(
    reportJson.criteria,
    reportJson.biggest_gap,
  );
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

  const seenNormalized = new Set<string>();
  const groundedRedSentences = groundAndDedupeSentences(
    essayText,
    reportJson.improvement_preview.red_sentences,
    seenNormalized,
  );
  const groundedYellowSentences = groundAndDedupeSentences(
    essayText,
    reportJson.improvement_preview.yellow_sentences,
    seenNormalized,
  );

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
      red_sentences: groundedRedSentences,
      yellow_sentences: groundedYellowSentences,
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
