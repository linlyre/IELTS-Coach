"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, Sparkles } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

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

  return (
    <div className="space-y-5">
      <Card className="border-[#CFE0CC] bg-white">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-[#123D24]">
            <Sparkles className="text-[#2F6B45]" size={20} />
            AI 私人教练正在深度诊断你的作文
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#E8F1E7] px-4 py-3 text-sm text-[#123D24]">
            <span className="flex items-center gap-2 font-medium">
              <Loader2 className="animate-spin text-[#2F6B45]" size={16} />
              已用时 {elapsedSeconds} 秒 · 预计 15-40 秒完成，可安心停留或稍后在作文档案查看
            </span>
            <span className="text-xs text-[#5F6B61]">本篇字数：{wordCount} 词</span>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {STAGES.map((stage, index) => {
              const isDone = index < activeStageIndex;
              const isCurrent = index === activeStageIndex;

              return (
                <div
                  className={
                    isDone
                      ? "rounded-2xl border border-[#CFE0CC] bg-[#F3F8F2] p-4"
                      : isCurrent
                        ? "rounded-2xl border border-[#2F6B45] bg-[#FAFBF7] p-4 shadow-sm"
                        : "rounded-2xl border border-[#E9EEE8] bg-[#FAFBF7]/60 p-4 opacity-70"
                  }
                  key={stage.title}
                >
                  <div className="flex items-center gap-2">
                    {isDone ? (
                      <CheckCircle2 className="text-[#2F6B45]" size={18} />
                    ) : isCurrent ? (
                      <Loader2 className="animate-spin text-[#2F6B45]" size={18} />
                    ) : (
                      <span className="inline-block h-4 w-4 rounded-full border-2 border-[#C7D3C5]" />
                    )}
                    <p className="font-semibold text-[#102014]">{stage.title}</p>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-[#5F6B61]">
                    {stage.detail}
                  </p>
                </div>
              );
            })}
          </div>

          {pollError ? (
            <p className="text-xs text-[#8A5A00]">{pollError}</p>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">本次提交题目</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-7 text-[#5F6B61]">{prompt}</p>
        </CardContent>
      </Card>
    </div>
  );
}
