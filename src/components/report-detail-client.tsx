"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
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

import { ReflectionNoteCard } from "@/components/reflection-note-card";
import {
  TrainingPlanCard,
  type PracticeSentence,
} from "@/components/training-plan-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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

function formatDelta(delta: number) {
  return delta > 0 ? `+${delta.toFixed(1)}` : delta.toFixed(1);
}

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
      {/* 可折叠题目条 */}
      <button
        className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[#E9EEE8] bg-white px-4 py-3 text-left transition hover:border-[#CFE0CC]"
        onClick={() => setPromptExpanded((prev) => !prev)}
        type="button"
      >
        <div className="min-w-0">
          <span className="mr-2 text-xs font-semibold text-[#2F6B45]">
            Task 2 题目
          </span>
          <span
            className={cn(
              "text-sm text-[#5F6B61]",
              !promptExpanded && "line-clamp-1 inline-block max-w-[calc(100%-80px)] align-bottom",
            )}
          >
            {props.taskTitle}
          </span>
        </div>
        {promptExpanded ? (
          <ChevronUp className="shrink-0 text-[#8A938B]" size={16} />
        ) : (
          <ChevronDown className="shrink-0 text-[#8A938B]" size={16} />
        )}
      </button>

      {/* 紧凑 Hero 诊断头（整合总分、教练总结、核心短板与主 CTA） */}
      <Card className="overflow-hidden border-[#DDE5DC]">
        <div className="grid lg:grid-cols-[0.9fr_1.1fr]">
          <div className="flex flex-col justify-between bg-[#1F4E30] p-6 text-white">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#CBE6C7]">
                  诊断分数（非官方）
                </p>
                <div className="mt-1 flex items-baseline gap-3">
                  <span className="text-5xl font-semibold">
                    {props.diagnosticBand}
                  </span>
                  <span className="text-sm text-white/75">
                    目标分 {props.targetBand}
                  </span>
                </div>
              </div>
              {props.revisionComparison ? (
                <Badge className="bg-white/15 text-white hover:bg-white/20">
                  v1 → v2：{formatDelta(props.revisionComparison.bandDelta)}
                </Badge>
              ) : null}
            </div>
            <p className="mt-4 text-sm leading-7 text-white/90">
              {props.coachSummary}
            </p>
          </div>

          <div className="flex flex-col justify-between gap-5 bg-white p-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-xs font-medium text-[#8A938B]">最大短板</p>
                <p className="mt-1 text-lg font-semibold text-[#102014]">
                  {props.biggestGap}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                <Badge className="bg-[#FCE7E2] text-[#8F3125]">
                  <AlertTriangle className="mr-1 inline" size={12} />
                  标红 {props.redCount}
                </Badge>
                <Badge className="bg-[#FFF3BF] text-[#6F4A00]">
                  <Highlighter className="mr-1 inline" size={12} />
                  标黄 {props.yellowCount}
                </Badge>
              </div>
            </div>

            <div className="rounded-xl bg-[#FAFBF7] px-4 py-3 text-sm leading-6 text-[#5F6B61]">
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

      {/* 步骤式轻量 Tab（消除长页面信息过载） */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#E9EEE8] pb-3">
        <button
          className={cn(
            "rounded-full px-4 py-2 text-sm font-medium transition",
            activeTab === "overview"
              ? "bg-[#123D24] text-white"
              : "text-[#5F6B61] hover:bg-[#E8F1E7] hover:text-[#123D24]",
          )}
          onClick={() => setActiveTab("overview")}
          type="button"
        >
          四维诊断
        </button>
        <button
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition",
            activeTab === "action"
              ? "bg-[#123D24] text-white"
              : "text-[#5F6B61] hover:bg-[#E8F1E7] hover:text-[#123D24]",
          )}
          onClick={() => setActiveTab("action")}
          type="button"
        >
          反思与互动训练
          {!props.isDemo && todoCount > 0 ? (
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 text-[10px] leading-none",
                activeTab === "action"
                  ? "bg-white/20 text-white"
                  : "bg-[#FCE7E2] text-[#8F3125]",
              )}
            >
              {todoCount}
            </span>
          ) : null}
        </button>
        {props.revisionComparison ? (
          <button
            className={cn(
              "rounded-full px-4 py-2 text-sm font-medium transition",
              activeTab === "revision"
                ? "bg-[#123D24] text-white"
                : "text-[#5F6B61] hover:bg-[#E8F1E7] hover:text-[#123D24]",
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
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {props.criteria.map((item) => (
              <Card key={item.key}>
                <CardContent className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-[#102014]">{item.name}</p>
                      <p className="text-xs text-[#8A938B]">{item.english}</p>
                    </div>
                    <p className="text-2xl font-semibold text-[#123D24]">
                      {item.score}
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

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">薄弱点标签</Badge>
            {props.weaknessTags.map((tag) => (
              <Badge key={tag} variant="soft">
                {tag}
              </Badge>
            ))}
          </div>

          {props.coachMemory ? (
            <div className="flex items-start gap-3 rounded-2xl border border-[#CFE0CC] bg-[#F3F8F2] px-5 py-4 text-sm leading-6">
              <Brain className="mt-0.5 shrink-0 text-[#2F6B45]" size={18} />
              <div className="space-y-0.5">
                <p className="font-semibold text-[#123D24]">
                  私人教练记忆（已同步至下一篇批改上下文）
                </p>
                <p className="text-[#5F6B61]">
                  {props.coachMemory.weaknessPattern
                    ? `模式：${props.coachMemory.weaknessPattern}`
                    : ""}
                  {props.coachMemory.weaknessPattern &&
                  props.coachMemory.suggestedStrategy
                    ? " · "
                    : ""}
                  {props.coachMemory.suggestedStrategy
                    ? `策略：${props.coachMemory.suggestedStrategy}`
                    : ""}
                </p>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {activeTab === "action" ? (
        <div className="grid gap-5 lg:grid-cols-[0.85fr_1.15fr]">
          <ReflectionNoteCard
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
        <Card className="border-[#BBD7B8] bg-[#F3F8F2]">
          <CardContent className="space-y-4 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <p className="font-semibold text-[#123D24]">
                  {props.isDemo
                    ? "示例 v1 → v2 提分对比演示"
                    : "复写提分对比（v1 → v2）"}
                </p>
                <Badge>
                  {props.revisionComparison.parentBand.toFixed(1)} →{" "}
                  {props.diagnosticBand}（
                  {formatDelta(props.revisionComparison.bandDelta)}）
                </Badge>
                <Badge variant="outline">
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
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#2F6B45] hover:underline"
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
                  className="rounded-xl border border-[#DDE5DC] bg-white p-4"
                  key={item.key}
                >
                  <p className="text-xs text-[#5F6B61]">{item.name}</p>
                  <div className="mt-1.5 flex items-baseline justify-between gap-2">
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

      <p className="flex items-center gap-2 text-xs text-[#8A938B]">
        <CheckCircle2 className="shrink-0 text-[#2F6B45]" size={14} />
        This is AI-generated training feedback, not an official IELTS score.
      </p>
    </div>
  );
}
