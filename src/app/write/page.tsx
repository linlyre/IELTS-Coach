import { AppShell } from "@/components/app-shell";
import {
  WritePracticeForm,
  type RevisionContext,
} from "@/components/write-practice-form";
import { requireOnboardedUser } from "@/lib/auth";
import { formatBandValue } from "@/lib/profile-options";
import { createClient } from "@/lib/supabase/server";
import { isValidUuid } from "@/lib/writing-coach-service";
import { submitWritingPractice } from "@/app/write/actions";

export const dynamic = "force-dynamic";
export const maxDuration = 180;

type WritePageProps = {
  searchParams?: Promise<{
    message?: string;
    revise?: string;
    type?: string;
  }>;
};

async function loadRevisionContext(
  userId: string,
  reviseEssayId?: string,
): Promise<RevisionContext | null> {
  if (!reviseEssayId || !isValidUuid(reviseEssayId)) {
    return null;
  }

  const supabase = await createClient();
  const { data: essay } = await supabase
    .from("essays")
    .select("id,topic_type,prompt,essay_text")
    .eq("id", reviseEssayId)
    .eq("user_id", userId)
    .maybeSingle();

  if (!essay?.id) {
    return null;
  }

  const { data: report } = await supabase
    .from("writing_reports")
    .select("id,diagnostic_band,biggest_gap,priority_fix")
    .eq("essay_id", essay.id)
    .eq("user_id", userId)
    .eq("status", "completed")
    .maybeSingle();

  const issues: RevisionContext["issues"] = [];

  if (report?.id) {
    const { data: previewItems } = await supabase
      .from("improvement_preview_items")
      .select("item_type,original_text,issue")
      .eq("report_id", report.id)
      .in("item_type", ["red_sentence", "yellow_sentence"])
      .order("sort_order", { ascending: true })
      .limit(5);

    for (const item of previewItems ?? []) {
      if (item.original_text) {
        issues.push({
          issue: (item.issue as string | null) ?? "可优化表达",
          original: item.original_text as string,
          type: item.item_type === "red_sentence" ? "red" : "yellow",
        });
      }
    }
  }

  return {
    biggestGap: (report?.biggest_gap as string | null) ?? null,
    essayText: essay.essay_text as string,
    issues,
    parentBand:
      typeof report?.diagnostic_band === "number" ? report.diagnostic_band : null,
    parentEssayId: essay.id as string,
    parentReportId: (report?.id as string | null) ?? null,
    priorityFix: (report?.priority_fix as string | null) ?? null,
    prompt: essay.prompt as string,
    topicType: (essay.topic_type as string | null) ?? "Task 2 写作练习",
  };
}

export default async function WritePage({ searchParams }: WritePageProps) {
  const params = await searchParams;
  const { profile, userId } = await requireOnboardedUser("/write");
  const revisionContext = await loadRevisionContext(userId, params?.revise);

  return (
    <AppShell>
      <WritePracticeForm
        examDate={profile.exam_date}
        initialStatusMessage={params?.message}
        initialStatusType={params?.type === "success" ? "success" : "error"}
        revisionContext={revisionContext}
        submitAction={submitWritingPractice}
        targetBand={formatBandValue(profile.target_band)}
      />
    </AppShell>
  );
}
