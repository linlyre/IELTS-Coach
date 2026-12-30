"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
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
import { computeWordDiff } from "@/lib/word-diff";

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
  const [activeTab, setActiveTab] = useState<"annotations" | "criteria">(
    "annotations",
  );
  const [filterType, setFilterType] = useState<"all" | "red" | "yellow">("all");
  const [viewStyle, setViewStyle] = useState<"diff" | "split">("diff");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [pulseKey, setPulseKey] = useState(0);

  // 按原文阅读顺序（从上到下、从左到右）统一排列全部标注，彻底消除 3→4→2→1→5 乱序
  const orderedAllItems = useMemo<UnifiedAnnotationItem[]>(() => {
    const rawItems: UnifiedAnnotationItem[] = [
      ...redSentences.map((data) => ({ data, type: "red" as const })),
      ...yellowSentences.map((data) => ({ data, type: "yellow" as const })),
    ];

    const byId = new Map<string, UnifiedAnnotationItem>();
    for (const item of rawItems) {
      byId.set(item.data.id, item);
    }

    const baseAnnotations: HighlightAnnotation[] = rawItems.map((item) => ({
      id: item.data.id,
      text: item.data.original,
      type: item.type,
    }));

    const seen = new Set<string>();
    const ordered: UnifiedAnnotationItem[] = [];

    for (const paragraph of originalEssay) {
      const segments = buildHighlightedSegments(paragraph, baseAnnotations);
      for (const segment of segments) {
        if (!segment.annotation) {
          continue;
        }
        const id = segment.annotation.id;
        if (!seen.has(id)) {
          seen.add(id);
          const found = byId.get(id);
          if (found) {
            ordered.push(found);
          }
        }
      }
    }

    // 未在原文精确命中的项保底追加到末尾
    for (const item of rawItems) {
      if (!seen.has(item.data.id)) {
        ordered.push(item);
      }
    }

    return ordered;
  }, [originalEssay, redSentences, yellowSentences]);

  // 桌面端默认自动选中第 1 处批注，让投资人与用户一眼看到词级 Diff 检视器
  const [selectedId, setSelectedId] = useState<string | null>(
    () => orderedAllItems[0]?.data.id ?? null,
  );

  const filteredItems = useMemo(() => {
    if (filterType === "all") {
      return orderedAllItems;
    }

    return orderedAllItems.filter((item) => item.type === filterType);
  }, [filterType, orderedAllItems]);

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

  const diffTokens = useMemo(() => {
    if (!selectedItem) {
      return [];
    }
    const revised =
      selectedItem.type === "red"
        ? selectedItem.data.aiAnswer
        : selectedItem.data.aiImprovement;
    return computeWordDiff(selectedItem.data.original, revised);
  }, [selectedItem]);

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
        const nextId = filteredItems[nextIndex].data.id;
        setSelectedId(nextId);
        setPulseKey((k) => k + 1);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        const prevIndex =
          selectedIndex >= 0
            ? (selectedIndex - 1 + filteredItems.length) % filteredItems.length
            : filteredItems.length - 1;
        const prevId = filteredItems[prevIndex].data.id;
        setSelectedId(prevId);
        setPulseKey((k) => k + 1);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeTab, filteredItems, selectedId, selectedIndex]);

  function handleFilterChange(nextFilter: "all" | "red" | "yellow") {
    setFilterType(nextFilter);
    const nextList =
      nextFilter === "all"
        ? orderedAllItems
        : orderedAllItems.filter((item) => item.type === nextFilter);

    // 若当前选中项仍在筛选结果内则保留并自动更新分母；否则选中新列表第 1 处
    if (selectedId && nextList.some((item) => item.data.id === selectedId)) {
      setPulseKey((k) => k + 1);
      return;
    }

    setSelectedId(nextList[0]?.data.id ?? null);
    setPulseKey((k) => k + 1);
  }

  function selectAnnotation(annId: string) {
    setSelectedId(annId);
    setPulseKey((k) => k + 1);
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
    selectAnnotation(nextId);

    const markEl = document.getElementById(`mark-${nextId}`);
    if (markEl) {
      markEl.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  async function copyRevisedSentence(item: UnifiedAnnotationItem) {
    const revised =
      item.type === "red" ? item.data.aiAnswer : item.data.aiImprovement;
    try {
      await navigator.clipboard.writeText(revised);
      setCopiedId(item.data.id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === item.data.id ? null : prev));
      }, 1500);
    } catch {
      // 忽略剪贴板权限拒绝
    }
  }

  return (
    <div className="space-y-5">
      {/* 顶部极简控制条 */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E2E4DC] bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <button
            className={cn(
              "rounded-full px-4 py-1.5 text-sm font-medium transition-colors duration-200",
              activeTab === "annotations"
                ? "bg-[#123D24] text-white"
                : "text-[#5A665E] hover:bg-[#E9F2EC] hover:text-[#123D24]",
            )}
            onClick={() => setActiveTab("annotations")}
            type="button"
          >
            逐句批注（{orderedAllItems.length}）
          </button>
          <button
            className={cn(
              "rounded-full px-4 py-1.5 text-sm font-medium transition-colors duration-200",
              activeTab === "criteria"
                ? "bg-[#123D24] text-white"
                : "text-[#5A665E] hover:bg-[#E9F2EC] hover:text-[#123D24]",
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
                "rounded-full px-3 py-1 text-xs font-medium transition-colors duration-150",
                filterType === "all"
                  ? "bg-[#E9F2EC] text-[#123D24]"
                  : "text-[#5A665E] hover:bg-[#FAF9F5]",
              )}
              onClick={() => handleFilterChange("all")}
              type="button"
            >
              全部 {orderedAllItems.length}
            </button>
            <button
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition-colors duration-150",
                filterType === "red"
                  ? "bg-[#FDF1EF] text-[#B44335] ring-1 ring-[#EFC6BF]"
                  : "text-[#B44335]/85 hover:bg-[#FDF1EF]/70",
              )}
              onClick={() => handleFilterChange("red")}
              type="button"
            >
              <span className="h-2 w-2 rounded-full bg-[#B44335]" />
              标红 {redSentences.length}
            </button>
            <button
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition-colors duration-150",
                filterType === "yellow"
                  ? "bg-[#FEF8E6] text-[#946200] ring-1 ring-[#E8D59C]"
                  : "text-[#946200]/85 hover:bg-[#FEF8E6]/70",
              )}
              onClick={() => handleFilterChange("yellow")}
              type="button"
            >
              <span className="h-2 w-2 rounded-full bg-[#C68B2C]" />
              标黄 {yellowSentences.length}
            </button>
          </div>
        ) : null}
      </div>

      {activeTab === "criteria" ? (
        <div className="animate-academic-enter grid gap-4 md:grid-cols-2">
          {criteriaAdvice.map((item, index) => (
            <Card
              className="border-[#E2E4DC] bg-white"
              key={`${item.english}-${index}`}
            >
              <CardContent className="space-y-3 p-5">
                <div className="flex items-center justify-between gap-3">
                  <p className="flex items-center gap-2 font-semibold text-[#132018]">
                    <Lightbulb className="text-[#245B3A]" size={16} />
                    {item.category}
                  </p>
                  <Badge variant="outline">{item.english}</Badge>
                </div>
                <p className="text-sm leading-6 text-[#5A665E]">
                  {item.evaluation}
                </p>
                <p className="rounded-xl border border-[#EBECE6] bg-[#FAF9F5] p-3 text-sm leading-6 text-[#132018]">
                  <span className="mr-1.5 text-xs font-semibold text-[#7E8881]">
                    原文依据：
                  </span>
                  {item.evidence}
                </p>
                <p className="text-sm leading-6 text-[#5A665E]">
                  <span className="font-medium text-[#123D24]">下一步：</span>
                  {item.nextStep}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <section className="grid gap-5 xl:grid-cols-[1.45fr_1fr]">
          {/* 左侧：沉浸式原文高亮画布（严格按阅读顺序编号） */}
          <Card className="border-[#E2E4DC] bg-white">
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base">原始作文</CardTitle>
                <span className="text-xs text-[#7E8881]">
                  按阅读顺序编号 · 点击任意高亮句查看词级 Diff
                </span>
              </div>
            </CardHeader>
            <CardContent>
              <div className="rounded-[20px] border border-[#EBECE6] bg-[#FAF9F5] p-6 sm:p-7">
                {originalEssay.map((paragraph, pIndex) => {
                  const segments = buildHighlightedSegments(
                    paragraph,
                    annotations,
                  );
                  const containsSelected =
                    selectedId !== null &&
                    segments.some((s) => s.annotation?.id === selectedId);

                  return (
                    <p
                      className={cn(
                        "mb-5 text-[15px] leading-9 text-[#132018] transition-opacity duration-300 last:mb-0",
                        selectedId !== null &&
                          !containsSelected &&
                          "opacity-65 hover:opacity-95",
                      )}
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
                              "cursor-pointer rounded-md box-decoration-clone px-1 py-0.5 transition-colors duration-200",
                              isRed
                                ? "bg-[#FDF1EF] text-[#B44335] hover:bg-[#F8DFDA]"
                                : "bg-[#FEF8E6] text-[#946200] hover:bg-[#FBEEC3]",
                              isSelected &&
                                (isRed
                                  ? "bg-[#F8DFDA] ring-2 ring-[#B44335] ring-offset-1 animate-mark-pulse-red"
                                  : "bg-[#FBEEC3] ring-2 ring-[#946200] ring-offset-1 animate-mark-pulse-yellow"),
                            )}
                            id={`mark-${annId}`}
                            key={`${segment.key}-${isSelected ? pulseKey : 0}`}
                            onClick={() => selectAnnotation(annId)}
                            onKeyDown={(event) => {
                              if (event.key === "Enter" || event.key === " ") {
                                event.preventDefault();
                                selectAnnotation(annId);
                              }
                            }}
                            role="button"
                            tabIndex={0}
                          >
                            <span
                              className={cn(
                                "mr-1 inline-flex h-4 min-w-4 -translate-y-0.5 items-center justify-center rounded-full px-1 text-[10px] font-semibold leading-none text-white",
                                isRed ? "bg-[#B44335]" : "bg-[#C68B2C]",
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

          {/* 右侧：吸顶单点聚焦 AI 词级 Diff 检视器 */}
          <aside className="xl:sticky xl:top-6 xl:self-start">
            {selectedItem ? (
              <Card
                className={cn(
                  "animate-academic-enter shadow-[0_12px_32px_rgba(18,61,36,0.06)] transition-colors duration-200",
                  selectedItem.type === "red"
                    ? "border-[#EFC6BF] bg-white"
                    : "border-[#E8D59C] bg-white",
                )}
                key={`${selectedItem.data.id}-${pulseKey}`}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        className={
                          selectedItem.type === "red"
                            ? "bg-[#FDF1EF] text-[#B44335] ring-1 ring-[#EFC6BF]/70"
                            : "bg-[#FEF8E6] text-[#946200] ring-1 ring-[#E8D59C]/70"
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
                      className="rounded-full p-1 text-[#7E8881] transition hover:bg-[#EBECE6] hover:text-[#132018]"
                      onClick={() => setSelectedId(null)}
                      type="button"
                    >
                      <X size={16} />
                    </button>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  {/* 词级 Diff / 分栏切换 */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex rounded-full border border-[#E2E4DC] bg-[#FAF9F5] p-0.5 text-xs">
                      <button
                        className={cn(
                          "rounded-full px-2.5 py-1 font-medium transition-colors",
                          viewStyle === "diff"
                            ? "bg-white text-[#123D24] shadow-xs"
                            : "text-[#5A665E]",
                        )}
                        onClick={() => setViewStyle("diff")}
                        type="button"
                      >
                        词级对比
                      </button>
                      <button
                        className={cn(
                          "rounded-full px-2.5 py-1 font-medium transition-colors",
                          viewStyle === "split"
                            ? "bg-white text-[#123D24] shadow-xs"
                            : "text-[#5A665E]",
                        )}
                        onClick={() => setViewStyle("split")}
                        type="button"
                      >
                        前后分栏
                      </button>
                    </div>
                    <button
                      className="inline-flex items-center gap-1 rounded-full border border-[#E2E4DC] bg-white px-2.5 py-1 text-xs font-medium text-[#5A665E] transition hover:border-[#245B3A] hover:text-[#123D24]"
                      onClick={() => copyRevisedSentence(selectedItem)}
                      type="button"
                    >
                      {copiedId === selectedItem.data.id ? (
                        <>
                          <Check className="text-[#1D6B42]" size={13} />
                          已复制
                        </>
                      ) : (
                        <>
                          <Copy size={13} />
                          复制改写
                        </>
                      )}
                    </button>
                  </div>

                  {viewStyle === "diff" ? (
                    <div className="rounded-xl border border-[#E2E4DC] bg-[#FAF9F5] p-4">
                      <div className="mb-2 flex items-center gap-3 text-[11px] text-[#7E8881]">
                        <span className="inline-flex items-center gap-1">
                          <span className="inline-block h-2 w-2 rounded-sm bg-[#B44335]/40" />
                          删去/原表达
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="inline-block h-2 w-2 rounded-sm bg-[#1D6B42]/40" />
                          新增/推荐表达
                        </span>
                      </div>
                      <p className="text-[14.5px] leading-7 text-[#132018]">
                        {diffTokens.map((token, idx) => {
                          if (token.type === "del") {
                            return (
                              <del
                                className="rounded bg-[#FDF1EF] px-1 text-[#B44335] line-through decoration-[#B44335]/80 decoration-2"
                                key={idx}
                              >
                                {token.text}
                              </del>
                            );
                          }
                          if (token.type === "ins") {
                            return (
                              <ins
                                className="animate-diff-ins rounded bg-[#EBF7F0] px-1 font-semibold text-[#1D6B42] no-underline"
                                key={idx}
                              >
                                {token.text}
                              </ins>
                            );
                          }
                          return <span key={idx}>{token.text}</span>;
                        })}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="rounded-xl border border-[#EBECE6] bg-[#FAF9F5] p-3.5">
                        <p className="text-xs font-medium text-[#7E8881]">原句</p>
                        <p className="mt-1.5 text-sm leading-6 text-[#5A665E]">
                          {selectedItem.data.original}
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#BBDAC7] bg-[#EBF7F0]/70 p-3.5">
                        <p className="text-xs font-semibold text-[#1D6B42]">
                          {selectedItem.type === "red"
                            ? "AI 修正建议"
                            : "AI 提分改写"}
                        </p>
                        <p className="mt-1.5 text-sm leading-6 font-semibold text-[#132018]">
                          {selectedItem.type === "red"
                            ? selectedItem.data.aiAnswer
                            : selectedItem.data.aiImprovement}
                        </p>
                      </div>
                    </div>
                  )}

                  <p className="text-sm leading-6 text-[#5A665E]">
                    <span
                      className={cn(
                        "font-semibold",
                        selectedItem.type === "red"
                          ? "text-[#B44335]"
                          : "text-[#946200]",
                      )}
                    >
                      {selectedItem.data.issue}：
                    </span>
                    {selectedItem.type === "red"
                      ? selectedItem.data.explanation
                      : selectedItem.data.whyItWorks}
                  </p>

                  {selectedItem.type === "yellow" &&
                  selectedItem.data.practiceTip ? (
                    <p className="rounded-xl border border-[#BBDAC7]/70 bg-[#EBF7F0]/60 px-3.5 py-2.5 text-xs leading-5 text-[#123D24]">
                      <span className="font-semibold">练习提示：</span>
                      {selectedItem.data.practiceTip}
                    </p>
                  ) : null}

                  <div className="flex items-center justify-between gap-2 border-t border-[#EBECE6] pt-3">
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
                    <span className="text-xs text-[#7E8881]">支持 ← / → / Esc</span>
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
              <Card className="border-dashed border-[#C7D3C5] bg-[#FAF9F5]">
                <CardContent className="space-y-4 p-7 text-center">
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[#E9F2EC] text-[#245B3A]">
                    <MousePointerClick size={20} />
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-sm font-semibold text-[#123D24]">
                      点击左侧任意标红或标黄句子
                    </p>
                    <p className="text-xs leading-6 text-[#5A665E]">
                      共{" "}
                      <strong className="text-[#B44335]">
                        {redSentences.length}
                      </strong>{" "}
                      处修正、{" "}
                      <strong className="text-[#946200]">
                        {yellowSentences.length}
                      </strong>{" "}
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
                    <p className="text-xs text-[#7E8881]">当前筛选下暂无标注项。</p>
                  )}

                  {isGuestTrial ? (
                    <div className="border-t border-[#EBECE6] pt-4 text-left">
                      <p className="text-xs leading-5 text-[#5A665E]">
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
