import { after, NextResponse } from "next/server";

import { getUserProfile } from "@/lib/auth";
import {
  ReportQueueError,
  ReportRateLimitError,
} from "@/lib/ai/report-generation-guard";
import { createAuthenticatedBackgroundClient } from "@/lib/supabase/background-client";
import { createClient } from "@/lib/supabase/server";
import {
  executeReportGenerationBackground,
  normalizeIdempotencyKey,
  submitEssayForAsyncAnalysis,
} from "@/lib/writing-coach-service";
import { validateWritingSubmission } from "@/lib/writing-validation";

export const dynamic = "force-dynamic";
export const maxDuration = 180;

function errorResponse(message: string, status: number, details?: Record<string, unknown>) {
  return NextResponse.json({ error: message, ...details }, { status });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;

  if (claimsError || !userId) {
    return errorResponse("请先登录后再提交作文。", 401);
  }

  const profile = await getUserProfile(userId);

  if (!profile?.onboarding_completed) {
    return errorResponse("请先完成学习档案设置。", 403);
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return errorResponse("请求格式不正确。", 400);
  }

  const payload = body as {
    questionPrompt?: unknown;
    essayText?: unknown;
    targetBand?: unknown;
    topicType?: unknown;
    idempotencyKey?: unknown;
    parentEssayId?: unknown;
  };

  const validation = validateWritingSubmission({
    essayText: typeof payload.essayText === "string" ? payload.essayText : "",
    questionPrompt:
      typeof payload.questionPrompt === "string" ? payload.questionPrompt : "",
    targetBand: Number(payload.targetBand),
  });

  if (!validation.ok) {
    return errorResponse(validation.error, 400);
  }

  const { questionPrompt, essayText, targetBand, wordCount } = validation.data;
  const topicType =
    typeof payload.topicType === "string" && payload.topicType.trim()
      ? payload.topicType.trim()
      : "Task 2 写作练习";
  const idempotencyKey =
    normalizeIdempotencyKey(payload.idempotencyKey) ??
    normalizeIdempotencyKey(request.headers.get("x-idempotency-key"));
  const parentEssayId =
    typeof payload.parentEssayId === "string" && payload.parentEssayId.trim()
      ? payload.parentEssayId.trim()
      : null;

  let result;

  try {
    result = await submitEssayForAsyncAnalysis({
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
    });
  } catch (error) {
    if (error instanceof ReportRateLimitError || error instanceof ReportQueueError) {
      return errorResponse(error.message, 429);
    }

    return errorResponse(
      error instanceof Error ? error.message : "作文保存失败，请稍后重试。",
      500,
    );
  }

  if (!result.reused) {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const accessToken = session?.access_token;

    if (accessToken) {
      after(async () => {
        const bgSupabase = createAuthenticatedBackgroundClient(accessToken);
        await executeReportGenerationBackground({
          essayText,
          parentEssayId: result.parentEssayId,
          profile,
          questionPrompt,
          reportId: result.reportId,
          route: "api",
          supabase: bgSupabase,
          targetBand,
          userId,
          wordCount,
        });
      });
    } else {
      await executeReportGenerationBackground({
        essayText,
        parentEssayId: result.parentEssayId,
        profile,
        questionPrompt,
        reportId: result.reportId,
        route: "api",
        supabase,
        targetBand,
        userId,
        wordCount,
      });
    }
  }

  return NextResponse.json(
    {
      essayId: result.essayId,
      reportId: result.reportId,
      reused: result.reused,
      status: "pending",
    },
    { status: 202 },
  );
}
