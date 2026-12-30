import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { UserProfile } from "@/lib/auth";
import { getPrimaryGeminiModelName } from "@/lib/ai/gemini-client";
import {
  assertUserCanGenerateReport,
  ReportQueueError,
  ReportRateLimitError,
} from "@/lib/ai/report-generation-guard";
import {
  generateWritingReport,
  WritingReportParseError,
} from "@/lib/ai/writing-report-generator";
import { recordReportEvent } from "@/lib/monitoring";
import {
  normalizeReportJson,
  saveCompletedReportAtomic,
} from "@/lib/report-persistence";
import { sanitizeErrorMessage } from "@/lib/safe-error";

export type ReportRouteSource = "api" | "regenerate" | "server_action";

export const PENDING_REPORT_TIMEOUT_MS = 150_000;
export const PENDING_REPORT_TIMEOUT_MESSAGE =
  "报告生成超时，请点击下方按钮重新生成。";

export function isPendingReportTimedOut(
  updatedAt: string | null | undefined,
): boolean {
  if (!updatedAt) {
    return false;
  }

  const updatedAtMs = new Date(updatedAt).getTime();
  if (!Number.isFinite(updatedAtMs)) {
    return false;
  }

  return Date.now() - updatedAtMs >= PENDING_REPORT_TIMEOUT_MS;
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string) {
  return UUID_PATTERN.test(value.trim());
}

export function normalizeIdempotencyKey(raw: unknown): string | null {
  if (typeof raw !== "string") {
    return null;
  }

  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 128) {
    return null;
  }

  return trimmed;
}

async function fetchCoachContext({
  excludeReportId,
  parentEssayId,
  supabase,
  userId,
}: {
  excludeReportId?: string;
  parentEssayId?: string | null;
  supabase: SupabaseClient;
  userId: string;
}) {
  let weaknessQuery = supabase
    .from("weakness_tags")
    .select("category,tag,severity")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(8);

  let reportsQuery = supabase
    .from("writing_reports")
    .select("id,diagnostic_band,biggest_gap,ai_json,created_at")
    .eq("user_id", userId)
    .eq("status", "completed")
    .order("created_at", { ascending: false })
    .limit(3);

  if (excludeReportId) {
    weaknessQuery = weaknessQuery.neq("report_id", excludeReportId);
    reportsQuery = reportsQuery.neq("id", excludeReportId);
  }

  const [{ data: weaknessRows }, { data: recentReports }] = await Promise.all([
    weaknessQuery,
    reportsQuery,
  ]);

  const previousWeaknessSummary = weaknessRows?.length
    ? weaknessRows
        .map((item) => `${item.category}: ${item.tag} (${item.severity})`)
        .join("; ")
    : undefined;

  const recentReportList = (recentReports ?? []) as Array<{
    id: string;
    diagnostic_band: number | null;
    biggest_gap: string | null;
    ai_json: {
      coach_memory?: {
        weakness_pattern?: string;
        suggested_strategy?: string;
      };
    } | null;
  }>;

  const reportIds = recentReportList.map((item) => item.id);
  const { data: recentReflections } =
    reportIds.length > 0
      ? await supabase
          .from("reflection_notes")
          .select("note,updated_at")
          .eq("user_id", userId)
          .in("report_id", reportIds)
          .eq("completed", true)
          .order("updated_at", { ascending: false })
          .limit(2)
      : { data: [] };

  const memoryLines: string[] = [];

  for (const report of recentReportList) {
    const pattern = report.ai_json?.coach_memory?.weakness_pattern?.trim();
    const strategy = report.ai_json?.coach_memory?.suggested_strategy?.trim();
    if (pattern || strategy) {
      memoryLines.push(
        `- 过往报告（Band ${report.diagnostic_band ?? "-"} / 短板：${report.biggest_gap ?? "-"}）：弱项模式「${pattern || "未记录"}」，建议策略「${strategy || "未记录"}」`,
      );
    }
  }

  const reflectionNotes = (recentReflections ?? [])
    .map((item) => (typeof item.note === "string" ? item.note.trim() : ""))
    .filter(Boolean);

  if (reflectionNotes.length > 0) {
    memoryLines.push(
      `- 学生近期自省笔记：${reflectionNotes.map((note) => `「${note.slice(0, 160)}」`).join("；")}`,
    );
  }

  if (parentEssayId && isValidUuid(parentEssayId)) {
    const { data: parentReport } = await supabase
      .from("writing_reports")
      .select("id,diagnostic_band,biggest_gap,priority_fix")
      .eq("essay_id", parentEssayId)
      .eq("user_id", userId)
      .eq("status", "completed")
      .maybeSingle();

    if (parentReport?.id) {
      const { data: parentPreviewItems } = await supabase
        .from("improvement_preview_items")
        .select("item_type,original_text,issue")
        .eq("report_id", parentReport.id)
        .in("item_type", ["red_sentence", "yellow_sentence"])
        .order("sort_order", { ascending: true })
        .limit(4);

      memoryLines.unshift(
        `【本次为 v2 复写修订版】上一版（v1）诊断分 Band ${parentReport.diagnostic_band ?? "-"}，最大短板 ${parentReport.biggest_gap ?? "-"}，优先改进项：${parentReport.priority_fix ?? "无"}。请在评价中客观检验学生是否已真正修正上一版问题。`,
      );

      for (const item of parentPreviewItems ?? []) {
        if (item.original_text) {
          memoryLines.push(
            `  - v1 ${item.item_type === "red_sentence" ? "标红错句" : "标黄可改进句"}（${item.issue ?? ""}）：${item.original_text}`,
          );
        }
      }
    }
  }

  return {
    coachMemoryContext: memoryLines.length > 0 ? memoryLines.join("\n") : undefined,
    previousWeaknessSummary,
  };
}

export async function submitEssayForAsyncAnalysis({
  essayText,
  idempotencyKey,
  parentEssayId,
  profile,
  questionPrompt,
  supabase,
  targetBand,
  topicType,
  userId,
  wordCount,
}: {
  essayText: string;
  idempotencyKey?: string | null;
  parentEssayId?: string | null;
  profile: UserProfile;
  questionPrompt: string;
  supabase: SupabaseClient;
  targetBand: number;
  topicType: string;
  userId: string;
  wordCount: number;
}): Promise<{
  essayId: string;
  parentEssayId: string | null;
  reportId: string;
  reused: boolean;
}> {
  if (idempotencyKey) {
    const { data: existingEssay } = await supabase
      .from("essays")
      .select("id,parent_essay_id")
      .eq("user_id", userId)
      .eq("idempotency_key", idempotencyKey)
      .maybeSingle();

    if (existingEssay?.id) {
      const { data: existingReport } = await supabase
        .from("writing_reports")
        .select("id")
        .eq("essay_id", existingEssay.id)
        .eq("user_id", userId)
        .maybeSingle();

      if (existingReport?.id) {
        return {
          essayId: existingEssay.id as string,
          parentEssayId: (existingEssay.parent_essay_id as string | null) ?? null,
          reportId: existingReport.id as string,
          reused: true,
        };
      }
    }
  }

  await assertUserCanGenerateReport({ supabase, userId });

  let verifiedParentEssayId: string | null = null;
  if (parentEssayId && isValidUuid(parentEssayId)) {
    const { data: parentEssay } = await supabase
      .from("essays")
      .select("id")
      .eq("id", parentEssayId)
      .eq("user_id", userId)
      .maybeSingle();

    if (parentEssay?.id) {
      verifiedParentEssayId = parentEssay.id as string;
    }
  }

  const { data: essay, error: essayError } = await supabase
    .from("essays")
    .insert({
      essay_text: essayText,
      idempotency_key: idempotencyKey || null,
      parent_essay_id: verifiedParentEssayId,
      profile_id: profile.id,
      prompt: questionPrompt,
      source: "user_submission",
      task_type: "task_2",
      topic_type: topicType || "Task 2 写作练习",
      user_id: userId,
      word_count: wordCount,
    })
    .select("id")
    .single();

  if (essayError || !essay?.id) {
    throw new Error("作文保存失败，请稍后重试。");
  }

  const essayId = essay.id as string;

  const { data: report, error: reportError } = await supabase
    .from("writing_reports")
    .insert({
      ai_json: {},
      error_message: null,
      essay_id: essayId,
      status: "pending",
      target_band: targetBand,
      user_id: userId,
      word_count: wordCount,
    })
    .select("id")
    .single();

  if (reportError || !report?.id) {
    await supabase.from("essays").delete().eq("id", essayId).eq("user_id", userId);
    throw new Error("报告初始化失败，请稍后重试。");
  }

  return {
    essayId,
    parentEssayId: verifiedParentEssayId,
    reportId: report.id as string,
    reused: false,
  };
}

export async function prepareRegenerateReport({
  reportId,
  supabase,
  userId,
  profile,
}: {
  reportId: string;
  supabase: SupabaseClient;
  userId: string;
  profile: UserProfile;
}): Promise<
  | {
      ok: true;
      essayText: string;
      parentEssayId: string | null;
      questionPrompt: string;
      targetBand: number;
      wordCount: number;
    }
  | {
      ok: false;
      status: number;
      error: string;
    }
> {
  if (!isValidUuid(reportId)) {
    return { error: "报告 ID 格式不正确。", ok: false, status: 400 };
  }

  const { data: report } = await supabase
    .from("writing_reports")
    .select(
      "id,status,target_band,updated_at,essays(id,prompt,essay_text,word_count,parent_essay_id)",
    )
    .eq("id", reportId)
    .eq("user_id", userId)
    .maybeSingle();

  if (!report) {
    return { error: "没有找到可重新生成的报告。", ok: false, status: 404 };
  }

  const row = report as unknown as {
    id: string;
    status: "pending" | "completed" | "failed";
    target_band: number | null;
    updated_at: string | null;
    essays:
      | {
          id: string;
          prompt: string;
          essay_text: string;
          word_count: number;
          parent_essay_id: string | null;
        }
      | Array<{
          id: string;
          prompt: string;
          essay_text: string;
          word_count: number;
          parent_essay_id: string | null;
        }>
      | null;
  };
  const essay = Array.isArray(row.essays) ? row.essays[0] : row.essays;

  if (!essay) {
    return { error: "没有找到关联作文。", ok: false, status: 404 };
  }

  if (row.status === "pending" && !isPendingReportTimedOut(row.updated_at)) {
    return { error: "该报告正在生成中，请稍候。", ok: false, status: 409 };
  }

  try {
    await assertUserCanGenerateReport({ supabase, userId });
  } catch (error) {
    if (error instanceof ReportRateLimitError || error instanceof ReportQueueError) {
      return { error: error.message, ok: false, status: 429 };
    }

    throw error;
  }

  const { error: updateError } = await supabase
    .from("writing_reports")
    .update({
      error_message: null,
      status: "pending",
    })
    .eq("id", reportId)
    .eq("user_id", userId);

  if (updateError) {
    return { error: "无法重置报告状态，请稍后重试。", ok: false, status: 500 };
  }

  return {
    essayText: essay.essay_text,
    ok: true,
    parentEssayId: essay.parent_essay_id,
    questionPrompt: essay.prompt,
    targetBand: row.target_band ?? Number(profile.target_band),
    wordCount: essay.word_count,
  };
}

export async function executeReportGenerationBackground({
  essayText,
  excludeReportIdFromMemory,
  parentEssayId,
  profile,
  questionPrompt,
  reportId,
  route,
  supabase,
  targetBand,
  userId,
  wordCount,
}: {
  essayText: string;
  excludeReportIdFromMemory?: string;
  parentEssayId?: string | null;
  profile: UserProfile;
  questionPrompt: string;
  reportId: string;
  route: ReportRouteSource;
  supabase: SupabaseClient;
  targetBand: number;
  userId: string;
  wordCount: number;
}) {
  const startedAt = Date.now();
  const initialModel = getPrimaryGeminiModelName();

  const { data: usageLog } = await supabase
    .from("ai_usage_logs")
    .insert({
      model: initialModel,
      provider: "gemini",
      report_id: reportId,
      route,
      status: "started",
      user_id: userId,
    })
    .select("id")
    .single();

  const usageLogId = usageLog?.id as string | undefined;

  try {
    const { coachMemoryContext, previousWeaknessSummary } = await fetchCoachContext({
      excludeReportId: excludeReportIdFromMemory,
      parentEssayId,
      supabase,
      userId,
    });

    const generated = await generateWritingReport({
      coachMemoryContext,
      essayText,
      previousWeaknessSummary,
      questionPrompt,
      targetBand,
      userProfile: profile,
      wordCount,
    });

    const normalizedReport = normalizeReportJson({
      essayText,
      reportJson: generated.reportJson,
      targetBand,
      wordCount,
    });

    const saveError = await saveCompletedReportAtomic({
      reportId,
      reportJson: normalizedReport,
      supabase,
    });

    if (saveError) {
      throw saveError;
    }

    const durationMs = Date.now() - startedAt;

    if (usageLogId) {
      await supabase
        .from("ai_usage_logs")
        .update({
          completion_tokens: generated.usage.completionTokens,
          estimated_cost_usd: generated.estimatedCostUsd,
          latency_ms: durationMs,
          model: generated.model,
          prompt_tokens: generated.usage.promptTokens,
          status: "completed",
          total_tokens: generated.usage.totalTokens,
        })
        .eq("id", usageLogId)
        .eq("user_id", userId);
    }

    recordReportEvent("report_generation_completed", {
      completionTokens: generated.usage.completionTokens,
      durationMs,
      estimatedCostUsd: generated.estimatedCostUsd,
      model: generated.model,
      promptTokens: generated.usage.promptTokens,
      provider: "gemini",
      reportId,
      route,
    });
  } catch (error) {
    const durationMs = Date.now() - startedAt;
    const isParseError = error instanceof WritingReportParseError;
    const isStorageError =
      Boolean(error) &&
      typeof error === "object" &&
      "code" in (error as Record<string, unknown>);
    const reason = isParseError ? "parse" : isStorageError ? "storage" : "gemini";
    const safeError = sanitizeErrorMessage(error, "report generation failed");

    await supabase
      .from("writing_reports")
      .update({
        error_message: safeError,
        status: "failed",
      })
      .eq("id", reportId)
      .eq("user_id", userId);

    if (usageLogId) {
      await supabase
        .from("ai_usage_logs")
        .update({
          error_reason: safeError,
          latency_ms: durationMs,
          status: "failed",
        })
        .eq("id", usageLogId)
        .eq("user_id", userId);
    }

    recordReportEvent("report_generation_failed", {
      durationMs,
      provider: "gemini",
      reason,
      reportId,
      route,
    });
  }
}
