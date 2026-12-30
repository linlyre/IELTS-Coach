"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Brain,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Highlighter,
  PenLine,
  Sparkles,
} from "lucide-react";

import { AnimatedBand } from "@/components/animated-band";
import { CriteriaRadarChart } from "@/components/charts";
import { ReflectionNoteCard } from "@/components/reflection-note-card";
import {
  TrainingPlanCard,
  type PracticeSentence,
} from "@/components/training-plan-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatBand, formatBandDelta } from "@/lib/format-band";
import type { DrillAiFeedback, RevisionComparison } from "@/lib/report-data";
import { cn } from "@/lib/utils";

type ReportDetailProps = {
  biggestGap: string;
  coachMemory: {
    weaknessPattern: string;
    suggestedStrategy: string;
  } | null;
  coachSummary: string;
  criteria: Array<{
    key: string;
    name: string;
    english: string;
    score: number;
    comment: string;
  }>;
  diagnosticBand: number | string;
  essayId: string;
  isDemo: boolean;
  practiceSentences: PracticeSentence[];
  priorityFix: string;
  redCount: number;
  reflectionCompleted: boolean;
  reflectionNote: string;
  reflectionNoteId: string | null;
  reflectionQuestions: string[];
  reportId: string;
  revisionComparison: RevisionComparison | null;
  targetBand: number | string;
  taskTitle: string;
  trainingPlan: Array<{
    id: string;
    title: string;
    description: string;
    estimatedMinutes: number;
    focusArea: string;
    status: string;
    rawStatus: "pending" | "completed";
    userSubmission: string | null;
    aiFeedback: DrillAiFeedback | null;
  }>;
  weaknessTags: string[];
  yellowCount: number;
};

export function ReportDetailClient(props: ReportDetailProps) {
  const [activeTab, setActiveTab] = useState<"overview" | "action" | "revision">(
    "overview",
  );
  const [promptExpanded, setPromptExpanded] = useState(false);
  const [drillStatusOverrides, setDrillStatusOverrides] = useState<
    Record<string, "pending" | "completed">
  >({});
  const [reflectionCompletedOverride, setReflectionCompletedOverride] = useState<
    boolean | null
  >(null);

  const pendingDrillsCount = props.trainingPlan.filter((task) => {
    const override = drillStatusOverrides[task.id];
    if (override) {
      return override !== "completed";
    }
    return task.rawStatus !== "completed" && task.status !== "已完成";
  }).length;
  const isReflectionCompleted =
    reflectionCompletedOverride ?? props.reflectionCompleted;
  const todoCount = pendingDrillsCount + (isReflectionCompleted ? 0 : 1);

  const targetNumeric = useMemo(() => {
    const n = Number(props.targetBand);
    return Number.isFinite(n) ? n : 7.0;
  }, [props.targetBand]);

  const radarData = useMemo(
    () =>
      props.criteria.map((item) => ({
        name: item.key,
        score: item.score,
        target: targetNumeric,
      })),
    [props.criteria, targetNumeric],
  );

  useEffect(() => {
    function syncHashTab() {
      const hash = window.location.hash;
      if (hash === "#training-plan" || hash === "#reflection-section") {
        setActiveTab("action");
        window.setTimeout(() => {
          const target = document.getElementById(hash.slice(1));
          target?.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 60);
      }
    }

    const timer = window.setTimeout(syncHashTab, 0);
    window.addEventListener("hashchange", syncHashTab);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("hashchange", syncHashTab);
    };
  }, []);

  return (
    <div className="space-y-5">
      {/* 可折叠题目条（修复孤字折行） */}
      <button
        className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[#E2E4DC] bg-white px-4 py-3 text-left transition-colors duration-200 hover:border-[#245B3A]/40"
        onClick={() => setPromptExpanded((prev) => !prev)}
        type="button"
      >
        <div className="flex min-w-0 flex-1 items-start gap-2.5">
          <span className="mt-0.5 shrink-0 rounded-full bg-[#E9F2EC] px-2 py-0.5 text-[11px] font-semibold text-[#123D24]">
            Task 2 题目
          </span>
          <span
            className={cn(
              "min-w-0 flex-1 text-sm leading-6 text-[#5A665E]",
              !promptExpanded && "truncate",
            )}
          >
            {props.taskTitle}
          </span>
        </div>
        {promptExpanded ? (
          <ChevronUp className="shrink-0 text-[#7E8881]" size={16} />
        ) : (
          <ChevronDown className="shrink-0 text-[#7E8881]" size={16} />
        )}
      </button>

      {/* 牛津书房 · 紧凑 Hero 诊断头 */}
      <Card className="overflow-hidden border-[#E2E4DC]">
        <div className="grid lg:grid-cols-[0.88fr_1.12fr]">
          <div className="relative flex flex-col justify-between overflow-hidden bg-[#163D26] p-6 text-white">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-[#C68B2C]/20 blur-3xl"
            />
            <div className="relative flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#CBE0D2]">
                  诊断分数（非官方）
                </p>
                <div className="mt-1 flex items-baseline gap-3">
                  <AnimatedBand
                    className="font-serif text-5xl font-semibold tracking-tight"
                    from={
                      props.revisionComparison
                        ? props.revisionComparison.parentBand
                        : undefined
                    }
                    value={props.diagnosticBand}
                  />
                  <span className="band-num text-sm text-white/75">
                    目标分 {formatBand(props.targetBand)}
                  </span>
                </div>
              </div>
              {props.revisionComparison ? (
                <Badge className="gold-sheen-badge band-num bg-[#FBF4E4] text-[#8A5B0E]">
                  v1 → v2 · {formatBandDelta(props.revisionComparison.bandDelta)}
                </Badge>
              ) : null}
            </div>
            <p className="relative mt-4 text-sm leading-7 text-white/90">
              {props.coachSummary}
            </p>
          </div>

          <div className="flex flex-col justify-between gap-5 bg-white p-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-xs font-medium text-[#7E8881]">最大短板</p>
                <p className="mt-1 text-lg font-semibold text-[#132018]">
                  {props.biggestGap}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                <Badge className="bg-[#FDF1EF] text-[#B44335] ring-1 ring-[#EFC6BF]/70">
                  <AlertTriangle className="mr-1 inline" size={12} />
                  标红 {props.redCount}
                </Badge>
                <Badge className="bg-[#FEF8E6] text-[#946200] ring-1 ring-[#E8D59C]/70">
                  <Highlighter className="mr-1 inline" size={12} />
                  标黄 {props.yellowCount}
                </Badge>
              </div>
            </div>

            <div className="rounded-xl border border-[#EBECE6] bg-[#FAF9F5] px-4 py-3 text-sm leading-6 text-[#5A665E]">
              <span className="font-semibold text-[#123D24]">优先改进：</span>
              {props.priorityFix}
            </div>

            <div className="flex flex-wrap gap-3">
              <Link href={`/report/${props.reportId}/preview`}>
                <Button>
                  查看逐句红黄标注
                  <ArrowUpRight size={15} />
                </Button>
              </Link>
              {props.isDemo ? (
                <Link href="/trial">
                  <Button variant="outline">
                    <Sparkles size={15} />
                    免注册诊断我的作文
                  </Button>
                </Link>
              ) : (
                <Link href={`/write?revise=${props.essayId}`}>
                  <Button variant="outline">
                    <PenLine size={15} />
                    修改重写（v2）
                  </Button>
                </Link>
              )}
              <Button
                onClick={() => setActiveTab("action")}
                type="button"
                variant="soft"
              >
                去反思与训练
                {todoCount > 0 ? `（${todoCount}）` : ""}
              </Button>
            </div>
          </div>
        </div>
      </Card>

      {/* 步骤式轻量 Tab */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#EBECE6] pb-3">
        <button
          className={cn(
            "rounded-full px-4 py-2 text-sm font-medium transition-colors duration-200",
            activeTab === "overview"
              ? "bg-[#123D24] text-white"
              : "text-[#5A665E] hover:bg-[#E9F2EC] hover:text-[#123D24]",
          )}
          onClick={() => setActiveTab("overview")}
          type="button"
        >
          四维诊断
        </button>
        <button
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-colors duration-200",
            activeTab === "action"
              ? "bg-[#123D24] text-white"
              : "text-[#5A665E] hover:bg-[#E9F2EC] hover:text-[#123D24]",
          )}
          onClick={() => setActiveTab("action")}
          type="button"
        >
          反思与互动训练
          {!props.isDemo && todoCount > 0 ? (
            <span
              className={cn(
                "band-num rounded-full px-1.5 py-0.5 text-[10px] leading-none",
                activeTab === "action"
                  ? "bg-white/20 text-white"
                  : "bg-[#FDF1EF] text-[#B44335]",
              )}
            >
              {todoCount}
            </span>
          ) : null}
        </button>
        {props.revisionComparison ? (
          <button
            className={cn(
              "rounded-full px-4 py-2 text-sm font-medium transition-colors duration-200",
              activeTab === "revision"
                ? "bg-[#123D24] text-white"
                : "text-[#5A665E] hover:bg-[#E9F2EC] hover:text-[#123D24]",
            )}
            onClick={() => setActiveTab("revision")}
            type="button"
          >
            {props.isDemo ? "示例 v1 → v2 对比" : "v1 → v2 提分对比"}
          </button>
        ) : null}
      </div>

      {/* Tab 内容 */}
      {activeTab === "overview" ? (
        <div className="animate-academic-enter space-y-4">
          <div className="grid gap-4 xl:grid-cols-[310px_minmax(0,1fr)]">
            <Card className="border-[#E2E4DC] bg-white">
              <CardHeader className="pb-1">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-sm font-semibold">
                    四维能力雷达
                  </CardTitle>
                  <span className="band-num text-[11px] text-[#7E8881]">
                    虚线 = 目标 {formatBand(targetNumeric)}
                  </span>
                </div>
              </CardHeader>
              <CardContent className="pt-0">
                <CriteriaRadarChart data={radarData} />
              </CardContent>
            </Card>

            <div className="grid gap-4 sm:grid-cols-2">
              {props.criteria.map((item) => {
                const gapToTarget = item.score - targetNumeric;
                const isWeak = gapToTarget <= -1.0;

                return (
                  <Card
                    className={cn(
                      "border-[#E2E4DC] bg-white transition-colors",
                      isWeak && "border-[#E8D59C]",
                    )}
                    key={item.key}
                  >
                    <CardContent className="p-5">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold text-[#132018]">
                            {item.name}
                          </p>
                          <p className="text-xs text-[#7E8881]">{item.english}</p>
                        </div>
                        <p className="band-num text-2xl font-semibold text-[#123D24]">
                          {formatBand(item.score)}
                        </p>
                      </div>
                      <div className="relative mt-3 h-2 rounded-full bg-[#EBECE6]">
                        <div
                          className={cn(
                            "h-2 rounded-full transition-all duration-500",
                            isWeak ? "bg-[#C68B2C]" : "bg-[#245B3A]",
                          )}
                          style={{ width: `${(item.score / 9) * 100}%` }}
                        />
                        <span
                          aria-hidden="true"
                          className="absolute -top-0.5 bottom-0 w-0.5 rounded-full bg-[#132018]/40"
                          style={{ left: `${(targetNumeric / 9) * 100}%` }}
                          title={`目标分 ${formatBand(targetNumeric)}`}
                        />
                      </div>
                      <p className="mt-3 text-sm leading-6 text-[#5A665E]">
                        {item.comment}
                      </p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">薄弱点标签</Badge>
            {props.weaknessTags.map((tag) => (
              <Badge key={tag} variant="soft">
                {tag}
              </Badge>
            ))}
          </div>

          {props.coachMemory ? (
            <div className="flex items-start gap-3 rounded-2xl border border-[#BBDAC7] bg-[#EBF7F0]/70 px-5 py-4 text-sm leading-6">
              <Brain className="mt-0.5 shrink-0 text-[#1D6B42]" size={18} />
              <div className="space-y-0.5">
                <p className="font-semibold text-[#123D24]">
                  私人教练记忆（已同步至下一篇批改上下文）
                </p>
                <p className="text-[#5A665E]">
                  {props.coachMemory.weaknessPattern
                    ? `识别模式：${props.coachMemory.weaknessPattern}`
                    : ""}
                  {props.coachMemory.weaknessPattern &&
                  props.coachMemory.suggestedStrategy
                    ? " · "
                    : ""}
                  {props.coachMemory.suggestedStrategy
                    ? `后续策略：${props.coachMemory.suggestedStrategy}`
                    : ""}
                </p>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {activeTab === "action" ? (
        <div className="animate-academic-enter grid gap-5 lg:grid-cols-[0.85fr_1.15fr] lg:items-start">
          <ReflectionNoteCard
            demoPreviewMode={props.isDemo}
            disabled={props.isDemo}
            initialNote={props.reflectionNote}
            onSaved={(completed) => setReflectionCompletedOverride(completed)}
            questions={props.reflectionQuestions}
            reflectionId={props.reflectionNoteId}
          />
          <TrainingPlanCard
            demoPreviewMode={props.isDemo}
            disabled={props.isDemo}
            onStatusChange={(taskId, status) =>
              setDrillStatusOverrides((prev) => ({ ...prev, [taskId]: status }))
            }
            practiceSentences={props.practiceSentences}
            tasks={props.trainingPlan}
          />
        </div>
      ) : null}

      {activeTab === "revision" && props.revisionComparison ? (
        <Card className="animate-academic-enter border-[#BBDAC7] bg-[#EBF7F0]/60">
          <CardContent className="space-y-4 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <p className="font-semibold text-[#123D24]">
                  {props.isDemo
                    ? "示例 v1 → v2 提分对比演示"
                    : "复写提分对比（v1 → v2）"}
                </p>
                <Badge className="gold-sheen-badge band-num bg-[#FBF4E4] text-[#8A5B0E]">
                  {formatBand(props.revisionComparison.parentBand)} →{" "}
                  {formatBand(props.diagnosticBand)}（
                  {formatBandDelta(props.revisionComparison.bandDelta)}）
                </Badge>
                <Badge className="band-num" variant="outline">
                  标红错句：{props.revisionComparison.parentRedCount} →{" "}
                  {props.revisionComparison.currentRedCount}
                </Badge>
              </div>
              {props.isDemo ? (
                <Link href="/trial">
                  <Button size="sm" variant="outline">
                    免费体验诊断我的作文
                    <ArrowUpRight size={14} />
                  </Button>
                </Link>
              ) : (
                <Link
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#245B3A] hover:underline"
                  href={`/report/${props.revisionComparison.parentReportId}`}
                >
                  查看 v1 原报告
                  <ArrowUpRight size={14} />
                </Link>
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {props.revisionComparison.criteriaDeltas.map((item) => (
                <div
                  className="rounded-xl border border-[#E2E4DC] bg-white p-4"
                  key={item.key}
                >
                  <p className="text-xs text-[#5A665E]">{item.name}</p>
                  <div className="band-num mt-1.5 flex items-baseline justify-between gap-2">
                    <span className="text-sm font-medium text-[#132018]">
                      {formatBand(item.previous)} → {formatBand(item.current)}
                    </span>
                    <span
                      className={
                        item.delta > 0
                          ? "text-xs font-semibold text-[#1D6B42]"
                          : item.delta < 0
                            ? "text-xs font-semibold text-[#B44335]"
                            : "text-xs text-[#7E8881]"
                      }
                    >
                      {formatBandDelta(item.delta)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : null}

      <p className="flex items-center gap-2 text-xs text-[#7E8881]">
        <CheckCircle2 className="shrink-0 text-[#245B3A]" size={14} />
        AI 诊断仅用于写作训练参考，不代表官方 IELTS 成绩。
      </p>
    </div>
  );
}
