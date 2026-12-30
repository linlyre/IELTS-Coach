"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Brain,
  CheckCircle2,
  Highlighter,
  Lock,
  Sparkles,
} from "lucide-react";

import { ImprovementPreviewClient } from "@/components/improvement-preview-client";
import { PageHeading } from "@/components/page-heading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatBand } from "@/lib/format-band";
import { TRIAL_STORAGE_KEY, type TrialReportPayload } from "@/lib/trial-types";
import { cn } from "@/lib/utils";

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
      {/* 精简转化引导横幅 */}
      <div className="flex flex-col gap-3 rounded-2xl bg-[#17351F] px-5 py-4 text-white lg:flex-row lg:items-center lg:justify-between">
        <p className="inline-flex items-center gap-2 text-sm text-white/90">
          <Sparkles className="shrink-0 text-[#CBE6C7]" size={16} />
          免费报告仅暂存本机，注册或登录即可永久保存并解锁互动改句、v2 复写与错题本。
        </p>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Link href="/auth/signup?next=/trial/claim">
            <Button className="bg-white text-[#123D24] hover:bg-[#E8F1E7]" size="sm">
              免费注册保存
              <ArrowRight size={14} />
            </Button>
          </Link>
          <Link href="/auth/login?next=/trial/claim">
            <Button
              className="border-white/30 bg-transparent text-white hover:bg-white/10"
              size="sm"
              variant="outline"
            >
              登录保存
            </Button>
          </Link>
        </div>
      </div>

      <PageHeading
        action={
          <div className="flex gap-2">
            <button
              className={cn(
                "rounded-full px-4 py-1.5 text-sm font-medium transition",
                activeTab === "overview"
                  ? "bg-[#123D24] text-white"
                  : "border border-[#DDE5DC] bg-white text-[#5F6B61] hover:text-[#123D24]",
              )}
              onClick={() => setActiveTab("overview")}
              type="button"
            >
              诊断总览
            </button>
            <button
              className={cn(
                "rounded-full px-4 py-1.5 text-sm font-medium transition",
                activeTab === "preview"
                  ? "bg-[#123D24] text-white"
                  : "border border-[#DDE5DC] bg-white text-[#5F6B61] hover:text-[#123D24]",
              )}
              onClick={() => setActiveTab("preview")}
              type="button"
            >
              逐句红黄标注
            </button>
          </div>
        }
        description={`Task 2 免费体验报告 · ${data.wordCount} 词`}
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
        <div className="space-y-4">
          {/* 紧凑 Hero 诊断头 */}
          <Card className="overflow-hidden border-[#DDE5DC]">
            <div className="grid lg:grid-cols-[0.9fr_1.1fr]">
              <div className="bg-[#163D26] p-6 text-white">
                <p className="text-xs font-medium text-[#CBE0D2]">诊断分数（非官方）</p>
                <div className="mt-1 flex items-baseline gap-3">
                  <span className="band-num font-serif text-5xl font-semibold">
                    {formatBand(report.diagnostic_band)}
                  </span>
                  <span className="band-num text-sm text-white/75">
                    目标分 {formatBand(report.target_band)}
                  </span>
                </div>
                <p className="mt-4 text-sm leading-7 text-white/90">
                  {report.coach_summary}
                </p>
              </div>
              <div className="flex flex-col justify-between gap-4 bg-white p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs text-[#8A938B]">最大短板</p>
                    <p className="mt-1 text-lg font-semibold text-[#102014]">
                      {report.biggest_gap}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Badge className="bg-[#FCE7E2] text-[#8F3125]">
                      <AlertTriangle className="mr-1 inline" size={12} />
                      标红 {redSentences.length}
                    </Badge>
                    <Badge className="bg-[#FFF3BF] text-[#6F4A00]">
                      <Highlighter className="mr-1 inline" size={12} />
                      标黄 {yellowSentences.length}
                    </Badge>
                  </div>
                </div>
                <div className="rounded-xl bg-[#FAFBF7] px-4 py-3 text-sm leading-6 text-[#5F6B61]">
                  <span className="font-semibold text-[#123D24]">优先改进：</span>
                  {report.priority_fix}
                </div>
                <Button
                  className="w-fit"
                  onClick={() => setActiveTab("preview")}
                  type="button"
                >
                  进入逐句红黄标注
                  <ArrowRight size={15} />
                </Button>
              </div>
            </div>
          </Card>

          {/* 四维得分 */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {criteria.map((item) => (
              <Card key={item.key}>
                <CardContent className="p-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-semibold">{item.name}</p>
                      <p className="text-xs text-[#8A938B]">{item.english}</p>
                    </div>
                    <p className="band-num text-2xl font-semibold text-[#123D24]">
                      {formatBand(item.score)}
                    </p>
                  </div>
                  <div className="mt-3 h-1.5 rounded-full bg-[#E9EEE8]">
                    <div
                      className="h-1.5 rounded-full bg-[#2F6B45]"
                      style={{ width: `${(item.score / 9) * 100}%` }}
                    />
                  </div>
                  <p className="mt-3 text-sm leading-6 text-[#5F6B61]">
                    {item.comment}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <Badge variant="outline">薄弱点标签</Badge>
            {report.weakness_tags.map((item, idx) => (
              <Badge key={`${item.tag}-${idx}`} variant="soft">
                {item.tag}
              </Badge>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="flex items-start gap-3 rounded-2xl border border-[#CFE0CC] bg-[#F3F8F2] p-5 text-sm leading-6">
              <Brain className="mt-0.5 shrink-0 text-[#2F6B45]" size={18} />
              <div>
                <p className="font-semibold text-[#123D24]">私人教练记忆预览</p>
                <p className="text-[#5F6B61]">
                  {report.coach_memory.weakness_pattern} ·{" "}
                  {report.coach_memory.suggested_strategy}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#DDE5DC] bg-[#FAFBF7] p-5 text-sm">
              <div className="flex items-start gap-2.5 text-[#5F6B61]">
                <Lock className="mt-0.5 shrink-0 text-[#2F6B45]" size={16} />
                <span>
                  登录后解锁反思、{report.training_plan.length} 项互动改句判分与 v2 复写提分对比。
                </span>
              </div>
              <Link className="shrink-0" href="/auth/signup?next=/trial/claim">
                <Button size="sm" variant="soft">
                  解锁
                </Button>
              </Link>
            </div>
          </div>

          <p className="flex items-center gap-2 text-xs text-[#7E8881]">
            <CheckCircle2 className="shrink-0 text-[#245B3A]" size={14} />
            AI 诊断仅用于写作训练参考，不代表官方 IELTS 成绩。
          </p>
        </div>
      )}
    </div>
  );
}
