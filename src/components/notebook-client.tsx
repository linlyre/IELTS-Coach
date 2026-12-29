"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  Eye,
  Layers,
  List,
  RotateCcw,
  Search,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { NotebookData, NotebookEntryType } from "@/lib/notebook-data";
import type { CanonicalCriterion } from "@/lib/weakness-taxonomy";

const TYPE_FILTERS: Array<{ value: "all" | NotebookEntryType; label: string }> = [
  { label: "全部", value: "all" },
  { label: "语法错题（红句）", value: "red" },
  { label: "表达升级（黄句）", value: "yellow" },
  { label: "我的通过佳句", value: "drill_passed" },
];

const CRITERIA_FILTERS: Array<{ value: "all" | CanonicalCriterion; label: string }> = [
  { label: "全部维度", value: "all" },
  { label: "TR 任务回应", value: "Task Response" },
  { label: "CC 连贯衔接", value: "Coherence & Cohesion" },
  { label: "LR 词汇资源", value: "Lexical Resource" },
  { label: "GRA 语法准确", value: "Grammar Range & Accuracy" },
];

function getTypeBadgeMeta(type: NotebookEntryType) {
  if (type === "red") {
    return { className: "bg-[#FCE7E2] text-[#8F3125]", label: "语法错题" };
  }

  if (type === "yellow") {
    return { className: "bg-[#FFF3BF] text-[#6F4A00]", label: "表达升级" };
  }

  return { className: "bg-[#E8F1E7] text-[#123D24]", label: "我的通过佳句" };
}

export function NotebookClient({ data }: { data: NotebookData }) {
  const [viewMode, setViewMode] = useState<"list" | "flashcard">("list");
  const [typeFilter, setTypeFilter] = useState<"all" | NotebookEntryType>("all");
  const [criteriaFilter, setCriteriaFilter] = useState<"all" | CanonicalCriterion>("all");
  const [search, setSearch] = useState("");
  const [cardIndex, setCardIndex] = useState(0);
  const [isRevealed, setIsRevealed] = useState(false);
  const [masteredIds, setMasteredIds] = useState<string[]>([]);

  const filteredEntries = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return data.entries.filter((entry) => {
      if (typeFilter !== "all" && entry.type !== typeFilter) {
        return false;
      }

      if (criteriaFilter !== "all" && entry.category !== criteriaFilter) {
        return false;
      }

      if (keyword) {
        const hay = `${entry.original} ${entry.improved} ${entry.issue} ${entry.explanation} ${entry.essayTitle}`.toLowerCase();
        if (!hay.includes(keyword)) {
          return false;
        }
      }

      return true;
    });
  }, [criteriaFilter, data.entries, search, typeFilter]);

  const safeCardIndex =
    filteredEntries.length > 0 ? cardIndex % filteredEntries.length : 0;
  const activeCard = filteredEntries[safeCardIndex] ?? null;
  const masteredCount = filteredEntries.filter((entry) =>
    masteredIds.includes(entry.id),
  ).length;

  function resetFlashcardCursor() {
    setCardIndex(0);
    setIsRevealed(false);
  }

  function handleMarkMastered(id: string) {
    setMasteredIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setIsRevealed(false);
    if (filteredEntries.length > 1) {
      setCardIndex((prev) => (prev + 1) % filteredEntries.length);
    }
  }

  function handleKeepReviewing() {
    setIsRevealed(false);
    if (filteredEntries.length > 1) {
      setCardIndex((prev) => (prev + 1) % filteredEntries.length);
    }
  }

  if (data.entries.length === 0) {
    return (
      <Card className="mx-auto max-w-2xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BookOpenCheck className="text-[#2F6B45]" size={20} />
            句型与错题本还是空的
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm leading-6 text-[#5F6B61]">
            完成第一篇 Task 2 诊断报告后，所有标红语法错题、标黄高分改写句以及你互动练习通过的佳句，都会自动跨篇沉淀到这里，方便考前碎片时间用闪卡反复刷。
          </p>
          <Link href="/write">
            <Button>开始第一篇写作训练</Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-[#5F6B61]">累计沉淀句型</p>
            <p className="mt-2 text-4xl font-semibold text-[#123D24]">
              {data.summary.total}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-[#5F6B61]">语法错题（红句）</p>
            <p className="mt-2 text-4xl font-semibold text-[#A33F31]">
              {data.summary.redCount}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-[#5F6B61]">表达升级（黄句）</p>
            <p className="mt-2 text-4xl font-semibold text-[#8A5A00]">
              {data.summary.yellowCount}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-[#5F6B61]">互动通过佳句</p>
            <p className="mt-2 text-4xl font-semibold text-[#2F6B45]">
              {data.summary.drillPassedCount}
            </p>
          </CardContent>
        </Card>
      </section>

      <Card>
        <CardContent className="space-y-4 p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap gap-2">
              {TYPE_FILTERS.map((item) => (
                <button
                  className={
                    typeFilter === item.value
                      ? "rounded-full bg-[#2F6B45] px-4 py-1.5 text-xs font-medium text-white"
                      : "rounded-full border border-[#DDE5DC] bg-white px-4 py-1.5 text-xs font-medium text-[#5F6B61] hover:border-[#2F6B45]"
                  }
                  key={item.value}
                  onClick={() => {
                    setTypeFilter(item.value);
                    resetFlashcardCursor();
                  }}
                  type="button"
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                onClick={() => setViewMode("list")}
                size="sm"
                type="button"
                variant={viewMode === "list" ? "default" : "outline"}
              >
                <List size={15} />
                列表检索
              </Button>
              <Button
                onClick={() => {
                  setViewMode("flashcard");
                  resetFlashcardCursor();
                }}
                size="sm"
                type="button"
                variant={viewMode === "flashcard" ? "default" : "outline"}
              >
                <Layers size={15} />
                考前闪卡复习
              </Button>
            </div>
          </div>

          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap gap-2">
              {CRITERIA_FILTERS.map((item) => (
                <button
                  className={
                    criteriaFilter === item.value
                      ? "rounded-lg bg-[#E8F1E7] px-3 py-1 text-xs font-semibold text-[#123D24]"
                      : "rounded-lg px-3 py-1 text-xs text-[#5F6B61] hover:bg-[#FAFBF7]"
                  }
                  key={item.value}
                  onClick={() => {
                    setCriteriaFilter(item.value);
                    resetFlashcardCursor();
                  }}
                  type="button"
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="relative w-full md:w-72">
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8A938B]"
                size={16}
              />
              <Input
                className="pl-9"
                onChange={(event) => {
                  setSearch(event.target.value);
                  resetFlashcardCursor();
                }}
                placeholder="搜索原句、改写或问题..."
                value={search}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {filteredEntries.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center text-sm text-[#5F6B61]">
            当前筛选条件下没有匹配记录，请尝试切换分类或清空搜索关键词。
          </CardContent>
        </Card>
      ) : viewMode === "flashcard" && activeCard ? (
        <div className="mx-auto max-w-3xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[#5F6B61]">
            <span>
              第 <strong className="text-[#123D24]">{safeCardIndex + 1}</strong> /{" "}
              {filteredEntries.length} 张
            </span>
            <span>
              本轮已掌握{" "}
              <strong className="text-[#2F6B45]">{masteredCount}</strong> /{" "}
              {filteredEntries.length}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-[#E9EEE8]">
            <div
              className="h-full bg-[#2F6B45] transition-all"
              style={{
                width: `${Math.round((masteredCount / filteredEntries.length) * 100)}%`,
              }}
            />
          </div>

          <Card className="border-[#CFE0CC] bg-white shadow-sm">
            <CardContent className="space-y-6 p-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge className={getTypeBadgeMeta(activeCard.type).className}>
                    {getTypeBadgeMeta(activeCard.type).label}
                  </Badge>
                  <Badge variant="outline">{activeCard.category}</Badge>
                  <Badge variant="outline">{activeCard.issue}</Badge>
                </div>
                <span className="text-xs text-[#8A938B]">
                  来自：{activeCard.essayTitle}
                </span>
              </div>

              <div>
                <p className="text-xs font-medium text-[#8A938B]">
                  原句（先在脑中尝试修正/升级）
                </p>
                <p className="mt-3 text-lg leading-8 font-medium text-[#102014]">
                  {activeCard.original}
                </p>
              </div>

              {isRevealed ? (
                <div className="space-y-4 rounded-2xl border border-[#CFE0CC] bg-[#F3F8F2] p-5">
                  <div>
                    <p className="text-xs font-semibold text-[#2F6B45]">
                      参考改写 / 我的佳句
                    </p>
                    <p className="mt-2 text-base leading-7 font-semibold text-[#123D24]">
                      {activeCard.improved}
                    </p>
                  </div>
                  {activeCard.explanation ? (
                    <p className="text-sm leading-6 text-[#5F6B61]">
                      {activeCard.explanation}
                    </p>
                  ) : null}
                  {activeCard.practiceTip ? (
                    <p className="rounded-xl bg-white/80 px-3 py-2 text-xs leading-5 text-[#123D24]">
                      练习提示：{activeCard.practiceTip}
                    </p>
                  ) : null}
                </div>
              ) : (
                <Button
                  className="w-full"
                  onClick={() => setIsRevealed(true)}
                  size="lg"
                  type="button"
                  variant="soft"
                >
                  <Eye size={18} />
                  翻看参考改写与解析
                </Button>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E9EEE8] pt-4">
                <div className="flex gap-2">
                  <Button
                    disabled={filteredEntries.length <= 1}
                    onClick={() => {
                      setIsRevealed(false);
                      setCardIndex(
                        (prev) =>
                          (prev - 1 + filteredEntries.length) % filteredEntries.length,
                      );
                    }}
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    <ArrowLeft size={14} />
                    上一张
                  </Button>
                  <Button
                    disabled={filteredEntries.length <= 1}
                    onClick={handleKeepReviewing}
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    下一张
                    <ArrowRight size={14} />
                  </Button>
                </div>
                <div className="flex gap-2">
                  {masteredIds.length > 0 ? (
                    <Button
                      onClick={() => setMasteredIds([])}
                      size="sm"
                      type="button"
                      variant="ghost"
                    >
                      <RotateCcw size={14} />
                      重置掌握
                    </Button>
                  ) : null}
                  <Button
                    onClick={() => handleMarkMastered(activeCard.id)}
                    size="sm"
                    type="button"
                  >
                    <CheckCircle2 size={15} />
                    {masteredIds.includes(activeCard.id) ? "已掌握 · 下一张" : "标记已掌握"}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {filteredEntries.map((entry) => {
            const badgeMeta = getTypeBadgeMeta(entry.type);
            return (
              <Card className="border-[#E9EEE8]" key={entry.id}>
                <CardContent className="space-y-3 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge className={badgeMeta.className}>{badgeMeta.label}</Badge>
                      <Badge variant="outline">{entry.category}</Badge>
                      <Badge variant="outline">{entry.issue}</Badge>
                    </div>
                    <Link
                      className="text-xs font-medium text-[#2F6B45] hover:underline"
                      href={`/report/${entry.reportId}`}
                    >
                      回看原报告 →
                    </Link>
                  </div>
                  <div className="space-y-2 rounded-xl bg-[#FAFBF7] p-3 text-sm">
                    <p className="text-xs text-[#8A938B]">原句</p>
                    <p className="leading-6 text-[#5F6B61]">{entry.original}</p>
                    <p className="pt-1 text-xs font-semibold text-[#2F6B45]">
                      {entry.type === "drill_passed" ? "我的通过改写" : "AI 推荐改写"}
                    </p>
                    <p className="leading-6 font-medium text-[#102014]">
                      {entry.improved}
                    </p>
                  </div>
                  {entry.explanation ? (
                    <p className="text-sm leading-6 text-[#5F6B61]">
                      {entry.explanation}
                    </p>
                  ) : null}
                  <p className="text-xs text-[#8A938B]">
                    来源：{entry.essayTitle} · {entry.createdAt}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
