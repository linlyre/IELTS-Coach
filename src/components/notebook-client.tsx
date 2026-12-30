"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  Layers,
  List,
  RotateCcw,
  Search,
  Sparkles,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { NotebookData, NotebookEntry, NotebookEntryType } from "@/lib/notebook-data";
import type { CanonicalCriterion } from "@/lib/weakness-taxonomy";
import { computeWordDiff } from "@/lib/word-diff";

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
    return {
      className: "border border-[#EFC6BF] bg-[#FDF1EF] text-[#B44335]",
      label: "语法错题",
    };
  }

  if (type === "yellow") {
    return {
      className: "border border-[#E8D59C] bg-[#FEF8E6] text-[#946200]",
      label: "表达升级",
    };
  }

  return {
    className: "border border-[#BBDAC7] bg-[#EBF7F0] text-[#1D6B42]",
    label: "我的通过佳句",
  };
}

function canShowWordDiff(entry: NotebookEntry) {
  const original = entry.original.trim();
  const improved = entry.improved.trim();
  return (
    original.length > 0 &&
    improved.length > 0 &&
    original !== improved &&
    original !== "（来自互动改句练习）"
  );
}

function InlineWordDiff({ original, revised }: { original: string; revised: string }) {
  const tokens = useMemo(() => computeWordDiff(original, revised), [original, revised]);

  return (
    <p className="text-sm leading-7 text-[#132018]">
      {tokens.map((token, idx) => {
        if (token.type === "del") {
          return (
            <span
              className="rounded bg-[#FDF1EF] px-1 text-[#B44335] line-through decoration-[#B44335]/70"
              key={`${idx}-d`}
            >
              {token.text}
            </span>
          );
        }

        if (token.type === "ins") {
          return (
            <span
              className="rounded bg-[#EBF7F0] px-1 font-semibold text-[#1D6B42]"
              key={`${idx}-i`}
            >
              {token.text}
            </span>
          );
        }

        return <span key={`${idx}-s`}>{token.text}</span>;
      })}
    </p>
  );
}

const EMPTY_MASTERED_IDS: string[] = [];

function readStoredMasteredIds(storageKey: string): string[] {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) {
      return EMPTY_MASTERED_IDS;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return EMPTY_MASTERED_IDS;
    }
    return parsed.filter((item): item is string => typeof item === "string");
  } catch {
    return EMPTY_MASTERED_IDS;
  }
}

export function NotebookClient({
  data,
  isDemo = false,
}: {
  data: NotebookData;
  isDemo?: boolean;
}) {
  const storageKey = isDemo
    ? "ielts_coach_notebook_mastered_demo_v1"
    : "ielts_coach_notebook_mastered_v1";

  const [viewMode, setViewMode] = useState<"list" | "flashcard">(
    isDemo ? "flashcard" : "list",
  );
  const [typeFilter, setTypeFilter] = useState<"all" | NotebookEntryType>("all");
  const [criteriaFilter, setCriteriaFilter] = useState<"all" | CanonicalCriterion>("all");
  const [search, setSearch] = useState("");
  const [cardIndex, setCardIndex] = useState(0);
  const [isRevealed, setIsRevealed] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [justMasteredKey, setJustMasteredKey] = useState(0);

  const subscribeMastered = useCallback(
    (onStoreChange: () => void) => {
      const handleCustom = (event: Event) => {
        if ((event as CustomEvent<string>).detail === storageKey) {
          onStoreChange();
        }
      };
      const handleStorage = (event: StorageEvent) => {
        if (event.key === storageKey) {
          onStoreChange();
        }
      };
      window.addEventListener("ielts-notebook-mastered-change", handleCustom);
      window.addEventListener("storage", handleStorage);
      return () => {
        window.removeEventListener("ielts-notebook-mastered-change", handleCustom);
        window.removeEventListener("storage", handleStorage);
      };
    },
    [storageKey],
  );

  const rawMasteredJson = useSyncExternalStore(
    subscribeMastered,
    () => {
      try {
        return window.localStorage.getItem(storageKey) ?? "[]";
      } catch {
        return "[]";
      }
    },
    () => "[]",
  );

  const masteredIds = useMemo(() => {
    try {
      const parsed = JSON.parse(rawMasteredJson);
      if (Array.isArray(parsed)) {
        return parsed.filter((item): item is string => typeof item === "string");
      }
      return EMPTY_MASTERED_IDS;
    } catch {
      return EMPTY_MASTERED_IDS;
    }
  }, [rawMasteredJson]);

  const persistMasteredIds = useCallback(
    (nextIds: string[]) => {
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(nextIds));
        window.dispatchEvent(
          new CustomEvent("ielts-notebook-mastered-change", { detail: storageKey }),
        );
      } catch {
        // 忽略无痕模式等存储受限情况
      }
    },
    [storageKey],
  );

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
  const isCurrentMastered = activeCard ? masteredIds.includes(activeCard.id) : false;
  const masteredCount = filteredEntries.filter((entry) =>
    masteredIds.includes(entry.id),
  ).length;

  const resetFlashcardCursor = useCallback(() => {
    setCardIndex(0);
    setIsRevealed(false);
  }, []);

  const handleToggleMastered = useCallback(
    (id: string) => {
      setIsRevealed(false);
      const current = readStoredMasteredIds(storageKey);
      if (current.includes(id)) {
        persistMasteredIds(current.filter((item) => item !== id));
      } else {
        persistMasteredIds([...current, id]);
        setJustMasteredKey((k) => k + 1);
        if (filteredEntries.length > 1) {
          setCardIndex((curr) => (curr + 1) % filteredEntries.length);
        }
      }
    },
    [filteredEntries.length, persistMasteredIds, storageKey],
  );

  const handlePrevCard = useCallback(() => {
    if (filteredEntries.length <= 1) {
      return;
    }
    setIsRevealed(false);
    setCardIndex(
      (prev) => (prev - 1 + filteredEntries.length) % filteredEntries.length,
    );
  }, [filteredEntries.length]);

  const handleNextCard = useCallback(() => {
    if (filteredEntries.length <= 1) {
      return;
    }
    setIsRevealed(false);
    setCardIndex((prev) => (prev + 1) % filteredEntries.length);
  }, [filteredEntries.length]);

  const handleCopySentence = useCallback(async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((curr) => (curr === id ? null : curr));
      }, 1800);
    } catch {
      // 剪贴板权限受限时静默降级
    }
  }, []);

  // 闪卡模式键盘快捷键：Space 翻面 / ← → 切张 / M 切换掌握
  useEffect(() => {
    if (viewMode !== "flashcard" || !activeCard) {
      return;
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }

      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (event.code === "Space") {
        event.preventDefault();
        setIsRevealed((prev) => !prev);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        handleNextCard();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        handlePrevCard();
      } else if (event.key.toLowerCase() === "m") {
        event.preventDefault();
        handleToggleMastered(activeCard.id);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeCard, handleNextCard, handlePrevCard, handleToggleMastered, viewMode]);

  if (data.entries.length === 0) {
    return (
      <Card className="mx-auto max-w-2xl border-[#E2E4DC]">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BookOpenCheck className="text-[#245B3A]" size={20} />
            句型与错题本还是空的
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm leading-6 text-[#5A665E]">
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
      {isDemo ? (
        <div className="animate-academic-enter flex flex-col gap-3 rounded-2xl border border-[#E8D59C] bg-[#FBF4E4]/80 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 text-sm text-[#132018]">
            <Sparkles className="mt-0.5 shrink-0 text-[#8A5B0E]" size={17} />
            <p className="leading-6">
              <strong className="font-semibold text-[#8A5B0E]">示例句型错题本</strong>
              ：当前展示精选演示数据（掌握进度本地保存）。免费诊断或登录后，系统将自动跨篇沉淀你的标红错题、标黄升级句与互动通过佳句。
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Link href="/trial">
              <Button size="sm" variant="soft">
                免费诊断 1 篇
              </Button>
            </Link>
            <Link href="/auth/login?next=/notebook">
              <Button size="sm" variant="outline">
                登录同步我的错题
              </Button>
            </Link>
          </div>
        </div>
      ) : null}

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-[#E2E4DC]">
          <CardContent className="p-5">
            <p className="text-sm text-[#5A665E]">累计沉淀句型</p>
            <p className="band-num mt-2 text-4xl font-semibold text-[#123D24]">
              {data.summary.total}
            </p>
          </CardContent>
        </Card>
        <Card className="border-[#E2E4DC]">
          <CardContent className="p-5">
            <p className="text-sm text-[#5A665E]">语法错题（红句）</p>
            <p className="band-num mt-2 text-4xl font-semibold text-[#B44335]">
              {data.summary.redCount}
            </p>
          </CardContent>
        </Card>
        <Card className="border-[#E2E4DC]">
          <CardContent className="p-5">
            <p className="text-sm text-[#5A665E]">表达升级（黄句）</p>
            <p className="band-num mt-2 text-4xl font-semibold text-[#946200]">
              {data.summary.yellowCount}
            </p>
          </CardContent>
        </Card>
        <Card className="border-[#E2E4DC]">
          <CardContent className="p-5">
            <p className="text-sm text-[#5A665E]">互动通过佳句</p>
            <p className="band-num mt-2 text-4xl font-semibold text-[#1D6B42]">
              {data.summary.drillPassedCount}
            </p>
          </CardContent>
        </Card>
      </section>

      <Card className="border-[#E2E4DC]">
        <CardContent className="space-y-4 p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap gap-2">
              {TYPE_FILTERS.map((item) => (
                <button
                  className={
                    typeFilter === item.value
                      ? "rounded-full bg-[#123D24] px-4 py-1.5 text-xs font-medium text-white transition"
                      : "rounded-full border border-[#E2E4DC] bg-white px-4 py-1.5 text-xs font-medium text-[#5A665E] transition hover:border-[#245B3A] hover:text-[#123D24]"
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
                      ? "rounded-lg bg-[#E9F2EC] px-3 py-1 text-xs font-semibold text-[#123D24] transition"
                      : "rounded-lg px-3 py-1 text-xs text-[#5A665E] transition hover:bg-[#FAF9F5]"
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
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#7E8881]"
                size={16}
              />
              <Input
                className="border-[#E2E4DC] pl-9"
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
        <Card className="border-[#E2E4DC]">
          <CardContent className="p-10 text-center text-sm text-[#5A665E]">
            当前筛选条件下没有匹配记录，请尝试切换分类或清空搜索关键词。
          </CardContent>
        </Card>
      ) : viewMode === "flashcard" && activeCard ? (
        <div className="mx-auto max-w-3xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[#5A665E]">
            <span>
              第{" "}
              <strong className="band-num text-[#123D24]">{safeCardIndex + 1}</strong> /{" "}
              <span className="band-num">{filteredEntries.length}</span> 张
            </span>
            <span className="flex items-center gap-1.5" key={justMasteredKey}>
              已掌握{" "}
              <strong className="band-num animate-pop-check inline-block text-[#1D6B42]">
                {masteredCount}
              </strong>{" "}
              / <span className="band-num">{filteredEntries.length}</span>
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-[#E2E4DC]">
            <div
              className="h-full bg-[#245B3A] transition-all duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{
                width: `${Math.round((masteredCount / filteredEntries.length) * 100)}%`,
              }}
            />
          </div>

          <div className="card-3d-scene" key={activeCard.id}>
            <div
              className={
                isRevealed
                  ? "card-3d-inner is-flipped"
                  : "card-3d-inner"
              }
            >
              {/* 正面 */}
              <Card
                className="card-3d-face flex cursor-pointer flex-col justify-between border-[#E2E4DC] bg-white shadow-[0_14px_40px_rgba(18,61,36,0.06)] transition-colors hover:border-[#245B3A]/40"
                onClick={() => setIsRevealed(true)}
              >
                <CardContent className="flex flex-1 flex-col justify-between space-y-6 p-7 sm:p-8">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge className={getTypeBadgeMeta(activeCard.type).className}>
                        {getTypeBadgeMeta(activeCard.type).label}
                      </Badge>
                      <Badge variant="outline">{activeCard.category}</Badge>
                      <Badge variant="outline">{activeCard.issue}</Badge>
                      {isCurrentMastered ? (
                        <Badge className="border border-[#BBDAC7] bg-[#EBF7F0] text-[#1D6B42]">
                          已掌握
                        </Badge>
                      ) : null}
                    </div>
                    <span className="text-xs text-[#7E8881]">
                      来自：{activeCard.essayTitle}
                    </span>
                  </div>

                  <div className="rounded-2xl border border-[#EBECE6] bg-[#FAF9F5] p-6">
                    <p className="text-xs font-medium text-[#7E8881]">
                      原句（先在脑中尝试修正或升级，再点击或按 Space 翻面）
                    </p>
                    <p className="mt-3 font-serif text-xl leading-9 font-medium text-[#132018]">
                      {activeCard.original}
                    </p>
                  </div>

                  <Button
                    className="w-full"
                    onClick={(event) => {
                      event.stopPropagation();
                      setIsRevealed(true);
                    }}
                    size="lg"
                    type="button"
                    variant="soft"
                  >
                    <Eye size={18} />
                    翻看词级对比与解析
                  </Button>
                </CardContent>
              </Card>

              {/* 背面 */}
              <Card className="card-3d-face card-3d-back border-[#BBDAC7] bg-white shadow-[0_14px_40px_rgba(18,61,36,0.08)]">
                <CardContent className="space-y-5 p-7 sm:p-8">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge className={getTypeBadgeMeta(activeCard.type).className}>
                        {getTypeBadgeMeta(activeCard.type).label}
                      </Badge>
                      <Badge variant="outline">{activeCard.issue}</Badge>
                      {isCurrentMastered ? (
                        <Badge className="border border-[#BBDAC7] bg-[#EBF7F0] text-[#1D6B42]">
                          已掌握
                        </Badge>
                      ) : null}
                    </div>
                    <button
                      className="inline-flex items-center gap-1 rounded-full border border-[#E2E4DC] bg-[#FAF9F5] px-3 py-1 text-xs font-medium text-[#5A665E] transition hover:border-[#245B3A] hover:text-[#123D24]"
                      onClick={() => setIsRevealed(false)}
                      type="button"
                    >
                      翻回原句 (Space)
                    </button>
                  </div>

                  <div className="space-y-4 rounded-2xl border border-[#BBDAC7] bg-[#EBF7F0]/70 p-5">
                    {canShowWordDiff(activeCard) ? (
                      <div className="space-y-1.5">
                        <p className="text-xs font-semibold text-[#1D6B42]">
                          词级修改对比（红删 / 绿增）
                        </p>
                        <div className="rounded-xl bg-white/90 px-4 py-3">
                          <InlineWordDiff
                            original={activeCard.original}
                            revised={activeCard.improved}
                          />
                        </div>
                      </div>
                    ) : null}
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-[#123D24]">
                          {activeCard.type === "drill_passed"
                            ? "我的通过佳句"
                            : "完整参考改写"}
                        </p>
                        <button
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[#245B3A] transition hover:bg-white/70"
                          onClick={() =>
                            void handleCopySentence(activeCard.id, activeCard.improved)
                          }
                          type="button"
                        >
                          {copiedId === activeCard.id ? (
                            <>
                              <Check size={13} />
                              已复制
                            </>
                          ) : (
                            <>
                              <Copy size={13} />
                              复制改写句
                            </>
                          )}
                        </button>
                      </div>
                      <p className="mt-1.5 text-base leading-7 font-semibold text-[#123D24]">
                        {activeCard.improved}
                      </p>
                    </div>
                    {activeCard.explanation ? (
                      <p className="text-sm leading-6 text-[#5A665E]">
                        {activeCard.explanation}
                      </p>
                    ) : null}
                    {activeCard.practiceTip ? (
                      <p className="rounded-xl bg-white/85 px-3.5 py-2.5 text-xs leading-5 text-[#123D24]">
                        练习提示：{activeCard.practiceTip}
                      </p>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E4DC] bg-white px-5 py-3.5">
            <div className="flex gap-2">
              <Button
                disabled={filteredEntries.length <= 1}
                onClick={handlePrevCard}
                size="sm"
                type="button"
                variant="outline"
              >
                <ArrowLeft size={14} />
                上一张
              </Button>
              <Button
                disabled={filteredEntries.length <= 1}
                onClick={handleNextCard}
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
                  onClick={() => persistMasteredIds([])}
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  <RotateCcw size={14} />
                  重置掌握
                </Button>
              ) : null}
              <Button
                onClick={() => handleToggleMastered(activeCard.id)}
                size="sm"
                type="button"
                variant={isCurrentMastered ? "outline" : "default"}
              >
                <CheckCircle2 size={15} />
                {isCurrentMastered ? "取消掌握 (M)" : "标记已掌握 (M)"}
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-[#7E8881]">
            <span className="inline-flex items-center gap-1.5">
              <kbd className="rounded border border-[#E2E4DC] bg-white px-1.5 py-0.5 font-mono text-[11px] text-[#132018]">
                Space
              </kbd>
              翻面 / 收起
            </span>
            <span className="inline-flex items-center gap-1.5">
              <kbd className="rounded border border-[#E2E4DC] bg-white px-1.5 py-0.5 font-mono text-[11px] text-[#132018]">
                ← / →
              </kbd>
              切换卡片
            </span>
            <span className="inline-flex items-center gap-1.5">
              <kbd className="rounded border border-[#E2E4DC] bg-white px-1.5 py-0.5 font-mono text-[11px] text-[#132018]">
                M
              </kbd>
              标记 / 取消掌握
            </span>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {filteredEntries.map((entry) => {
            const badgeMeta = getTypeBadgeMeta(entry.type);
            const isMastered = masteredIds.includes(entry.id);
            const hasDiff = canShowWordDiff(entry);

            return (
              <Card
                className="animate-academic-enter border-[#E2E4DC] bg-white"
                key={entry.id}
              >
                <CardContent className="space-y-3.5 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge className={badgeMeta.className}>{badgeMeta.label}</Badge>
                      <Badge variant="outline">{entry.category}</Badge>
                      <Badge variant="outline">{entry.issue}</Badge>
                      {isMastered ? (
                        <Badge className="border border-[#BBDAC7] bg-[#EBF7F0] text-[#1D6B42]">
                          已掌握
                        </Badge>
                      ) : null}
                    </div>
                    <Link
                      className="text-xs font-medium text-[#245B3A] hover:underline"
                      href={`/report/${entry.reportId}`}
                    >
                      回看原报告 →
                    </Link>
                  </div>

                  {hasDiff ? (
                    <div className="space-y-2 rounded-xl border border-[#EBECE6] bg-[#FAF9F5] p-3.5">
                      <p className="text-[11px] font-medium text-[#7E8881]">
                        词级修改对比（红删 / 绿增）
                      </p>
                      <InlineWordDiff
                        original={entry.original}
                        revised={entry.improved}
                      />
                    </div>
                  ) : (
                    <div className="space-y-1.5 rounded-xl bg-[#FAF9F5] p-3.5 text-sm">
                      <p className="text-xs text-[#7E8881]">原句</p>
                      <p className="leading-6 text-[#5A665E]">{entry.original}</p>
                    </div>
                  )}

                  <div className="rounded-xl border border-[#BBDAC7]/70 bg-[#EBF7F0]/55 px-3.5 py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-semibold text-[#1D6B42]">
                        {entry.type === "drill_passed" ? "我的通过改写" : "AI 推荐改写"}
                      </p>
                      <button
                        className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-[#245B3A] transition hover:bg-white/80"
                        onClick={() => void handleCopySentence(entry.id, entry.improved)}
                        type="button"
                      >
                        {copiedId === entry.id ? (
                          <>
                            <Check size={12} />
                            已复制
                          </>
                        ) : (
                          <>
                            <Copy size={12} />
                            复制
                          </>
                        )}
                      </button>
                    </div>
                    <p className="mt-1 text-sm leading-6 font-medium text-[#123D24]">
                      {entry.improved}
                    </p>
                  </div>

                  {entry.explanation ? (
                    <p className="text-sm leading-6 text-[#5A665E]">
                      {entry.explanation}
                    </p>
                  ) : null}
                  <p className="text-xs text-[#7E8881]">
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
