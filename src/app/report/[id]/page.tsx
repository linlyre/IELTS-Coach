import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpRight,
  Brain,
  CheckCircle2,
  Highlighter,
  Lightbulb,
  PenLine,
} from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { ClearWriteDraft } from "@/components/clear-write-draft";
import { PageHeading } from "@/components/page-heading";
import { ReflectionNoteCard } from "@/components/reflection-note-card";
import { ReportPendingView } from "@/components/report-pending-view";
import { ReportRegenerateButton } from "@/components/report-regenerate-button";
import {
  TrainingPlanCard,
  type PracticeSentence,
} from "@/components/training-plan-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireOnboardedUser } from "@/lib/auth";
import { getWritingReportView } from "@/lib/report-data";

type ReportPageProps = {
  params: Promise<{ id: string }>;
};

export const dynamic = "force-dynamic";

function formatDelta(delta: number) {
  if (delta > 0) {
    return `+${delta.toFixed(1)}`;
  }

  return delta.toFixed(1);
}

export default async function ReportPage({ params }: ReportPageProps) {
  const { id } = await params;
  if (id !== "demo") {
    await requireOnboardedUser(`/report/${id}`);
  }

  const writingReport = await getWritingReportView(id);

  if (!writingReport) {
    notFound();
  }

  if (writingReport.status === "pending") {
    return (
      <AppShell>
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
      <AppShell>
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

  const redCount = writingReport.improvementPreview.redSentences.length;
  const yellowCount = writingReport.improvementPreview.yellowSentences.length;
  const criteriaCount = writingReport.improvementPreview.criteriaAdvice.length;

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

  const comparison = writingReport.revisionComparison;

  return (
    <AppShell>
      {!writingReport.isDemo ? <ClearWriteDraft /> : null}
      <PageHeading
        description={`${writingReport.taskType} · 提交时间：${writingReport.createdAt} · 字数：${writingReport.wordCount} 词`}
        title="你的写作教练报告"
        action={
          !writingReport.isDemo ? (
            <div className="flex flex-wrap items-start gap-3">
              <Link href={`/write?revise=${writingReport.essayId}`}>
                <Button>
                  <PenLine size={16} />
                  基于建议修改重写（v2）
                </Button>
              </Link>
              <ReportRegenerateButton reportId={writingReport.reportId} />
            </div>
          ) : undefined
        }
      />

      <Card className="mb-5 border-[#DDE5DC] bg-white">
        <CardContent className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#2F6B45]">
              Task 2 题目原文
            </p>
            {comparison ? <Badge>v2 复写修订版</Badge> : null}
          </div>
          <p className="mt-2 text-sm leading-7 text-[#102014]">
            {writingReport.taskTitle}
          </p>
        </CardContent>
      </Card>

      {comparison ? (
        <Card className="mb-5 border-[#BBD7B8] bg-[#F3F8F2]">
          <CardContent className="space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <p className="font-semibold text-[#123D24]">
                  {writingReport.isDemo
                    ? "示例 v1 → v2 提分对比演示"
                    : "复写提分对比（v1 → v2）"}
                </p>
                <Badge>
                  {comparison.parentBand.toFixed(1)} → {writingReport.diagnosticBand}（
                  {formatDelta(comparison.bandDelta)}）
                </Badge>
                <Badge variant="outline">
                  标红错句：{comparison.parentRedCount} → {comparison.currentRedCount}
                </Badge>
              </div>
              {writingReport.isDemo ? (
                <Link href="/trial">
                  <Button size="sm" variant="outline">
                    免费体验诊断我的作文
                    <ArrowUpRight size={14} />
                  </Button>
                </Link>
              ) : (
                <Link
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#2F6B45] hover:underline"
                  href={`/report/${comparison.parentReportId}`}
                >
                  查看 v1 原报告
                  <ArrowUpRight size={14} />
                </Link>
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {comparison.criteriaDeltas.map((item) => (
                <div
                  className="rounded-xl border border-[#DDE5DC] bg-white p-3"
                  key={item.key}
                >
                  <p className="text-xs text-[#5F6B61]">{item.name}</p>
                  <div className="mt-1 flex items-baseline justify-between gap-2">
                    <span className="text-sm font-medium text-[#102014]">
                      {item.previous.toFixed(1)} → {item.current.toFixed(1)}
                    </span>
                    <span
                      className={
                        item.delta > 0
                          ? "text-xs font-semibold text-[#2F6B45]"
                          : item.delta < 0
                            ? "text-xs font-semibold text-[#A33F31]"
                            : "text-xs text-[#8A938B]"
                      }
                    >
                      {formatDelta(item.delta)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : null}

      <section className="grid gap-5 lg:grid-cols-4">
        <Card className="bg-[#2F6B45] text-white lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-white">教练总结</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm leading-7 text-white/90">
              {writingReport.coachSummary}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>诊断分数（非官方）</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-5xl font-semibold text-[#123D24]">
              {writingReport.diagnosticBand}
            </p>
            <p className="mt-2 text-sm text-[#5F6B61]">
              目标分 {writingReport.targetBand}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>最大短板</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold text-[#102014]">
              {writingReport.biggestGap}
            </p>
            <Link href={`/report/${writingReport.reportId}/preview`}>
              <Button className="mt-4" size="sm" variant="outline">
                查看详情
              </Button>
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>优先改进项</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm leading-6 text-[#5F6B61]">
              {writingReport.priorityFix}
            </p>
            <a href="#training-plan">
              <Button className="mt-4" size="sm" type="button" variant="soft">
                开始专项训练
              </Button>
            </a>
          </CardContent>
        </Card>
      </section>

      <section className="mt-5 grid gap-5 lg:grid-cols-4">
        {writingReport.criteria.map((item) => (
          <Card key={item.key}>
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-semibold">{item.name}</p>
                  <p className="text-xs text-[#8A938B]">{item.english}</p>
                </div>
                <p className="text-2xl font-semibold text-[#123D24]">{item.score}</p>
              </div>
              <div className="mt-4 h-2 rounded-full bg-[#E9EEE8]">
                <div
                  className="h-2 rounded-full bg-[#2F6B45]"
                  style={{ width: `${(item.score / 9) * 100}%` }}
                />
              </div>
              <p className="mt-4 text-sm leading-6 text-[#5F6B61]">{item.comment}</p>
            </CardContent>
          </Card>
        ))}
      </section>

      <div className="mt-5 flex flex-wrap gap-2">
        <Badge variant="outline">薄弱点标签</Badge>
        {writingReport.weaknessTags.map((tag) => (
          <Badge key={tag}>{tag}</Badge>
        ))}
      </div>

      {writingReport.coachMemory ? (
        <Card className="mt-5 border-[#CFE0CC] bg-[#F3F8F2]">
          <CardContent className="flex flex-col gap-3 p-5 md:flex-row md:items-start md:justify-between">
            <div className="flex items-start gap-3">
              <Brain className="mt-0.5 shrink-0 text-[#2F6B45]" size={20} />
              <div className="space-y-1 text-sm leading-6">
                <p className="font-semibold text-[#123D24]">
                  私人教练记忆（已同步至下一篇批改上下文）
                </p>
                {writingReport.coachMemory.weaknessPattern ? (
                  <p className="text-[#5F6B61]">
                    <span className="font-medium text-[#102014]">识别模式：</span>
                    {writingReport.coachMemory.weaknessPattern}
                  </p>
                ) : null}
                {writingReport.coachMemory.suggestedStrategy ? (
                  <p className="text-[#5F6B61]">
                    <span className="font-medium text-[#102014]">后续策略：</span>
                    {writingReport.coachMemory.suggestedStrategy}
                  </p>
                ) : null}
              </div>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <section className="mt-5 grid gap-5 xl:grid-cols-[1.05fr_0.95fr]">
        <Card>
          <CardHeader>
            <CardTitle>提升预览</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="max-w-2xl text-sm leading-6 text-[#5F6B61]">
              AI 已经根据原始作文完成逐句标注，并把问题分成错误修正、表达改进和四维具体建议。进入后可查看标红句、标黄句，并支持原文与批改卡片点击双向联动定位。
            </p>
            <div className="mt-5 grid gap-4 md:grid-cols-3">
              <div className="rounded-2xl border border-[#F1C8C1] bg-[#FFF4F2] p-4">
                <div className="flex items-center gap-2 text-[#A33F31]">
                  <AlertTriangle size={18} />
                  <p className="font-semibold">标红句</p>
                </div>
                <p className="mt-3 text-3xl font-semibold text-[#102014]">
                  {redCount}
                </p>
                <p className="mt-1 text-sm leading-6 text-[#5F6B61]">
                  包含 AI 解答，解释错误类型和修正原因。
                </p>
              </div>
              <div className="rounded-2xl border border-[#E8D69A] bg-[#FFF9E8] p-4">
                <div className="flex items-center gap-2 text-[#8A5A00]">
                  <Highlighter size={18} />
                  <p className="font-semibold">标黄句</p>
                </div>
                <p className="mt-3 text-3xl font-semibold text-[#102014]">
                  {yellowCount}
                </p>
                <p className="mt-1 text-sm leading-6 text-[#5F6B61]">
                  包含 AI 改进与可迁移的句子级练习提示。
                </p>
              </div>
              <div className="rounded-2xl border border-[#DDE5DC] bg-[#FAFBF7] p-4">
                <div className="flex items-center gap-2 text-[#123D24]">
                  <Lightbulb size={18} />
                  <p className="font-semibold">四维具体建议</p>
                </div>
                <p className="mt-3 text-3xl font-semibold text-[#102014]">
                  {criteriaCount}
                </p>
                <p className="mt-1 text-sm leading-6 text-[#5F6B61]">
                  给出原文证据 Evidence 和下一步行动。
                </p>
              </div>
            </div>
            <div className="mt-5 flex flex-col gap-3 rounded-2xl bg-[#E8F1E7] p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-semibold text-[#123D24]">
                  先看原文红黄标注，再完成互动改句与 v2 复写
                </p>
                <p className="mt-1 text-sm text-[#5F6B61]">
                  点击任意标注句即可联动查看对应的评分逻辑与改写方案。
                </p>
              </div>
              <Link href={`/report/${writingReport.reportId}/preview`}>
                <Button>查看提升预览</Button>
              </Link>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-5">
          <ReflectionNoteCard
            disabled={writingReport.isDemo}
            initialNote={writingReport.reflectionNote}
            questions={writingReport.reflectionQuestions}
            reflectionId={writingReport.reflectionNoteId}
          />
          <TrainingPlanCard
            demoPreviewMode={writingReport.isDemo}
            disabled={writingReport.isDemo}
            practiceSentences={practiceSentences}
            tasks={writingReport.trainingPlan}
          />
        </div>
      </section>

      <p className="mt-6 flex items-start gap-2 rounded-2xl bg-[#E8F1E7] px-5 py-4 text-sm leading-6 text-[#5F6B61]">
        <CheckCircle2 className="mt-0.5 shrink-0 text-[#2F6B45]" size={18} />
        This is AI-generated training feedback, not an official IELTS score.
      </p>
    </AppShell>
  );
}
