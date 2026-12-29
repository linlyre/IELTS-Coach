"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Highlighter,
  Lightbulb,
  MousePointerClick,
  X,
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

type UnifiedAnnotationItem =
  | {
      type: "red";
      data: RedSentenceItem;
    }
  | {
      type: "yellow";
      data: YellowSentenceItem;
    };

export function ImprovementPreviewClient({
  criteriaAdvice,
  isGuestTrial = false,
  originalEssay,
  redSentences,
  yellowSentences,
}: {
  criteriaAdvice: CriteriaAdviceItem[];
  isGuestTrial?: boolean;
  originalEssay: string[];
  redSentences: RedSentenceItem[];
  reportId: string;
  yellowSentences: YellowSentenceItem[];
}) {
  const [activeTab, setActiveTab] = useState<"annotations" | "criteria">("annotations");
  const [filterType, setFilterType] = useState<"all" | "red" | "yellow">("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const allItems = useMemo<UnifiedAnnotationItem[]>(
    () => [
      ...redSentences.map((data) => ({ data, type: "red" as const })),
      ...yellowSentences.map((data) => ({ data, type: "yellow" as const })),
    ],
    [redSentences, yellowSentences],
  );

  const filteredItems = useMemo(() => {
    if (filterType === "all") {
      return allItems;
    }

    return allItems.filter((item) => item.type === filterType);
  }, [allItems, filterType]);

  const itemIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    filteredItems.forEach((item, index) => {
      map.set(item.data.id, index);
    });
    return map;
  }, [filteredItems]);

  const selectedIndex =
    selectedId !== null ? (itemIndexMap.get(selectedId) ?? -1) : -1;
  const selectedItem = selectedIndex >= 0 ? filteredItems[selectedIndex] : null;

  const annotations = useMemo<HighlightAnnotation[]>(
    () =>
      filteredItems.map((item) => ({
        id: item.data.id,
        text: item.data.original,
        type: item.type,
      })),
    [filteredItems],
  );

  useEffect(() => {
    if (activeTab !== "annotations" || filteredItems.length === 0) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (event.key === "Escape" && selectedId !== null) {
        setSelectedId(null);
        return;
      }

      if (event.key === "ArrowRight") {
        event.preventDefault();
        const nextIndex =
          selectedIndex >= 0 ? (selectedIndex + 1) % filteredItems.length : 0;
        setSelectedId(filteredItems[nextIndex].data.id);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        const prevIndex =
          selectedIndex >= 0
            ? (selectedIndex - 1 + filteredItems.length) % filteredItems.length
            : filteredItems.length - 1;
        setSelectedId(filteredItems[prevIndex].data.id);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeTab, filteredItems, selectedId, selectedIndex]);

  function handleFilterChange(nextFilter: "all" | "red" | "yellow") {
    setFilterType(nextFilter);
    setSelectedId(null);
  }

  function stepSelection(direction: -1 | 1) {
    if (filteredItems.length === 0) {
      return;
    }

    const nextIndex =
      selectedIndex >= 0
        ? (selectedIndex + direction + filteredItems.length) % filteredItems.length
        : 0;
    const nextId = filteredItems[nextIndex].data.id;
    setSelectedId(nextId);

    const markEl = document.getElementById(`mark-${nextId}`);
    if (markEl) {
      markEl.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  return (
    <div className="space-y-5">
      {/* 顶部极简控制条 */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E9EEE8] bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <button
            className={cn(
              "rounded-full px-4 py-1.5 text-sm font-medium transition",
              activeTab === "annotations"
                ? "bg-[#123D24] text-white"
                : "text-[#5F6B61] hover:bg-[#E8F1E7] hover:text-[#123D24]",
            )}
            onClick={() => setActiveTab("annotations")}
            type="button"
          >
            逐句批注（{allItems.length}）
          </button>
          <button
            className={cn(
              "rounded-full px-4 py-1.5 text-sm font-medium transition",
              activeTab === "criteria"
                ? "bg-[#123D24] text-white"
                : "text-[#5F6B61] hover:bg-[#E8F1E7] hover:text-[#123D24]",
            )}
            onClick={() => setActiveTab("criteria")}
            type="button"
          >
            四维具体建议（{criteriaAdvice.length}）
          </button>
        </div>

        {activeTab === "annotations" ? (
          <div className="flex flex-wrap items-center gap-2">
            <button
              className={cn(
                "rounded-full px-3 py-1 text-xs font-medium transition",
                filterType === "all"
                  ? "bg-[#E8F1E7] text-[#123D24]"
                  : "text-[#5F6B61] hover:bg-[#FAFBF7]",
              )}
              onClick={() => handleFilterChange("all")}
              type="button"
            >
              全部 {allItems.length}
            </button>
            <button
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition",
                filterType === "red"
                  ? "bg-[#FCE7E2] text-[#8F3125]"
                  : "text-[#8F3125]/80 hover:bg-[#FFF4F2]",
              )}
              onClick={() => handleFilterChange("red")}
              type="button"
            >
              <span className="h-2 w-2 rounded-full bg-[#A33F31]" />
              标红 {redSentences.length}
            </button>
            <button
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition",
                filterType === "yellow"
                  ? "bg-[#FFF3BF] text-[#6F4A00]"
                  : "text-[#8A5A00]/80 hover:bg-[#FFF9E8]",
              )}
              onClick={() => handleFilterChange("yellow")}
              type="button"
            >
              <span className="h-2 w-2 rounded-full bg-[#B77900]" />
              标黄 {yellowSentences.length}
            </button>
          </div>
        ) : null}
      </div>

      {activeTab === "criteria" ? (
        <div className="grid gap-4 md:grid-cols-2">
          {criteriaAdvice.map((item, index) => (
            <Card
              className="border-[#E9EEE8] bg-white"
              key={`${item.english}-${index}`}
            >
              <CardContent className="space-y-3 p-5">
                <div className="flex items-center justify-between gap-3">
                  <p className="flex items-center gap-2 font-semibold text-[#102014]">
                    <Lightbulb className="text-[#2F6B45]" size={16} />
                    {item.category}
                  </p>
                  <Badge variant="outline">{item.english}</Badge>
                </div>
                <p className="text-sm leading-6 text-[#5F6B61]">
                  {item.evaluation}
                </p>
                <p className="rounded-xl bg-[#FAFBF7] p-3 text-sm leading-6 text-[#102014]">
                  Evidence: {item.evidence}
                </p>
                <p className="text-sm leading-6 text-[#5F6B61]">
                  <span className="font-medium text-[#123D24]">下一步：</span>
                  {item.nextStep}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <section className="grid gap-5 xl:grid-cols-[1.55fr_1fr]">
          {/* 左侧：沉浸式原文高亮画布 */}
          <Card className="border-[#E9EEE8] bg-white">
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base">原始作文</CardTitle>
                <span className="text-xs text-[#8A938B]">
                  仅显示高亮标注 · 点击任意句子查看 AI 建议
                </span>
              </div>
            </CardHeader>
            <CardContent>
              <div className="rounded-[20px] border border-[#E9EEE8] bg-[#FAFBF7] p-6 sm:p-7">
                {originalEssay.map((paragraph, pIndex) => {
                  const segments = buildHighlightedSegments(paragraph, annotations);

                  return (
                    <p
                      className="mb-5 text-[15px] leading-9 text-[#102014] last:mb-0"
                      key={`paragraph-${pIndex}`}
                    >
                      {segments.map((segment) => {
                        if (!segment.annotation) {
                          return <span key={segment.key}>{segment.text}</span>;
                        }

                        const annId = segment.annotation.id;
                        const isSelected = selectedId === annId;
                        const isRed = segment.annotation.type === "red";
                        const orderNum = (itemIndexMap.get(annId) ?? 0) + 1;

                        return (
                          <mark
                            aria-pressed={isSelected}
                            className={cn(
                              "cursor-pointer rounded-md px-1 py-0.5 transition-all",
                              isRed
                                ? "bg-[#FCE7E2]/90 text-[#8F3125] hover:bg-[#F9CEC4]"
                                : "bg-[#FFF3BF]/95 text-[#6F4A00] hover:bg-[#FDE78C]",
                              isSelected &&
                                (isRed
                                  ? "bg-[#F9CEC4] ring-2 ring-[#A33F31] ring-offset-1"
                                  : "bg-[#FDE78C] ring-2 ring-[#8A5A00] ring-offset-1"),
                            )}
                            id={`mark-${annId}`}
                            key={segment.key}
                            onClick={() =>
                              setSelectedId((prev) => (prev === annId ? null : annId))
                            }
                            onKeyDown={(event) => {
                              if (event.key === "Enter" || event.key === " ") {
                                event.preventDefault();
                                setSelectedId((prev) => (prev === annId ? null : annId));
                              }
                            }}
                            role="button"
                            tabIndex={0}
                          >
                            <span
                              className={cn(
                                "mr-1 inline-flex h-4 min-w-4 -translate-y-0.5 items-center justify-center rounded-full px-1 text-[10px] font-semibold leading-none text-white",
                                isRed ? "bg-[#A33F31]" : "bg-[#A36B00]",
                              )}
                            >
                              {orderNum}
                            </span>
                            {segment.text}
                          </mark>
                        );
                      })}
                    </p>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* 右侧：单点聚焦 AI 建议检视器（绝不平铺长列表） */}
          <aside className="xl:sticky xl:top-6 xl:self-start">
            {selectedItem ? (
              <Card
                className={cn(
                  "shadow-sm transition-all",
                  selectedItem.type === "red"
                    ? "border-[#E9B5AC] bg-[#FFFDFC]"
                    : "border-[#E6D084] bg-[#FFFEF8]",
                )}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        className={
                          selectedItem.type === "red"
                            ? "bg-[#FCE7E2] text-[#8F3125]"
                            : "bg-[#FFF3BF] text-[#6F4A00]"
                        }
                      >
                        {selectedItem.type === "red" ? (
                          <AlertTriangle className="mr-1 inline" size={12} />
                        ) : (
                          <Highlighter className="mr-1 inline" size={12} />
                        )}
                        {selectedItem.type === "red" ? "标红修正" : "标黄升级"} ·{" "}
                        {selectedIndex + 1} / {filteredItems.length}
                      </Badge>
                      <Badge variant="outline">{selectedItem.data.category}</Badge>
                    </div>
                    <button
                      aria-label="关闭当前建议"
                      className="rounded-full p-1 text-[#8A938B] transition hover:bg-[#E9EEE8] hover:text-[#102014]"
                      onClick={() => setSelectedId(null)}
                      type="button"
                    >
                      <X size={16} />
                    </button>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  <div className="rounded-xl border border-[#E9EEE8] bg-[#FAFBF7] p-3.5">
                    <p className="text-xs font-medium text-[#8A938B]">原句</p>
                    <p className="mt-1.5 text-sm leading-6 text-[#5F6B61]">
                      {selectedItem.data.original}
                    </p>
                  </div>

                  <div
                    className={cn(
                      "rounded-xl border p-3.5",
                      selectedItem.type === "red"
                        ? "border-[#F1C8C1] bg-[#FFF4F2]"
                        : "border-[#E8D69A] bg-[#FFF9E8]",
                    )}
                  >
                    <p
                      className={cn(
                        "text-xs font-semibold",
                        selectedItem.type === "red"
                          ? "text-[#A33F31]"
                          : "text-[#8A5A00]",
                      )}
                    >
                      {selectedItem.type === "red" ? "AI 修正建议" : "AI 提分改写"}
                    </p>
                    <p className="mt-1.5 text-sm leading-6 font-semibold text-[#102014]">
                      {selectedItem.type === "red"
                        ? selectedItem.data.aiAnswer
                        : selectedItem.data.aiImprovement}
                    </p>
                  </div>

                  <p className="text-sm leading-6 text-[#5F6B61]">
                    <span
                      className={cn(
                        "font-semibold",
                        selectedItem.type === "red"
                          ? "text-[#A33F31]"
                          : "text-[#6F4A00]",
                      )}
                    >
                      {selectedItem.data.issue}：
                    </span>
                    {selectedItem.type === "red"
                      ? selectedItem.data.explanation
                      : selectedItem.data.whyItWorks}
                  </p>

                  {selectedItem.type === "yellow" && selectedItem.data.practiceTip ? (
                    <p className="rounded-xl bg-[#F3F8F2] px-3.5 py-2.5 text-xs leading-5 text-[#123D24]">
                      <span className="font-semibold">练习提示：</span>
                      {selectedItem.data.practiceTip}
                    </p>
                  ) : null}

                  <div className="flex items-center justify-between gap-2 border-t border-[#E9EEE8] pt-3">
                    <Button
                      disabled={filteredItems.length <= 1}
                      onClick={() => stepSelection(-1)}
                      size="sm"
                      type="button"
                      variant="outline"
                    >
                      <ArrowLeft size={14} />
                      上一处
                    </Button>
                    <span className="text-xs text-[#8A938B]">支持 ← / → / Esc</span>
                    <Button
                      disabled={filteredItems.length <= 1}
                      onClick={() => stepSelection(1)}
                      size="sm"
                      type="button"
                      variant="outline"
                    >
                      下一处
                      <ArrowRight size={14} />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card className="border-dashed border-[#CFE0CC] bg-[#FAFBF7]">
                <CardContent className="space-y-4 p-7 text-center">
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[#E8F1E7] text-[#2F6B45]">
                    <MousePointerClick size={20} />
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-sm font-semibold text-[#123D24]">
                      点击左侧任意标红或标黄句子
                    </p>
                    <p className="text-xs leading-6 text-[#5F6B61]">
                      为了保持版面清爽，AI 建议仅在选中对应标注句后在此展开，共{" "}
                      <strong className="text-[#A33F31]">{redSentences.length}</strong>{" "}
                      处修正、{" "}
                      <strong className="text-[#8A5A00]">{yellowSentences.length}</strong>{" "}
                      处升级。
                    </p>
                  </div>
                  {filteredItems.length > 0 ? (
                    <Button
                      className="w-full"
                      onClick={() => stepSelection(1)}
                      size="sm"
                      type="button"
                    >
                      从第 1 处开始查看
                      <ArrowRight size={14} />
                    </Button>
                  ) : (
                    <p className="text-xs text-[#8A938B]">当前筛选下暂无标注项。</p>
                  )}

                  {isGuestTrial ? (
                    <div className="border-t border-[#E9EEE8] pt-4 text-left">
                      <p className="text-xs leading-5 text-[#5F6B61]">
                        满意本次逐句诊断？免费注册即可永久保存报告并解锁互动改句与 v2 复写。
                      </p>
                      <div className="mt-3 flex flex-col gap-2">
                        <Link href="/auth/signup?next=/trial/claim">
                          <Button className="w-full" size="sm" variant="soft">
                            免费注册并保存报告
                          </Button>
                        </Link>
                      </div>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            )}
          </aside>
        </section>
      )}
    </div>
  );
}
