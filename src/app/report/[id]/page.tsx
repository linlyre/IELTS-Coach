import Link from "next/link";
import { notFound } from "next/navigation";

import { AppShell } from "@/components/app-shell";
import { ClearWriteDraft } from "@/components/clear-write-draft";
import { PageHeading } from "@/components/page-heading";
import { ReportDetailClient } from "@/components/report-detail-client";
import { ReportPendingView } from "@/components/report-pending-view";
import { ReportRegenerateButton } from "@/components/report-regenerate-button";
import { type PracticeSentence } from "@/components/training-plan-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireOnboardedUser } from "@/lib/auth";
import { getWritingReportView } from "@/lib/report-data";

type ReportPageProps = {
  params: Promise<{ id: string }>;
};

export const dynamic = "force-dynamic";

export default async function ReportPage({ params }: ReportPageProps) {
  const { id } = await params;
  if (id !== "demo") {
    await requireOnboardedUser(`/report/${id}`);
  }

  const writingReport = await getWritingReportView(id);

  if (!writingReport) {
    notFound();
  }

  const shellProps =
    id === "demo"
      ? {}
      : { initialIsAuthed: true, latestReportHref: `/report/${id}` };

  if (writingReport.status === "pending") {
    return (
      <AppShell {...shellProps}>
        <ClearWriteDraft />
        <PageHeading
          description={`${writingReport.taskType} · 字数：${writingReport.wordCount} 词 · 正在生成诊断报告`}
          title="报告分析中"
        />
        <ReportPendingView
          prompt={writingReport.taskTitle}
          reportId={writingReport.reportId}
          wordCount={writingReport.wordCount}
        />
      </AppShell>
    );
  }

  if (writingReport.status !== "completed") {
    return (
      <AppShell {...shellProps}>
        <PageHeading
          description="本次报告尚未生成完整内容。"
          title="报告生成失败"
        />
        <Card>
          <CardHeader>
            <CardTitle>教练暂时不可用</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm leading-6 text-[#5F6B61]">
              {writingReport.errorMessage
                ? `失败原因：${writingReport.errorMessage}`
                : "报告生成或保存时出现问题。"}
              你可以直接重新生成报告（已保存的反思笔记会被保留），或回到写作页重新提交。
            </p>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
              <ReportRegenerateButton reportId={writingReport.reportId} />
              <Link href="/write">
                <Button variant="outline">回到写作页</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </AppShell>
    );
  }

  const practiceSentences: PracticeSentence[] = [
    ...writingReport.improvementPreview.redSentences.map((item) => ({
      category: item.category,
      id: item.id,
      issue: item.issue,
      original: item.original,
      type: "red" as const,
    })),
    ...writingReport.improvementPreview.yellowSentences.map((item) => ({
      category: item.category,
      id: item.id,
      issue: item.issue,
      original: item.original,
      type: "yellow" as const,
    })),
  ];

  return (
    <AppShell {...shellProps}>
      {!writingReport.isDemo ? <ClearWriteDraft /> : null}
      <PageHeading
        action={
          !writingReport.isDemo ? (
            <ReportRegenerateButton reportId={writingReport.reportId} />
          ) : undefined
        }
        description={`${writingReport.taskType} · ${writingReport.createdAt} · ${writingReport.wordCount} 词`}
        title="你的写作教练报告"
      />
      <ReportDetailClient
        biggestGap={writingReport.biggestGap}
        coachMemory={writingReport.coachMemory}
        coachSummary={writingReport.coachSummary}
        criteria={writingReport.criteria}
        diagnosticBand={writingReport.diagnosticBand}
        essayId={writingReport.essayId}
        isDemo={writingReport.isDemo}
        practiceSentences={practiceSentences}
        priorityFix={writingReport.priorityFix}
        redCount={writingReport.improvementPreview.redSentences.length}
        reflectionCompleted={writingReport.reflectionCompleted}
        reflectionNote={writingReport.reflectionNote}
        reflectionNoteId={writingReport.reflectionNoteId}
        reflectionQuestions={writingReport.reflectionQuestions}
        reportId={writingReport.reportId}
        revisionComparison={writingReport.revisionComparison}
        targetBand={writingReport.targetBand}
        taskTitle={writingReport.taskTitle}
        trainingPlan={writingReport.trainingPlan}
        weaknessTags={writingReport.weaknessTags}
        yellowCount={writingReport.improvementPreview.yellowSentences.length}
      />
    </AppShell>
  );
}
