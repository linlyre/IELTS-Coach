"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Lightbulb, Loader2, Sparkles } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { writingTips } from "@/lib/mock-data";

const STAGES = [
  {
    detail: "识别 Task 2 题型、立场与核心限定词，校验论点覆盖度",
    title: "审题与结构解析",
  },
  {
    detail: "对照 TR / CC / LR / GRA 四维评分标准并执行雅思 0.5 进位校准",
    title: "四维评分校准",
  },
  {
    detail: "逐句定位语法准确性问题（标红）与表达提分空间（标黄）",
    title: "逐句红黄标注",
  },
  {
    detail: "结合历史弱项与教练记忆生成反思问题和专项复训计划",
    title: "生成复训计划",
  },
] as const;

export function ReportPendingView({
  prompt,
  reportId,
  wordCount,
}: {
  prompt: string;
  reportId: string;
  wordCount: number;
}) {
  const router = useRouter();
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [pollError, setPollError] = useState("");

  useEffect(() => {
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);

    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;

    async function checkStatus() {
      try {
        const response = await fetch(`/api/reports/${reportId}/status`, {
          cache: "no-store",
        });
        if (!response.ok) {
          if (active && response.status >= 500) {
            setPollError("暂时无法获取状态，正在自动重试...");
          }
          return;
        }

        const payload = (await response.json()) as {
          status?: "pending" | "completed" | "failed";
        };

        if (!active) {
          return;
        }

        setPollError("");

        if (payload.status === "completed" || payload.status === "failed") {
          router.refresh();
        }
      } catch {
        if (active) {
          setPollError("网络波动，正在重新连接...");
        }
      }
    }

    void checkStatus();
    const interval = window.setInterval(checkStatus, 2000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [reportId, router]);

  const activeStageIndex = Math.min(
    STAGES.length - 1,
    Math.floor(elapsedSeconds / 6),
  );
  const progressPercent = Math.min(
    92,
    Math.max(12, Math.round((elapsedSeconds / 32) * 100)),
  );
  const activeTipIndex = Math.floor(elapsedSeconds / 6) % writingTips.length;

  return (
    <div className="space-y-5">
      <Card className="border-[#E2E4DC] bg-white">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-[#123D24]">
            <Sparkles className="text-[#245B3A]" size={20} />
            AI 私人教练正在深度诊断你的作文
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#E9F2EC] px-4 py-3 text-sm text-[#123D24]">
              <span className="flex items-center gap-2 font-medium">
                <Loader2 className="animate-spin text-[#245B3A]" size={16} />
                <span className="band-num">
                  已用时 {elapsedSeconds} 秒 · 预计 15-40 秒完成，可安心停留或稍后在作文档案查看
                </span>
              </span>
              <span className="band-num text-xs text-[#5A665E]">
                本篇字数：{wordCount} 词
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#E2E4DC]">
              <div
                className="shimmer-overlay h-full rounded-full bg-[#245B3A] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {STAGES.map((stage, index) => {
              const isDone = index < activeStageIndex;
              const isCurrent = index === activeStageIndex;

              return (
                <div
                  className={
                    isDone
                      ? "rounded-2xl border border-[#BBDAC7] bg-[#EBF7F0] p-4 transition-all duration-300"
                      : isCurrent
                        ? "rounded-2xl border border-[#245B3A] bg-[#FAF9F5] p-4 shadow-sm transition-all duration-300"
                        : "rounded-2xl border border-[#EBECE6] bg-[#FAF9F5]/60 p-4 opacity-70 transition-all duration-300"
                  }
                  key={stage.title}
                >
                  <div className="flex items-center gap-2">
                    {isDone ? (
                      <CheckCircle2
                        className="animate-pop-check text-[#1D6B42]"
                        size={18}
                      />
                    ) : isCurrent ? (
                      <Loader2 className="animate-spin text-[#245B3A]" size={18} />
                    ) : (
                      <span className="inline-block h-4 w-4 rounded-full border-2 border-[#E2E4DC]" />
                    )}
                    <p className="font-semibold text-[#132018]">{stage.title}</p>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-[#5A665E]">
                    {stage.detail}
                  </p>
                </div>
              );
            })}
          </div>

          <div
            className="animate-academic-enter flex items-start gap-3 rounded-2xl border border-[#E8D59C] bg-[#FBF4E4]/75 px-4 py-3.5 text-sm text-[#132018]"
            key={activeTipIndex}
          >
            <Lightbulb className="mt-0.5 shrink-0 text-[#8A5B0E]" size={17} />
            <div>
              <p className="text-xs font-semibold text-[#8A5B0E]">考官写作锦囊</p>
              <p className="mt-0.5 leading-6 text-[#5A665E]">
                {writingTips[activeTipIndex]}
              </p>
            </div>
          </div>

          {elapsedSeconds >= 90 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E4DC] bg-[#FAF9F5] px-4 py-3 text-xs text-[#5A665E]">
              <span>等待时间较长，可能仍在处理或已超时。可手动刷新检查最新状态。</span>
              <button
                className="rounded-full border border-[#245B3A]/40 bg-white px-3 py-1 font-medium text-[#123D24] transition hover:bg-[#E9F2EC]"
                onClick={() => router.refresh()}
                type="button"
              >
                手动刷新状态
              </button>
            </div>
          ) : null}

          {pollError ? (
            <p className="text-xs text-[#946200]">{pollError}</p>
          ) : null}
        </CardContent>
      </Card>

      <Card className="border-[#E2E4DC]">
        <CardHeader>
          <CardTitle className="text-base">本次提交题目</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-7 text-[#5A665E]">{prompt}</p>
        </CardContent>
      </Card>
    </div>
  );
}
