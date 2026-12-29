import { NextResponse } from "next/server";

import { writingReportSchema } from "@/lib/ai/writing-report-schema";
import { getUserProfile } from "@/lib/auth";
import {
  normalizeReportJson,
  saveCompletedReportAtomic,
} from "@/lib/report-persistence";
import { createClient } from "@/lib/supabase/server";
import {
  getTrialClaimIdempotencyKey,
  verifyTrialClaimToken,
} from "@/lib/trial-cookie";
import { validateWritingSubmission } from "@/lib/writing-validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;

  if (claimsError || !userId) {
    return NextResponse.json({ error: "请先登录后再认领报告。" }, { status: 401 });
  }

  const profile = await getUserProfile(userId);

  if (!profile?.onboarding_completed) {
    return NextResponse.json({ error: "请先完成学习档案设置。" }, { status: 403 });
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求格式不正确。" }, { status: 400 });
  }

  const payload = body as {
    claimToken?: unknown;
    prompt?: unknown;
    topicType?: unknown;
    essayText?: unknown;
    targetBand?: unknown;
    reportJson?: unknown;
  };

  const validation = validateWritingSubmission({
    essayText: typeof payload.essayText === "string" ? payload.essayText : "",
    questionPrompt: typeof payload.prompt === "string" ? payload.prompt : "",
    targetBand: Number(payload.targetBand),
  });

  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  let parsedReport;
  try {
    parsedReport = writingReportSchema.parse(payload.reportJson);
  } catch {
    return NextResponse.json({ error: "试用报告数据已损坏，无法导入。" }, { status: 400 });
  }

  const { essayText, questionPrompt, targetBand, wordCount } = validation.data;
  const topicType =
    typeof payload.topicType === "string" && payload.topicType.trim()
      ? payload.topicType.trim()
      : "Task 2 写作练习";

  const normalizedReport = normalizeReportJson({
    essayText,
    reportJson: parsedReport,
    targetBand,
    wordCount,
  });

  const claimToken =
    typeof payload.claimToken === "string" ? payload.claimToken.trim() : "";

  if (
    !verifyTrialClaimToken(claimToken, {
      criteria: normalizedReport.criteria,
      diagnosticBand: normalizedReport.diagnostic_band,
      essayText,
      prompt: questionPrompt,
      targetBand,
    })
  ) {
    return NextResponse.json(
      { error: "体验报告凭证无效、已被篡改或已过期，请重新提交作文诊断。" },
      { status: 403 },
    );
  }

  const idempotencyKey = getTrialClaimIdempotencyKey(claimToken);

  const { data: existingEssay } = await supabase
    .from("essays")
    .select("id")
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
      return NextResponse.json({
        alreadyClaimed: true,
        essayId: existingEssay.id,
        reportId: existingReport.id,
      });
    }
  }

  const { data: essay, error: essayError } = await supabase
    .from("essays")
    .insert({
      essay_text: essayText,
      idempotency_key: idempotencyKey,
      profile_id: profile.id,
      prompt: questionPrompt,
      source: "user_submission",
      task_type: "task_2",
      topic_type: topicType,
      user_id: userId,
      word_count: wordCount,
    })
    .select("id")
    .single();

  if (essayError || !essay?.id) {
    return NextResponse.json({ error: "保存试用作文失败。" }, { status: 500 });
  }

  const essayId = essay.id as string;

  const { data: report, error: reportError } = await supabase
    .from("writing_reports")
    .insert({
      ai_json: {},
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
    return NextResponse.json({ error: "保存试用报告失败。" }, { status: 500 });
  }

  const reportId = report.id as string;
  const saveError = await saveCompletedReportAtomic({
    reportId,
    reportJson: normalizedReport,
    supabase,
  });

  if (saveError) {
    await supabase.from("essays").delete().eq("id", essayId).eq("user_id", userId);
    return NextResponse.json({ error: "导入报告明细失败。" }, { status: 500 });
  }

  return NextResponse.json({ essayId, reportId });
}
