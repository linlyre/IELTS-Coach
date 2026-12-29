"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

import { WRITE_DRAFT_STORAGE_KEY } from "@/components/clear-write-draft";
import { PageHeading } from "@/components/page-heading";
import { PromptBankSection } from "@/components/prompt-bank-section";
import { StatusMessage } from "@/components/status-message";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { sampleEssay, writingTips } from "@/lib/mock-data";
import { TARGET_BAND_OPTIONS } from "@/lib/profile-options";
import { TASK2_PROMPT_BANK, type PromptBankItem } from "@/lib/prompt-bank";
import {
  countEnglishWords,
  MAX_ESSAY_WORDS,
  MIN_ESSAY_WORDS,
  RECOMMENDED_ESSAY_WORDS,
  validateWritingSubmission,
} from "@/lib/writing-validation";

export type RevisionContext = {
  parentEssayId: string;
  parentReportId: string | null;
  parentBand: number | null;
  biggestGap: string | null;
  priorityFix: string | null;
  topicType: string;
  prompt: string;
  essayText: string;
  issues: Array<{
    type: "red" | "yellow";
    original: string;
    issue: string;
  }>;
};

type WriteDraft = {
  essayText: string;
  promptText: string;
  topicType: string;
  selectedTargetBand: string;
  updatedAt: string;
};

const EXAM_TIMER_SECONDS = 40 * 60;

function generateIdempotencyKey() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  return `essay-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function calculateDaysUntil(dateValue: string | null) {
  if (!dateValue) {
    return null;
  }

  const target = new Date(`${dateValue}T00:00:00`);
  if (Number.isNaN(target.getTime())) {
    return null;
  }

  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.max(0, Math.ceil((target.getTime() - todayStart.getTime()) / 86_400_000));
}

function formatTimer(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function WritePracticeForm({
  examDate,
  initialStatusMessage,
  initialStatusType,
  revisionContext,
  submitAction,
  targetBand,
}: {
  examDate: string | null;
  initialStatusMessage?: string;
  initialStatusType?: "error" | "success";
  revisionContext?: RevisionContext | null;
  submitAction: (formData: FormData) => void | Promise<void>;
  targetBand: string;
}) {
  const isRevisionMode = Boolean(revisionContext);
  const [topicType, setTopicType] = useState(revisionContext?.topicType ?? "");
  const [promptText, setPromptText] = useState(revisionContext?.prompt ?? "");
  const [essayText, setEssayText] = useState(revisionContext?.essayText ?? "");
  const [selectedTargetBand, setSelectedTargetBand] = useState(targetBand);
  const [statusMessage, setStatusMessage] = useState(initialStatusMessage ?? "");
  const [statusType, setStatusType] = useState<"error" | "success">(
    initialStatusType ?? "error",
  );
  const [activeStrategyTip, setActiveStrategyTip] = useState<string | null>(null);
  const [tipsExpanded, setTipsExpanded] = useState(false);
  const [issuesExpanded, setIssuesExpanded] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasRestoredDraft, setHasRestoredDraft] = useState(isRevisionMode);
  const [idempotencyKey, setIdempotencyKey] = useState(generateIdempotencyKey);
  const [remainingSeconds, setRemainingSeconds] = useState(EXAM_TIMER_SECONDS);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const isSubmittingRef = useRef(false);
  const formTopRef = useRef<HTMLDivElement>(null);

  const topicTypeOptions = useMemo(
    () => [...new Set(TASK2_PROMPT_BANK.map((prompt) => prompt.category))],
    [],
  );

  const wordCount = useMemo(() => countEnglishWords(essayText), [essayText]);
  const daysUntilExam = useMemo(() => calculateDaysUntil(examDate), [examDate]);

  const wordCountStatus = useMemo(() => {
    if (wordCount === 0) {
      return { label: "等待输入", variant: "outline" as const };
    }

    if (wordCount < MIN_ESSAY_WORDS) {
      return {
        label: `还差 ${MIN_ESSAY_WORDS - wordCount} 词`,
        variant: "danger" as const,
      };
    }

    if (wordCount < RECOMMENDED_ESSAY_WORDS) {
      return { label: "已达最低", variant: "warning" as const };
    }

    if (wordCount > MAX_ESSAY_WORDS) {
      return {
        label: `超限 ${wordCount - MAX_ESSAY_WORDS} 词`,
        variant: "danger" as const,
      };
    }

    return { label: "推荐篇幅", variant: "soft" as const };
  }, [wordCount]);

  useEffect(() => {
    if (!isTimerRunning) {
      return;
    }

    const interval = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          setIsTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [isTimerRunning]);

  useEffect(() => {
    if (isRevisionMode) {
      return;
    }

    const restoreDraft = window.setTimeout(() => {
      const savedDraft = window.localStorage.getItem(WRITE_DRAFT_STORAGE_KEY);

      if (savedDraft) {
        try {
          const draft = JSON.parse(savedDraft) as Partial<WriteDraft>;
          setPromptText(typeof draft.promptText === "string" ? draft.promptText : "");
          setEssayText(typeof draft.essayText === "string" ? draft.essayText : "");
          setTopicType(typeof draft.topicType === "string" ? draft.topicType : "");
          setSelectedTargetBand(
            typeof draft.selectedTargetBand === "string"
              ? draft.selectedTargetBand
              : targetBand,
          );
        } catch {
          window.localStorage.removeItem(WRITE_DRAFT_STORAGE_KEY);
        }
      }

      setHasRestoredDraft(true);
    }, 0);

    return () => window.clearTimeout(restoreDraft);
  }, [isRevisionMode, targetBand]);

  useEffect(() => {
    if (isRevisionMode || !hasRestoredDraft || isSubmitting) {
      return;
    }

    const hasDraft =
      promptText.trim() ||
      essayText.trim() ||
      topicType.trim() ||
      selectedTargetBand !== targetBand;

    if (!hasDraft) {
      window.localStorage.removeItem(WRITE_DRAFT_STORAGE_KEY);
      return;
    }

    const draft: WriteDraft = {
      essayText,
      promptText,
      selectedTargetBand,
      topicType,
      updatedAt: new Date().toISOString(),
    };

    window.localStorage.setItem(WRITE_DRAFT_STORAGE_KEY, JSON.stringify(draft));
  }, [
    essayText,
    hasRestoredDraft,
    isRevisionMode,
    isSubmitting,
    promptText,
    selectedTargetBand,
    targetBand,
    topicType,
  ]);

  useEffect(() => {
    if (!essayText.trim() && !promptText.trim()) {
      return;
    }

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (isSubmittingRef.current) {
        return;
      }

      event.preventDefault();
    };

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [essayText, promptText]);

  function refreshIdempotencyKey() {
    setIdempotencyKey(generateIdempotencyKey());
  }

  function loadSampleEssay() {
    setTopicType((currentTopicType) => currentTopicType || sampleEssay.category);
    setPromptText((currentPrompt) => currentPrompt || sampleEssay.prompt);
    setEssayText(sampleEssay.text);
    refreshIdempotencyKey();
    setStatusType("success");
    setStatusMessage("已填入示例题目和作文，可直接提交分析。");
  }

  function applySamplePrompt(item: PromptBankItem) {
    setTopicType(item.category);
    setPromptText(item.prompt);
    setActiveStrategyTip(item.strategyTip);
    refreshIdempotencyKey();
    setStatusType("success");
    setStatusMessage(`已填入「${item.questionTypeLabel} · ${item.title}」`);
    formTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function submitEssay(event: FormEvent<HTMLFormElement>) {
    if (isSubmitting) {
      event.preventDefault();
      return;
    }

    const validation = validateWritingSubmission({
      essayText,
      questionPrompt: promptText,
      targetBand: Number(selectedTargetBand),
    });

    if (!validation.ok) {
      event.preventDefault();
      setStatusType("error");
      setStatusMessage(validation.error);
      return;
    }

    setIsTimerRunning(false);
    setStatusType("success");
    setStatusMessage("已收到作文，正在创建异步诊断报告...");
    isSubmittingRef.current = true;
    setIsSubmitting(true);
  }

  const wordProgressPercent = Math.min(
    100,
    Math.round((wordCount / RECOMMENDED_ESSAY_WORDS) * 100),
  );

  return (
    <>
      <div ref={formTopRef} />
      <PageHeading
        description={
          isRevisionMode
            ? "基于上一版反馈修改，提交后自动生成 v1 → v2 提分对比报告。"
            : "专注完成一篇 IELTS Writing Task 2，获取四维诊断与逐句红黄标注。"
        }
        title={isRevisionMode ? "复写修改（v2 提分验证）" : "开始一次写作训练"}
      />

      {revisionContext ? (
        <Card className="mb-5 border-[#CFE0CC] bg-[#F3F8F2]">
          <CardContent className="space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Badge>v2 复写</Badge>
                <span className="text-sm font-semibold text-[#123D24]">
                  {revisionContext.parentBand !== null
                    ? `上一版诊断分 ${revisionContext.parentBand.toFixed(1)}`
                    : "v1 提分清单"}
                  {revisionContext.biggestGap ? ` · 短板：${revisionContext.biggestGap}` : ""}
                </span>
              </div>
              <div className="flex items-center gap-3 text-xs">
                {revisionContext.issues.length > 0 ? (
                  <button
                    className="font-medium text-[#2F6B45] hover:underline"
                    onClick={() => setIssuesExpanded((prev) => !prev)}
                    type="button"
                  >
                    {issuesExpanded ? "收起问题句" : `展开 ${revisionContext.issues.length} 处问题句`}
                  </button>
                ) : null}
                {revisionContext.parentReportId ? (
                  <Link
                    className="text-[#5F6B61] hover:underline"
                    href={`/report/${revisionContext.parentReportId}`}
                  >
                    原报告 →
                  </Link>
                ) : null}
                <Link className="text-[#5F6B61] hover:underline" href="/write">
                  写新题目
                </Link>
              </div>
            </div>
            {revisionContext.priorityFix ? (
              <p className="flex items-start gap-2 text-xs leading-5 text-[#102014]">
                <Sparkles className="mt-0.5 shrink-0 text-[#2F6B45]" size={14} />
                {revisionContext.priorityFix}
              </p>
            ) : null}
            {issuesExpanded && revisionContext.issues.length > 0 ? (
              <div className="grid gap-2 pt-1 md:grid-cols-2">
                {revisionContext.issues.map((item, idx) => (
                  <div
                    className={
                      item.type === "red"
                        ? "rounded-xl border border-[#F1C8C1] bg-white px-3 py-2 text-xs leading-5"
                        : "rounded-xl border border-[#E8D69A] bg-white px-3 py-2 text-xs leading-5"
                    }
                    key={`${item.type}-${idx}`}
                  >
                    <span
                      className={
                        item.type === "red"
                          ? "font-semibold text-[#A33F31]"
                          : "font-semibold text-[#8A5A00]"
                      }
                    >
                      {item.type === "red" ? "待修正" : "可提升"} · {item.issue}：
                    </span>
                    <span className="text-[#5F6B61]">{item.original}</span>
                  </div>
                ))}
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_290px]">
        <Card>
          <CardHeader className="pb-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle>
                {isRevisionMode ? "Task 2 修订稿（v2）" : "Task 2 写作画布"}
              </CardTitle>
              <div className="flex items-center gap-2 rounded-full border border-[#DDE5DC] bg-[#FAFBF7] px-3 py-1 text-xs">
                <Clock
                  className={
                    remainingSeconds <= 300 ? "text-[#A33F31]" : "text-[#2F6B45]"
                  }
                  size={14}
                />
                <span
                  className={
                    remainingSeconds <= 300
                      ? "font-mono font-semibold text-[#A33F31]"
                      : "font-mono font-medium text-[#123D24]"
                  }
                >
                  {formatTimer(remainingSeconds)}
                </span>
                <button
                  aria-label={isTimerRunning ? "暂停计时" : "开始 40 分钟计时"}
                  className="rounded-full p-0.5 text-[#2F6B45] transition hover:bg-[#E8F1E7]"
                  onClick={() => setIsTimerRunning((prev) => !prev)}
                  type="button"
                >
                  {isTimerRunning ? <Pause size={13} /> : <Play size={13} />}
                </button>
                <button
                  aria-label="重置计时器"
                  className="rounded-full p-0.5 text-[#5F6B61] transition hover:bg-[#E8F1E7]"
                  onClick={() => {
                    setIsTimerRunning(false);
                    setRemainingSeconds(EXAM_TIMER_SECONDS);
                  }}
                  type="button"
                >
                  <RotateCcw size={13} />
                </button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <form action={submitAction} className="space-y-4" onSubmit={submitEssay}>
              <input name="idempotencyKey" type="hidden" value={idempotencyKey} />
              {revisionContext ? (
                <input
                  name="parentEssayId"
                  type="hidden"
                  value={revisionContext.parentEssayId}
                />
              ) : null}

              <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
                <label className="space-y-1.5 text-sm font-medium text-[#102014]">
                  话题分类
                  <Input
                    list="topic-type-options"
                    name="topicType"
                    onChange={(event) => {
                      setTopicType(event.target.value);
                      refreshIdempotencyKey();
                    }}
                    placeholder="例如：教育 / 科技"
                    value={topicType}
                  />
                  <datalist id="topic-type-options">
                    {topicTypeOptions.map((option) => (
                      <option key={option} value={option} />
                    ))}
                  </datalist>
                </label>
                <label className="space-y-1.5 text-sm font-medium text-[#102014]">
                  目标分数
                  <Select
                    name="targetBand"
                    onChange={(event) => {
                      setSelectedTargetBand(event.target.value);
                      refreshIdempotencyKey();
                    }}
                    value={selectedTargetBand}
                  >
                    {TARGET_BAND_OPTIONS.map((band) => (
                      <option key={band} value={band.toFixed(1)}>
                        {band.toFixed(1)}
                      </option>
                    ))}
                  </Select>
                </label>
              </div>

              <label className="block space-y-1.5 text-sm font-medium text-[#102014]">
                题目内容
                <Textarea
                  name="questionPrompt"
                  onChange={(event) => {
                    setPromptText(event.target.value);
                    setActiveStrategyTip(null);
                    refreshIdempotencyKey();
                  }}
                  placeholder="粘贴 Task 2 题目，或从下方精选真题库一键填入..."
                  rows={3}
                  value={promptText}
                />
                {activeStrategyTip ? (
                  <p className="rounded-xl border border-[#CFE0CC] bg-[#F3F8F2] px-3 py-2 text-xs font-normal leading-5 text-[#123D24]">
                    {activeStrategyTip}
                  </p>
                ) : null}
              </label>

              <label className="block space-y-1.5 text-sm font-medium text-[#102014]">
                <span className="flex flex-wrap items-center justify-between gap-2">
                  <span>{isRevisionMode ? "修改后的正文（v2）" : "英文作文正文"}</span>
                  <span className="flex items-center gap-2 text-xs font-normal text-[#5F6B61]">
                    <strong className="text-[#123D24]">{wordCount}</strong> /{" "}
                    {RECOMMENDED_ESSAY_WORDS} 词
                    <Badge variant={wordCountStatus.variant}>
                      {wordCountStatus.label}
                    </Badge>
                  </span>
                </span>
                <Textarea
                  className="min-h-64 leading-7"
                  name="essayText"
                  onChange={(event) => {
                    setEssayText(event.target.value);
                    refreshIdempotencyKey();
                  }}
                  placeholder="Start writing your essay here..."
                  rows={10}
                  value={essayText}
                />
                <div className="h-1.5 overflow-hidden rounded-full bg-[#E9EEE8]">
                  <div
                    className={
                      wordCount > MAX_ESSAY_WORDS
                        ? "h-full bg-[#A33F31] transition-all"
                        : wordCount >= RECOMMENDED_ESSAY_WORDS
                          ? "h-full bg-[#2F6B45] transition-all"
                          : "h-full bg-[#8AB192] transition-all"
                    }
                    style={{ width: `${wordProgressPercent}%` }}
                  />
                </div>
              </label>

              <StatusMessage message={statusMessage} type={statusType} />

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-3">
                  {!isRevisionMode ? (
                    <Button
                      onClick={loadSampleEssay}
                      size="sm"
                      type="button"
                      variant="soft"
                    >
                      填入示例作文
                    </Button>
                  ) : null}
                  {!isRevisionMode && hasRestoredDraft ? (
                    <span className="text-xs text-[#8A938B]">草稿已自动暂存</span>
                  ) : null}
                </div>
                <Button disabled={isSubmitting} size="lg" type="submit">
                  {isSubmitting
                    ? "正在提交..."
                    : isRevisionMode
                      ? "提交 v2 并对比提分"
                      : "交给教练分析"}
                  <ArrowRight size={17} />
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* 精简单卡备考侧栏 */}
        <aside className="xl:sticky xl:top-6 xl:self-start">
          <Card className="border-[#E9EEE8] bg-white">
            <CardContent className="space-y-5 p-5">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E8F1E7] text-[#123D24]">
                  <CalendarDays size={18} />
                </div>
                <div>
                  <p className="text-xs font-medium text-[#8A938B]">考试倒计时</p>
                  {daysUntilExam !== null && examDate ? (
                    <>
                      <p className="mt-0.5 text-2xl font-semibold text-[#123D24]">
                        {daysUntilExam} 天
                      </p>
                      <p className="text-xs text-[#5F6B61]">{examDate}</p>
                    </>
                  ) : (
                    <Link
                      className="mt-1 inline-block text-sm font-medium text-[#2F6B45] hover:underline"
                      href="/settings"
                    >
                      设置考试日期 →
                    </Link>
                  )}
                </div>
              </div>

              <div className="border-t border-[#E9EEE8] pt-4">
                <button
                  className="flex w-full items-center justify-between text-left text-sm font-semibold text-[#102014]"
                  onClick={() => setTipsExpanded((prev) => !prev)}
                  type="button"
                >
                  <span>Task 2 写作要点</span>
                  {tipsExpanded ? (
                    <ChevronUp className="text-[#8A938B]" size={16} />
                  ) : (
                    <ChevronDown className="text-[#8A938B]" size={16} />
                  )}
                </button>
                {tipsExpanded ? (
                  <div className="mt-3 space-y-2.5">
                    {writingTips.map((tip) => (
                      <div className="flex items-start gap-2" key={tip}>
                        <CheckCircle2
                          className="mt-0.5 shrink-0 text-[#2F6B45]"
                          size={14}
                        />
                        <p className="text-xs leading-5 text-[#5F6B61]">{tip}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-1.5 text-xs text-[#8A938B]">
                    最低 {MIN_ESSAY_WORDS} 词 · 推荐 {RECOMMENDED_ESSAY_WORDS}+ 词 · 建议 40 分钟
                  </p>
                )}
              </div>

              <div className="flex items-start gap-2 rounded-xl bg-[#F3F8F2] p-3 text-xs leading-5 text-[#5F6B61]">
                <ShieldCheck className="mt-0.5 shrink-0 text-[#2F6B45]" size={15} />
                非官方诊断，仅用于写作训练与长期复盘。
              </div>
            </CardContent>
          </Card>
        </aside>
      </div>

      {!isRevisionMode ? (
        <PromptBankSection onSelectPrompt={applySamplePrompt} />
      ) : null}
    </>
  );
}
