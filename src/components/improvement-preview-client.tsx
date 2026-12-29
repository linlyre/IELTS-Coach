"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Highlighter,
  Lightbulb,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  buildHighlightedSegments,
  type HighlightAnnotation,
} from "@/lib/highlight-matcher";
import { cn } from "@/lib/utils";

type RedSentenceItem = {
  id: string;
  original: string;
  aiAnswer: string;
  issue: string;
  category: string;
  explanation: string;
};

type YellowSentenceItem = {
  id: string;
  original: string;
  aiImprovement: string;
  issue: string;
  category: string;
  whyItWorks: string;
  practiceTip: string;
};

type CriteriaAdviceItem = {
  category: string;
  english: string;
  evaluation: string;
  evidence: string;
  nextStep: string;
};

export function ImprovementPreviewClient({
  criteriaAdvice,
  isGuestTrial = false,
  originalEssay,
  redSentences,
  reportId,
  yellowSentences,
}: {
  criteriaAdvice: CriteriaAdviceItem[];
  isGuestTrial?: boolean;
  originalEssay: string[];
  redSentences: RedSentenceItem[];
  reportId: string;
  yellowSentences: YellowSentenceItem[];
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const annotations = useMemo<HighlightAnnotation[]>(
    () => [
      ...redSentences.map((item) => ({
        id: item.id,
        text: item.original,
        type: "red" as const,
      })),
      ...yellowSentences.map((item) => ({
        id: item.id,
        text: item.original,
        type: "yellow" as const,
      })),
    ],
    [redSentences, yellowSentences],
  );

  function selectAnnotation(id: string, targetPrefix: "card" | "mark") {
    setSelectedId(id);
    const targetElement = document.getElementById(`${targetPrefix}-${id}`);
    if (targetElement) {
      targetElement.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  return (
    <>
      <section className="grid gap-5 xl:grid-cols-[1.05fr_0.95fr]">
        <Card className="xl:sticky xl:top-6 xl:self-start">
          <CardHeader>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle>原始作文提升预览</CardTitle>
              <div className="flex flex-wrap gap-2">
                <Badge className="bg-[#FCE7E2] text-[#8F3125]">
                  标红：错误修正（{redSentences.length}）
                </Badge>
                <Badge className="bg-[#FFF3BF] text-[#6F4A00]">
                  标黄：表达提分（{yellowSentences.length}）
                </Badge>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="rounded-[20px] border border-[#E9EEE8] bg-[#FAFBF7] p-5">
              {originalEssay.map((paragraph, pIndex) => {
                const segments = buildHighlightedSegments(paragraph, annotations);

                return (
                  <p
                    className="mb-5 text-sm leading-8 text-[#102014] last:mb-0"
                    key={`paragraph-${pIndex}`}
                  >
                    {segments.map((segment) => {
                      if (!segment.annotation) {
                        return <span key={segment.key}>{segment.text}</span>;
                      }

                      const isSelected = selectedId === segment.annotation.id;
                      const isRed = segment.annotation.type === "red";

                      return (
                        <mark
                          className={cn(
                            "cursor-pointer rounded-md px-1 py-0.5 transition",
                            isRed
                              ? "bg-[#FCE7E2] text-[#8F3125] hover:bg-[#F9D2C9]"
                              : "bg-[#FFF3BF] text-[#6F4A00] hover:bg-[#FCE892]",
                            isSelected &&
                              (isRed
                                ? "ring-2 ring-[#A33F31] ring-offset-1"
                                : "ring-2 ring-[#8A5A00] ring-offset-1"),
                          )}
                          id={`mark-${segment.annotation.id}`}
                          key={segment.key}
                          onClick={() =>
                            selectAnnotation(segment.annotation!.id, "card")
                          }
                          role="button"
                          tabIndex={0}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              selectAnnotation(segment.annotation!.id, "card");
                            }
                          }}
                        >
                          {segment.text}
                        </mark>
                      );
                    })}
                  </p>
                );
              })}
            </div>
            <p className="flex items-start gap-2 rounded-2xl bg-[#E8F1E7] px-4 py-3 text-sm leading-6 text-[#5F6B61]">
              <CheckCircle2 className="mt-0.5 shrink-0 text-[#2F6B45]" size={18} />
              点击左侧任意高亮句，或右侧任意批改卡片，即可双向联动定位。
            </p>
          </CardContent>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="text-[#A33F31]" size={20} />
                标红句：准确性修正（AI 解答）
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {redSentences.length === 0 ? (
                <p className="text-sm text-[#5F6B61]">
                  本篇暂未发现明显影响理解的标红错误句。
                </p>
              ) : (
                redSentences.map((item, index) => {
                  const isSelected = selectedId === item.id;
                  return (
                    <div
                      className={cn(
                        "cursor-pointer rounded-2xl border p-4 transition",
                        isSelected
                          ? "border-[#A33F31] bg-[#FFF2EF] shadow-sm"
                          : "border-[#F1C8C1] bg-[#FFF8F6] hover:border-[#DE9F94]",
                      )}
                      id={`card-${item.id}`}
                      key={item.id}
                      onClick={() => selectAnnotation(item.id, "mark")}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <Badge className="bg-[#FCE7E2] text-[#8F3125]">
                          红 {index + 1}
                        </Badge>
                        <Badge variant="outline">{item.category}</Badge>
                      </div>
                      <p className="mt-4 text-xs text-[#8A938B]">原句</p>
                      <p className="mt-2 text-sm leading-6 text-[#102014]">
                        {item.original}
                      </p>
                      <p className="mt-4 text-xs text-[#8A938B]">AI 修正</p>
                      <p className="mt-2 text-sm leading-6 font-medium text-[#102014]">
                        {item.aiAnswer}
                      </p>
                      <p className="mt-3 text-sm leading-6 text-[#5F6B61]">
                        <span className="font-medium text-[#A33F31]">
                          {item.issue}：
                        </span>
                        {item.explanation}
                      </p>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Highlighter className="text-[#8A5A00]" size={20} />
                标黄句：提分改写实验室（AI 改进）
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {yellowSentences.length === 0 ? (
                <p className="text-sm text-[#5F6B61]">
                  本篇暂未生成标黄改写建议。
                </p>
              ) : (
                yellowSentences.map((item, index) => {
                  const isSelected = selectedId === item.id;
                  return (
                    <div
                      className={cn(
                        "cursor-pointer rounded-2xl border p-4 transition",
                        isSelected
                          ? "border-[#8A5A00] bg-[#FFF8DC] shadow-sm"
                          : "border-[#E8D69A] bg-[#FFFDF4] hover:border-[#D4BA64]",
                      )}
                      id={`card-${item.id}`}
                      key={item.id}
                      onClick={() => selectAnnotation(item.id, "mark")}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <Badge className="bg-[#FFF3BF] text-[#6F4A00]">
                          黄 {index + 1}
                        </Badge>
                        <Badge variant="outline">{item.category}</Badge>
                      </div>
                      <div className="mt-4 grid gap-4 md:grid-cols-[1fr_28px_1fr]">
                        <div>
                          <p className="text-xs text-[#8A938B]">修改前</p>
                          <p className="mt-2 text-sm leading-6">{item.original}</p>
                        </div>
                        <ArrowRight className="hidden self-center text-[#2F6B45] md:block" />
                        <div>
                          <p className="text-xs text-[#8A938B]">AI 改进</p>
                          <p className="mt-2 text-sm leading-6 font-medium">
                            {item.aiImprovement}
                          </p>
                        </div>
                      </div>
                      <p className="mt-4 text-sm leading-6 text-[#5F6B61]">
                        <span className="font-medium text-[#6F4A00]">
                          {item.issue}：
                        </span>
                        {item.whyItWorks}
                      </p>
                      <p className="mt-3 rounded-xl bg-[#FAFBF7] p-3 text-sm leading-6 text-[#5F6B61]">
                        <span className="font-medium text-[#123D24]">
                          练习提示：
                        </span>
                        {item.practiceTip}
                      </p>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="mt-5 grid gap-5 xl:grid-cols-[1.25fr_0.75fr]">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lightbulb className="text-[#123D24]" size={20} />
              四维分析后的具体评价和建议
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            {criteriaAdvice.map((item, index) => (
              <div
                className="rounded-2xl border border-[#E9EEE8] bg-white p-4"
                key={`${item.english}-${index}`}
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="font-semibold">{item.category}</p>
                  <Badge variant="outline">{item.english}</Badge>
                </div>
                <p className="mt-3 text-sm leading-6 text-[#5F6B61]">
                  {item.evaluation}
                </p>
                <p className="mt-3 rounded-xl bg-[#FAFBF7] p-3 text-sm leading-6 text-[#102014]">
                  Evidence: {item.evidence}
                </p>
                <p className="mt-3 text-sm leading-6 text-[#5F6B61]">
                  <span className="font-medium text-[#123D24]">下一步：</span>
                  {item.nextStep}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="bg-[#E8F1E7]">
          <CardHeader>
            <CardTitle className="text-[#123D24]">
              {isGuestTrial ? "免费注册并保存这份报告" : "完成本次提分闭环"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm leading-6 text-[#5F6B61]">
              {isGuestTrial
                ? "当前报告仅暂存在本机浏览器。免费注册或登录后将自动导入你的作文档案，并解锁 AI 互动改句训练、v2 复写提分对比与长期成长看板。"
                : "看完红黄句与四维证据后，建议立刻回到教练报告写下 2 句反思并完成专项训练任务——这些记录会被注入下一篇作文的 AI 私人教练记忆中。"}
            </p>
            {isGuestTrial ? (
              <div className="flex flex-col gap-3">
                <Link href="/auth/signup?next=/trial/claim">
                  <Button className="w-full">免费注册并保存报告</Button>
                </Link>
                <Link href="/auth/login?next=/trial/claim">
                  <Button className="w-full" variant="outline">
                    已有账号，登录保存
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <Link href={`/report/${reportId}#reflection-section`}>
                  <Button className="w-full">返回报告填写反思</Button>
                </Link>
                <Link href={`/report/${reportId}#training-plan`}>
                  <Button className="w-full" variant="outline">
                    前往专项训练计划
                  </Button>
                </Link>
              </div>
            )}
          </CardContent>
        </Card>
      </section>
    </>
  );
}
