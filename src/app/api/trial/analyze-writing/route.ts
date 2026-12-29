import { NextResponse } from "next/server";
import { cookies } from "next/headers";

import { generateWritingReport, WritingReportParseError } from "@/lib/ai/writing-report-generator";
import type { UserProfile } from "@/lib/auth";
import { normalizeReportJson } from "@/lib/report-persistence";
import { createClient } from "@/lib/supabase/server";
import {
  createTrialUsedCookieConfig,
  hashClientIp,
  signTrialClaimToken,
  signTrialCookieValue,
  TRIAL_COOKIE_NAME,
  verifyTrialCookieValue,
} from "@/lib/trial-cookie";
import { validateWritingSubmission } from "@/lib/writing-validation";

export const dynamic = "force-dynamic";
export const maxDuration = 180;

const GUEST_MAX_TRIALS_PER_DAY = 3;

export async function POST(request: Request) {
  const cookieStore = await cookies();
  const existingCookie = cookieStore.get(TRIAL_COOKIE_NAME)?.value;

  if (verifyTrialCookieValue(existingCookie)) {
    return NextResponse.json(
      {
        code: "TRIAL_EXHAUSTED",
        error: "你的免注册免费体验次数已用完，免费注册或登录后即可继续诊断并永久保存报告。",
      },
      { status: 403 },
    );
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求格式不正确。" }, { status: 400 });
  }

  const payload = body as {
    questionPrompt?: unknown;
    essayText?: unknown;
    targetBand?: unknown;
    topicType?: unknown;
  };

  const validation = validateWritingSubmission({
    essayText: typeof payload.essayText === "string" ? payload.essayText : "",
    questionPrompt:
      typeof payload.questionPrompt === "string" ? payload.questionPrompt : "",
    targetBand: Number(payload.targetBand),
  });

  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const { essayText, questionPrompt, targetBand, wordCount } = validation.data;
  const topicType =
    typeof payload.topicType === "string" && payload.topicType.trim()
      ? payload.topicType.trim()
      : "Task 2 写作练习";

  const supabase = await createClient();
  const ipHash = hashClientIp(request);
  const { data: quotaAllowed, error: quotaError } = await supabase.rpc(
    "consume_guest_trial_quota",
    {
      p_ip_hash: ipHash,
      p_max_per_day: GUEST_MAX_TRIALS_PER_DAY,
    },
  );

  if (quotaError) {
    return NextResponse.json(
      { error: "试用服务暂时不可用，请稍后再试或直接登录。" },
      { status: 500 },
    );
  }

  if (!quotaAllowed) {
    return NextResponse.json(
      {
        code: "TRIAL_RATE_LIMITED",
        error: "当前网络今日免注册体验次数已达上限，请注册或登录账号继续体验。",
      },
      { status: 429 },
    );
  }

  const guestProfile: UserProfile = {
    current_level: "不确定",
    exam_date: null,
    id: "guest-trial",
    main_goal: "提分",
    onboarding_completed: true,
    target_band: targetBand,
    user_id: "guest-trial",
  };

  try {
    const generated = await generateWritingReport({
      essayText,
      questionPrompt,
      targetBand,
      userProfile: guestProfile,
      wordCount,
    });
    const reportJson = normalizeReportJson({
      essayText,
      reportJson: generated.reportJson,
      targetBand,
      wordCount,
    });
    const claimToken = signTrialClaimToken({
      criteria: reportJson.criteria,
      diagnosticBand: reportJson.diagnostic_band,
      essayText,
      prompt: questionPrompt,
      targetBand,
    });

    const response = NextResponse.json({
      claimToken,
      createdAt: new Date().toISOString(),
      essayText,
      prompt: questionPrompt,
      reportJson,
      targetBand,
      topicType,
      wordCount,
    });

    response.cookies.set(createTrialUsedCookieConfig(signTrialCookieValue()));
    return response;
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof WritingReportParseError
            ? "报告生成格式不完整，请稍后重试。"
            : "AI 教练暂时繁忙，请稍后再试或直接登录。",
      },
      { status: 500 },
    );
  }
}
