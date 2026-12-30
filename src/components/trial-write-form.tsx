"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Lightbulb,
  Loader2,
  Lock,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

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
import { TRIAL_STORAGE_KEY, type TrialReportPayload } from "@/lib/trial-types";
import {
  countEnglishWords,
  MAX_ESSAY_WORDS,
  MIN_ESSAY_WORDS,
  RECOMMENDED_ESSAY_WORDS,
  validateWritingSubmission,
} from "@/lib/writing-validation";

const EXAM_TIMER_SECONDS = 40 * 60;

const STAGES = [
  "审题与结构解析",
  "四维评分校准",
  "逐句红黄标注",
  "生成复训建议",
] as const;

function formatTimer(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function TrialWriteForm({ hasUsedTrial }: { hasUsedTrial: boolean }) {
  const router = useRouter();
  const [topicType, setTopicType] = useState("");
  const [promptText, setPromptText] = useState("");
  const [essayText, setEssayText] = useState("");
  const [selectedTargetBand, setSelectedTargetBand] = useState("7.0");
  const [statusMessage, setStatusMessage] = useState("");
  const [statusType, setStatusType] = useState<"error" | "success">("error");
  const [activeStrategyTip, setActiveStrategyTip] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [trialExhausted, setTrialExhausted] = useState(hasUsedTrial);
  const hasSavedTrialReport = useSyncExternalStore(
    () => () => undefined,
    () => {
      try {
        return Boolean(window.localStorage.getItem(TRIAL_STORAGE_KEY));
      } catch {
        return false;
      }
    },
    () => false,
  );
  const [remainingSeconds, setRemainingSeconds] = useState(EXAM_TIMER_SECONDS);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const formTopRef = useRef<HTMLDivElement>(null);

  const topicTypeOptions = useMemo(
    () => [...new Set(TASK2_PROMPT_BANK.map((prompt) => prompt.category))],
    [],
  );

  const wordCount = useMemo(() => countEnglishWords(essayText), [essayText]);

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
    if (!isSubmitting) {
      return;
    }

    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isSubmitting]);

  function loadSampleEssay() {
    setTopicType((current) => current || sampleEssay.category);
    setPromptText((current) => current || sampleEssay.prompt);
    setEssayText(sampleEssay.text);
    setStatusType("success");
    setStatusMessage("已填入示例题目和作文，可直接点击体验 AI 教练诊断。");
  }

  function applySamplePrompt(item: PromptBankItem) {
    setTopicType(item.category);
    setPromptText(item.prompt);
    setActiveStrategyTip(item.strategyTip);
    setStatusType("success");
    setStatusMessage(`已填入「${item.questionTypeLabel} · ${item.title}」`);
    formTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    const validation = validateWritingSubmission({
      essayText,
      questionPrompt: promptText,
      targetBand: Number(selectedTargetBand),
    });

    if (!validation.ok) {
      setStatusType("error");
      setStatusMessage(validation.error);
      return;
    }

    setIsTimerRunning(false);
    setStatusMessage("");
    setElapsedSeconds(0);
    setIsSubmitting(true);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 135_000);

    try {
      const response = await fetch("/api/trial/analyze-writing", {
        body: JSON.stringify({
          essayText,
          questionPrompt: promptText,
          targetBand: Number(selectedTargetBand),
          topicType: topicType.trim() || "Task 2 写作练习",
        }),
        headers: {
          "Content-Type": "application/json",
        },
        method: "POST",
        signal: controller.signal,
      });

      const payload = (await response
        .json()
        .catch(() => ({}))) as Partial<TrialReportPayload> & {
        code?: string;
        error?: string;
      };

      if (!response.ok) {
        if (payload.code === "TRIAL_EXHAUSTED") {
          setTrialExhausted(true);
        }
        setStatusType("error");
        setStatusMessage(payload.error ?? "诊断失败，请稍后重试。");
        setIsSubmitting(false);
        return;
      }

      if (payload.reportJson) {
        window.localStorage.setItem(TRIAL_STORAGE_KEY, JSON.stringify(payload));
        router.push("/trial/report");
        return;
      }

      setStatusType("error");
      setStatusMessage("报告数据返回异常，请稍后重试。");
      setIsSubmitting(false);
    } catch (error) {
      setStatusType("error");
      if (error instanceof DOMException && error.name === "AbortError") {
        setStatusMessage("诊断请求超时，你的作文已完整保留，请点击重试。");
      } else {
        setStatusMessage("网络异常，你的作文已保留，请检查连接后重试。");
      }
      setIsSubmitting(false);
    } finally {
      window.clearTimeout(timeoutId);
    }
  }

  if (trialExhausted) {
    return (
      <Card className="mx-auto max-w-2xl border-[#CFE0CC] bg-white">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-[#123D24]">
            <Lock className="text-[#2F6B45]" size={20} />
            免注册免费体验次数已用完
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <p className="text-sm leading-7 text-[#5F6B61]">
            你已完成 1 次免注册 AI 雅思写作诊断。免费注册或登录账号后，可永久保存历史作文档案、解锁 AI 互动改句训练、v2 复写提分对比与长期成长看板。
          </p>
          <div className="flex flex-wrap gap-3">
            {hasSavedTrialReport ? (
              <Link href="/trial/report">
                <Button variant="soft">查看上次体验报告</Button>
              </Link>
            ) : null}
            <Link href="/auth/signup?next=/trial/claim">
              <Button>
                免费注册并继续训练
                <ArrowRight size={16} />
              </Button>
            </Link>
            <Link href="/auth/login?next=/trial/claim">
              <Button variant="outline">已有账号登录</Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (isSubmitting) {
    const activeStage = Math.min(STAGES.length - 1, Math.floor(elapsedSeconds / 5));
    const progressPercent = Math.min(
      92,
      Math.max(12, Math.round((elapsedSeconds / 32) * 100)),
    );
    const activeTipIndex = Math.floor(elapsedSeconds / 6) % writingTips.length;

    return (
      <Card className="mx-auto max-w-3xl border-[#E2E4DC] bg-white">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-[#123D24]">
            <Sparkles className="text-[#245B3A]" size={20} />
            正在生成你的免费诊断报告
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 rounded-2xl bg-[#E9F2EC] px-4 py-3 text-sm font-medium text-[#123D24]">
              <Loader2 className="animate-spin text-[#245B3A]" size={16} />
              <span className="band-num">
                已用时 {elapsedSeconds} 秒 · 预计 15-35 秒完成，请勿关闭页面
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#E2E4DC]">
              <div
                className="shimmer-overlay h-full rounded-full bg-[#245B3A] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {STAGES.map((stage, index) => (
              <div
                className={
                  index <= activeStage
                    ? "flex items-center gap-2 rounded-2xl border border-[#245B3A]/35 bg-[#EBF7F0] p-4 text-sm font-medium text-[#123D24] transition-all duration-300"
                    : "flex items-center gap-2 rounded-2xl border border-[#EBECE6] bg-[#FAF9F5] p-4 text-sm text-[#7E8881] transition-all duration-300"
                }
                key={stage}
              >
                {index < activeStage ? (
                  <CheckCircle2
                    className="animate-pop-check text-[#1D6B42]"
                    size={16}
                  />
                ) : index === activeStage ? (
                  <Loader2 className="animate-spin text-[#245B3A]" size={16} />
                ) : (
                  <span className="h-4 w-4 rounded-full border-2 border-[#E2E4DC]" />
                )}
                {stage}
              </div>
            ))}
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
        </CardContent>
      </Card>
    );
  }

  const wordProgressPercent = Math.min(
    100,
    Math.round((wordCount / RECOMMENDED_ESSAY_WORDS) * 100),
  );

  return (
    <>
      <div ref={formTopRef} />
      <PageHeading
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="soft">免注册体验 · 限 1 次</Badge>
            <Link href="/auth/login?next=/write">
              <Button size="sm" variant="outline">
                已有账号登录
              </Button>
            </Link>
          </div>
        }
        description="无需注册，立即体验结构化四维评分与点击即显逐句红黄标注。"
        title="免费体验 AI 雅思写作诊断"
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_290px]">
        <Card>
          <CardHeader className="pb-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle>Task 2 体验画布</CardTitle>
              <div className="flex items-center gap-2 rounded-full border border-[#DDE5DC] bg-[#FAFBF7] px-3 py-1 text-xs">
                <Clock
                  className={
                    remainingSeconds <= 300 ? "text-[#A33F31]" : "text-[#2F6B45]"
                  }
                  size={14}
                />
                <span className="font-mono font-medium text-[#123D24]">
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
            <form className="space-y-4" onSubmit={handleSubmit}>
              <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
                <label className="block space-y-1.5 text-sm font-medium text-[#132018]">
                  <span className="block">话题分类</span>
                  <Input
                    list="trial-topic-type-options"
                    onChange={(event) => setTopicType(event.target.value)}
                    placeholder="例如：教育 / 科技"
                    value={topicType}
                  />
                  <datalist id="trial-topic-type-options">
                    {topicTypeOptions.map((option) => (
                      <option key={option} value={option} />
                    ))}
                  </datalist>
                </label>
                <label className="block space-y-1.5 text-sm font-medium text-[#132018]">
                  <span className="block">目标分数</span>
                  <Select
                    onChange={(event) => setSelectedTargetBand(event.target.value)}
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
                  onChange={(event) => {
                    setPromptText(event.target.value);
                    setActiveStrategyTip(null);
                  }}
                  placeholder="在此粘贴或从下方精选题目一键填入..."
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
                  <span>英文作文正文</span>
                  <span className="text-xs font-normal text-[#5F6B61]">
                    <strong className="text-[#123D24]">{wordCount}</strong> /{" "}
                    {RECOMMENDED_ESSAY_WORDS} 词（{MIN_ESSAY_WORDS}-{MAX_ESSAY_WORDS}）
                  </span>
                </span>
                <Textarea
                  className="min-h-64 leading-7"
                  onChange={(event) => setEssayText(event.target.value)}
                  placeholder="Start writing your essay here..."
                  rows={10}
                  value={essayText}
                />
                <div className="h-1.5 overflow-hidden rounded-full bg-[#E9EEE8]">
                  <div
                    className="h-full bg-[#2F6B45] transition-all"
                    style={{ width: `${wordProgressPercent}%` }}
                  />
                </div>
              </label>

              <StatusMessage message={statusMessage} type={statusType} />

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <Button onClick={loadSampleEssay} size="sm" type="button" variant="soft">
                  填入示例作文快速体验
                </Button>
                <Button size="lg" type="submit">
                  免费生成诊断报告
                  <ArrowRight size={17} />
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* 精简单卡体验说明侧栏 */}
        <aside className="xl:sticky xl:top-6 xl:self-start">
          <Card className="border-[#CFE0CC] bg-[#F3F8F2]">
            <CardContent className="space-y-4 p-5 text-sm leading-6">
              <p className="flex items-center gap-2 font-semibold text-[#123D24]">
                <Sparkles size={17} className="text-[#2F6B45]" />
                本次免费体验包含
              </p>
              <ul className="space-y-2 text-xs leading-5 text-[#5F6B61]">
                <li>• 真实 Gemini 四维评分与雅思进位校准</li>
                <li>• 沉浸式标红/标黄点击即显批注</li>
                <li>• 登录后一键导入报告，无需重跑</li>
              </ul>
              <div className="flex items-start gap-2 rounded-xl bg-white/80 p-3 text-xs leading-5 text-[#5F6B61]">
                <ShieldCheck className="mt-0.5 shrink-0 text-[#2F6B45]" size={15} />
                反馈仅用于训练诊断，不代表官方 IELTS 成绩。
              </div>
            </CardContent>
          </Card>
        </aside>
      </div>

      <PromptBankSection
        onSelectPrompt={applySamplePrompt}
        title="没有现成题目？精选五大题型一键填入"
      />
    </>
  );
}
