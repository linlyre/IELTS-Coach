import { after, NextResponse } from "next/server";

import { getUserProfile } from "@/lib/auth";
import { createAuthenticatedBackgroundClient } from "@/lib/supabase/background-client";
import { createClient } from "@/lib/supabase/server";
import {
  executeReportGenerationBackground,
  prepareRegenerateReport,
} from "@/lib/writing-coach-service";

export const maxDuration = 180;

type RegenerateRouteProps = {
  params: Promise<{ id: string }>;
};

function errorResponse(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(_request: Request, { params }: RegenerateRouteProps) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;

  if (claimsError || !userId) {
    return errorResponse("请先登录后再重新生成报告。", 401);
  }

  const profile = await getUserProfile(userId);

  if (!profile?.onboarding_completed) {
    return errorResponse("请先完成学习档案设置。", 403);
  }

  const prepared = await prepareRegenerateReport({
    profile,
    reportId: id,
    supabase,
    userId,
  });

  if (!prepared.ok) {
    return errorResponse(prepared.error, prepared.status);
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();
  const accessToken = session?.access_token;

  if (accessToken) {
    after(async () => {
      const bgSupabase = createAuthenticatedBackgroundClient(accessToken);
      await executeReportGenerationBackground({
        essayText: prepared.essayText,
        excludeReportIdFromMemory: id,
        parentEssayId: prepared.parentEssayId,
        profile,
        questionPrompt: prepared.questionPrompt,
        reportId: id,
        route: "regenerate",
        supabase: bgSupabase,
        targetBand: prepared.targetBand,
        userId,
        wordCount: prepared.wordCount,
      });
    });
  } else {
    await executeReportGenerationBackground({
      essayText: prepared.essayText,
      excludeReportIdFromMemory: id,
      parentEssayId: prepared.parentEssayId,
      profile,
      questionPrompt: prepared.questionPrompt,
      reportId: id,
      route: "regenerate",
      supabase,
      targetBand: prepared.targetBand,
      userId,
      wordCount: prepared.wordCount,
    });
  }

  return NextResponse.json({ reportId: id, status: "pending" }, { status: 202 });
}
