"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Brain,
  CheckCircle2,
  Highlighter,
  Lightbulb,
  Lock,
  Sparkles,
} from "lucide-react";

import { ImprovementPreviewClient } from "@/components/improvement-preview-client";
import { PageHeading } from "@/components/page-heading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TRIAL_STORAGE_KEY, type TrialReportPayload } from "@/lib/trial-types";

export function TrialReportView() {
  const [data, setData] = useState<TrialReportPayload | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [activeTab, setActiveTab] = useState<"overview" | "preview">("overview");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(TRIAL_STORAGE_KEY);
        if (raw) {
          setData(JSON.parse(raw) as TrialReportPayload);
        }
      } catch {
        setData(null);
      } finally {
        setLoaded(true);
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  if (!loaded) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-sm text-[#5F6B61]">
          正在加载你的免费诊断报告...
        </CardContent>
      </Card>
    );
  }

  if (!data) {
    return (
      <Card className="mx-auto max-w-2xl">
        <CardHeader>
          <CardTitle>暂无本地体验报告</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm leading-6 text-[#5F6B61]">
            还没有找到免注册体验生成的报告。你可以免费诊断 1 篇 Task 2 作文，或先浏览示例教练报告。
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/trial">
              <Button>开始免费诊断</Button>
            </Link>
            <Link href="/report/demo">
              <Button variant="outline">查看示例报告</Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    );
  }

  const report = data.reportJson;
  const paragraphs = data.essayText
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  const criteria = [
    {
      comment: report.criteria.task_response.comment,
      english: "Task Response",
      key: "TR",
      name: "任务回应",
      score: report.criteria.task_response.score,
    },
    {
      comment: report.criteria.coherence_cohesion.comment,
      english: "Coherence & Cohesion",
      key: "CC",
      name: "连贯与衔接",
      score: report.criteria.coherence_cohesion.score,
    },
    {
      comment: report.criteria.lexical_resource.comment,
      english: "Lexical Resource",
      key: "LR",
      name: "词汇资源",
      score: report.criteria.lexical_resource.score,
    },
    {
      comment: report.criteria.grammar_range_accuracy.comment,
      english: "Grammar Range & Accuracy",
      key: "GRA",
      name: "语法丰富度与准确性",
      score: report.criteria.grammar_range_accuracy.score,
    },
  ];

  const redSentences = report.improvement_preview.red_sentences.map((item, idx) => ({
    aiAnswer: item.ai_answer,
    category: item.category,
    explanation: item.explanation,
    id: `trial-red-${idx}`,
    issue: item.issue_type,
    original: item.original,
  }));
  const yellowSentences = report.improvement_preview.yellow_sentences.map(
    (item, idx) => ({
      aiImprovement: item.ai_improvement,
      category: item.category,
      id: `trial-yellow-${idx}`,
      issue: item.issue_type,
      original: item.original,
      practiceTip: item.practice_tip,
      whyItWorks: item.why_it_works,
    }),
  );
  const criteriaAdvice = report.improvement_preview.criteria_advice.map((item) => ({
    category: item.category,
    english: item.category,
    evaluation: item.evaluation,
    evidence: item.evidence,
    nextStep: item.next_step,
  }));

  return (
    <div className="space-y-5">
      <Card className="border-[#2F6B45] bg-[#17351F] text-white">
        <CardContent className="flex flex-col gap-4 p-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5">
            <p className="inline-flex items-center gap-2 text-sm font-semibold text-[#CBE6C7]">
              <Sparkles size={16} />
              免费诊断完成 · 仅暂存在当前浏览器
            </p>
            <p className="text-sm leading-6 text-white/90">
              免费注册或登录后，这份报告将自动永久导入你的作文档案，并立即解锁 <strong>AI 互动改句训练</strong>、<strong>v2 复写提分对比</strong> 与 <strong>长期成长看板</strong>。
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            <Link href="/auth/signup?next=/trial/claim">
              <Button className="bg-white text-[#123D24] hover:bg-[#E8F1E7]">
                免费注册并保存报告
                <ArrowRight size={16} />
              </Button>
            </Link>
            <Link href="/auth/login?next=/trial/claim">
              <Button
                className="border-white/30 bg-transparent text-white hover:bg-white/10"
                variant="outline"
              >
                登录并保存
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>

      <PageHeading
        action={
          <div className="flex gap-2">
            <Button
              onClick={() => setActiveTab("overview")}
              size="sm"
              type="button"
              variant={activeTab === "overview" ? "default" : "outline"}
            >
              诊断报告总览
            </Button>
            <Button
              onClick={() => setActiveTab("preview")}
              size="sm"
              type="button"
              variant={activeTab === "preview" ? "default" : "outline"}
            >
              逐句红黄标注预览
            </Button>
          </div>
        }
        description={`Task 2 免费体验报告 · 字数：${data.wordCount} 词`}
        title="你的写作教练诊断报告"
      />

      {activeTab === "preview" ? (
        <ImprovementPreviewClient
          criteriaAdvice={criteriaAdvice}
          isGuestTrial
          originalEssay={paragraphs}
          redSentences={redSentences}
          reportId="trial"
          yellowSentences={yellowSentences}
        />
      ) : (
        <>
          <Card className="border-[#DDE5DC] bg-white">
            <CardContent className="p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#2F6B45]">
                Task 2 题目原文
              </p>
              <p className="mt-2 text-sm leading-7 text-[#102014]">{data.prompt}</p>
            </CardContent>
          </Card>

          <section className="grid gap-5 lg:grid-cols-4">
            <Card className="bg-[#2F6B45] text-white">
              <CardHeader>
                <CardTitle className="text-white">教练总结</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-7 text-white/90">
                  {report.coach_summary}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>诊断分数（非官方）</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-5xl font-semibold text-[#123D24]">
                  {report.diagnostic_band}
                </p>
                <p className="mt-2 text-sm text-[#5F6B61]">
                  目标分 {report.target_band}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>最大短板</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-semibold text-[#102014]">
                  {report.biggest_gap}
                </p>
                <Button
                  className="mt-4"
                  onClick={() => setActiveTab("preview")}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  查看红黄标注
                </Button>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>优先改进项</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-6 text-[#5F6B61]">
                  {report.priority_fix}
                </p>
              </CardContent>
            </Card>
          </section>

          <section className="grid gap-5 lg:grid-cols-4">
            {criteria.map((item) => (
              <Card key={item.key}>
                <CardContent className="p-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-semibold">{item.name}</p>
                      <p className="text-xs text-[#8A938B]">{item.english}</p>
                    </div>
                    <p className="text-2xl font-semibold text-[#123D24]">
                      {item.score}
                    </p>
                  </div>
                  <div className="mt-4 h-2 rounded-full bg-[#E9EEE8]">
                    <div
                      className="h-2 rounded-full bg-[#2F6B45]"
                      style={{ width: `${(item.score / 9) * 100}%` }}
                    />
                  </div>
                  <p className="mt-4 text-sm leading-6 text-[#5F6B61]">
                    {item.comment}
                  </p>
                </CardContent>
              </Card>
            ))}
          </section>

          <div className="flex flex-wrap gap-2">
            <Badge variant="outline">薄弱点标签</Badge>
            {report.weakness_tags.map((item, idx) => (
              <Badge key={`${item.tag}-${idx}`}>{item.tag}</Badge>
            ))}
          </div>

          <Card className="border-[#CFE0CC] bg-[#F3F8F2]">
            <CardContent className="flex items-start gap-3 p-5 text-sm leading-6">
              <Brain className="mt-0.5 shrink-0 text-[#2F6B45]" size={20} />
              <div>
                <p className="font-semibold text-[#123D24]">私人教练记忆预览</p>
                <p className="text-[#5F6B61]">
                  <span className="font-medium text-[#102014]">识别模式：</span>
                  {report.coach_memory.weakness_pattern}
                </p>
                <p className="text-[#5F6B61]">
                  <span className="font-medium text-[#102014]">后续策略：</span>
                  {report.coach_memory.suggested_strategy}
                </p>
              </div>
            </CardContent>
          </Card>

          <section className="grid gap-5 xl:grid-cols-[1.05fr_0.95fr]">
            <Card>
              <CardHeader>
                <CardTitle>提升预览摘要</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 md:grid-cols-3">
                  <div className="rounded-2xl border border-[#F1C8C1] bg-[#FFF4F2] p-4">
                    <div className="flex items-center gap-2 text-[#A33F31]">
                      <AlertTriangle size={18} />
                      <p className="font-semibold">标红句</p>
                    </div>
                    <p className="mt-2 text-3xl font-semibold text-[#102014]">
                      {redSentences.length}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#E8D69A] bg-[#FFF9E8] p-4">
                    <div className="flex items-center gap-2 text-[#8A5A00]">
                      <Highlighter size={18} />
                      <p className="font-semibold">标黄句</p>
                    </div>
                    <p className="mt-2 text-3xl font-semibold text-[#102014]">
                      {yellowSentences.length}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#DDE5DC] bg-[#FAFBF7] p-4">
                    <div className="flex items-center gap-2 text-[#123D24]">
                      <Lightbulb size={18} />
                      <p className="font-semibold">四维建议</p>
                    </div>
                    <p className="mt-2 text-3xl font-semibold text-[#102014]">
                      {criteriaAdvice.length}
                    </p>
                  </div>
                </div>
                <Button
                  className="w-full"
                  onClick={() => setActiveTab("preview")}
                  type="button"
                >
                  进入逐句红黄标注与双向联动预览
                </Button>
              </CardContent>
            </Card>

            <Card className="border-[#DDE5DC] bg-[#FAFBF7]">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-[#123D24]">
                  <Lock size={18} className="text-[#2F6B45]" />
                  登录后解锁完整提分闭环
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <ul className="space-y-2 text-sm leading-6 text-[#5F6B61]">
                  <li>• 保存个人反思笔记，同步进后续 AI 教练记忆</li>
                  <li>• 对本篇 {report.training_plan.length} 项训练任务进行 AI 互动改句即时判分</li>
                  <li>• 基于建议提交 v2 复写版本，可视化查看提分分差</li>
                  <li>• 自动归档至作文档案与四维雷达成长看板</li>
                </ul>
                <div className="flex flex-wrap gap-3">
                  <Link href="/auth/signup?next=/trial/claim">
                    <Button>免费注册解锁</Button>
                  </Link>
                  <Link href="/auth/login?next=/trial/claim">
                    <Button variant="outline">登录已有账号</Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          </section>

          <p className="flex items-start gap-2 rounded-2xl bg-[#E8F1E7] px-5 py-4 text-sm leading-6 text-[#5F6B61]">
            <CheckCircle2 className="mt-0.5 shrink-0 text-[#2F6B45]" size={18} />
            This is AI-generated training feedback, not an official IELTS score.
          </p>
        </>
      )}
    </div>
  );
}
