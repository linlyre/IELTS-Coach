import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { ImprovementPreviewClient } from "@/components/improvement-preview-client";
import { PageHeading } from "@/components/page-heading";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { requireOnboardedUser } from "@/lib/auth";
import { formatBand } from "@/lib/format-band";
import { getWritingReportView } from "@/lib/report-data";

type ImprovementPreviewPageProps = {
  params: Promise<{ id: string }>;
};

export const dynamic = "force-dynamic";

export default async function ImprovementPreviewPage({
  params,
}: ImprovementPreviewPageProps) {
  const { id } = await params;
  if (id !== "demo") {
    await requireOnboardedUser(`/report/${id}/preview`);
  }

  const writingReport = await getWritingReportView(id);

  if (!writingReport) {
    notFound();
  }

  const shellProps =
    id === "demo"
      ? {}
      : { initialIsAuthed: true, latestReportHref: `/report/${id}` };

  if (writingReport.status !== "completed") {
    return (
      <AppShell {...shellProps}>
        <PageHeading
          action={
            <Link href={`/report/${writingReport.reportId}`}>
              <Button variant="outline">
                <ArrowLeft size={16} />
                返回报告
              </Button>
            </Link>
          }
          description="本次报告没有可展示的提升预览。"
          title={
            writingReport.status === "pending"
              ? "报告仍在分析中"
              : "提升预览不可用"
          }
        />
        <Card>
          <CardContent className="p-6 text-sm leading-6 text-[#5F6B61]">
            {writingReport.status === "pending"
              ? "报告正在异步生成中，请返回报告页等待分析完成。"
              : "报告生成失败或尚未完成，请返回报告页重新生成后再查看提升预览。"}
          </CardContent>
        </Card>
      </AppShell>
    );
  }

  return (
    <AppShell {...shellProps}>
      <PageHeading
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/report/${writingReport.reportId}`}>
              <Button size="sm" variant="outline">
                <ArrowLeft size={15} />
                返回报告
              </Button>
            </Link>
            <Link href={`/report/${writingReport.reportId}#reflection-section`}>
              <Button size="sm" variant="soft">
                前往反思与训练
              </Button>
            </Link>
          </div>
        }
        description={`${writingReport.taskType} · 诊断分 ${formatBand(writingReport.diagnosticBand)} · 目标分 ${formatBand(writingReport.targetBand)}`}
        title="提升预览"
      />

      <ImprovementPreviewClient
        criteriaAdvice={writingReport.improvementPreview.criteriaAdvice}
        originalEssay={writingReport.originalEssay}
        redSentences={writingReport.improvementPreview.redSentences}
        reportId={writingReport.reportId}
        yellowSentences={writingReport.improvementPreview.yellowSentences}
      />
    </AppShell>
  );
}
