import { NextResponse } from "next/server";

import { evaluateDrillRewrite } from "@/lib/ai/drill-evaluator";
import {
  assertUserCanEvaluateDrill,
  ReportRateLimitError,
} from "@/lib/ai/report-generation-guard";
import { syncEssayStatusForReport } from "@/lib/essay-progress";
import { sanitizeErrorMessage } from "@/lib/safe-error";
import { createClient } from "@/lib/supabase/server";
import { isValidUuid } from "@/lib/writing-coach-service";

type EvaluateRouteProps = {
  params: Promise<{ id: string }>;
};

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function errorResponse(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(request: Request, { params }: EvaluateRouteProps) {
  const { id } = await params;

  if (!isValidUuid(id)) {
    return errorResponse("训练任务 ID 格式不正确。", 400);
  }

  const supabase = await createClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;

  if (claimsError || !userId) {
    return errorResponse("请先登录后再提交改写训练。", 401);
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return errorResponse("请求格式不正确。", 400);
  }

  const payload = body as {
    originalSentence?: unknown;
    userRewrite?: unknown;
    issueHint?: unknown;
  };
  const originalSentence =
    typeof payload.originalSentence === "string"
      ? payload.originalSentence.trim()
      : "";
  const userRewrite =
    typeof payload.userRewrite === "string" ? payload.userRewrite.trim() : "";
  const issueHint =
    typeof payload.issueHint === "string" ? payload.issueHint.trim() : undefined;

  if (!originalSentence || originalSentence.length > 1500) {
    return errorResponse("原句内容无效。", 400);
  }

  if (!userRewrite) {
    return errorResponse("请先输入你的英文改写句。", 400);
  }

  if (userRewrite.length > 1500) {
    return errorResponse("改写句过长，请控制在 1500 字符以内。", 400);
  }

  if (!/[A-Za-z]{2,}/.test(userRewrite)) {
    return errorResponse("请用英文提交改写练习。", 400);
  }

  const { data: drill, error: drillError } = await supabase
    .from("drill_tasks")
    .select("id,report_id,title,description,focus_area,status")
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();

  if (drillError || !drill) {
    return errorResponse("未找到该训练任务。", 404);
  }

  try {
    await assertUserCanEvaluateDrill({ supabase, userId });
  } catch (error) {
    if (error instanceof ReportRateLimitError) {
      return errorResponse(error.message, 429);
    }

    return errorResponse("判分服务限流检查失败，请稍后重试。", 500);
  }

  const startedAt = Date.now();

  try {
    const result = await evaluateDrillRewrite({
      focusArea: drill.focus_area as string,
      issueHint,
      originalSentence,
      taskDescription: drill.description as string,
      taskTitle: drill.title as string,
      userRewrite,
    });

    const nextStatus = result.evaluation.passed ? "completed" : (drill.status as string);
    const aiFeedback = {
      ...result.evaluation,
      checked_at: new Date().toISOString(),
      original_sentence: originalSentence,
    };

    const { error: updateError } = await supabase
      .from("drill_tasks")
      .update({
        ai_feedback: aiFeedback,
        ...(result.evaluation.passed ? { completed_at: new Date().toISOString() } : {}),
        status: nextStatus,
        user_submission: userRewrite,
      })
      .eq("id", id)
      .eq("user_id", userId);

    if (updateError) {
      return errorResponse("训练记录保存失败，请稍后重试。", 500);
    }

    await supabase.from("ai_usage_logs").insert({
      completion_tokens: result.usage.completionTokens,
      estimated_cost_usd: result.estimatedCostUsd,
      latency_ms: Date.now() - startedAt,
      model: result.model,
      prompt_tokens: result.usage.promptTokens,
      provider: "gemini",
      report_id: drill.report_id as string,
      route: "drill_eval",
      status: "completed",
      total_tokens: result.usage.totalTokens,
      user_id: userId,
    });

    if (result.evaluation.passed) {
      await syncEssayStatusForReport({
        reportId: drill.report_id as string,
        supabase,
        userId,
      });
    }

    return NextResponse.json({
      aiFeedback,
      drillId: id,
      evaluation: result.evaluation,
      status: nextStatus,
      userSubmission: userRewrite,
    });
  } catch (error) {
    await supabase.from("ai_usage_logs").insert({
      error_reason: sanitizeErrorMessage(error, "drill evaluation failed"),
      latency_ms: Date.now() - startedAt,
      model: process.env.GEMINI_MODEL_NAME?.trim() || "gemini-3.5-flash-lite",
      provider: "gemini",
      report_id: drill.report_id as string,
      route: "drill_eval",
      status: "failed",
      user_id: userId,
    });

    return errorResponse("AI 判分暂时不可用，请稍后再试。", 500);
  }
}
