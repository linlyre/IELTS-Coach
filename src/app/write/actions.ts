"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";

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

function getString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function redirectToWriteWithMessage(message: string): never {
  redirect(`/write?message=${encodeURIComponent(message)}`);
}

export async function submitWritingPractice(formData: FormData) {
  const supabase = await createClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;

  if (claimsError || !userId) {
    redirect(`/auth/login?next=${encodeURIComponent("/write")}`);
  }

  const profile = await getUserProfile(userId);

  if (!profile?.onboarding_completed) {
    redirect(`/onboarding?next=${encodeURIComponent("/write")}`);
  }

  const validation = validateWritingSubmission({
    essayText: getString(formData, "essayText"),
    questionPrompt: getString(formData, "questionPrompt"),
    targetBand: Number(getString(formData, "targetBand")),
  });

  if (!validation.ok) {
    redirectToWriteWithMessage(validation.error);
  }

  const { questionPrompt, essayText, targetBand, wordCount } = validation.data;
  const topicType = getString(formData, "topicType") || "Task 2 写作练习";
  const idempotencyKey = normalizeIdempotencyKey(formData.get("idempotencyKey"));
  const parentEssayId = getString(formData, "parentEssayId") || null;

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
      redirectToWriteWithMessage(error.message);
    }

    redirectToWriteWithMessage(
      error instanceof Error ? error.message : "作文保存失败，请稍后重试。",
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
          route: "server_action",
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
        route: "server_action",
        supabase,
        targetBand,
        userId,
        wordCount,
      });
    }
  }

  redirect(`/report/${result.reportId}`);
}
