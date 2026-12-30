"use client";

import { useState } from "react";
import { CheckCircle2, ChevronDown, ChevronUp, Loader2, Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusMessage } from "@/components/status-message";
import { Textarea } from "@/components/ui/textarea";

export type PracticeSentence = {
  id: string;
  type: "red" | "yellow";
  category: string;
  original: string;
  issue: string;
};

type DrillAiFeedback = {
  passed: boolean;
  score: number;
  feedback: string;
  improved_example: string;
  original_sentence?: string;
  checked_at?: string;
};

type TrainingTask = {
  id: string;
  title: string;
  description: string;
  estimatedMinutes: number;
  focusArea: string;
  status: string;
  rawStatus?: "pending" | "completed";
  userSubmission?: string | null;
  aiFeedback?: DrillAiFeedback | null;
};

function pickInitialSentence(
  task: TrainingTask,
  sentences: PracticeSentence[],
): PracticeSentence | null {
  if (sentences.length === 0) {
    return null;
  }

  const matched = sentences.find((item) => item.category === task.focusArea);
  return matched ?? sentences[0];
}

export function TrainingPlanCard({
  demoPreviewMode = false,
  disabled,
  onStatusChange,
  practiceSentences = [],
  tasks,
}: {
  demoPreviewMode?: boolean;
  disabled: boolean;
  onStatusChange?: (taskId: string, status: "pending" | "completed") => void;
  practiceSentences?: PracticeSentence[];
  tasks: TrainingTask[];
}) {
  const [pendingTaskId, setPendingTaskId] = useState<string | null>(null);
  const [statusOverrides, setStatusOverrides] = useState<
    Record<string, "pending" | "completed">
  >({});
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [selectedSentenceMap, setSelectedSentenceMap] = useState<Record<string, string>>(
    {},
  );
  const [rewriteDrafts, setRewriteDrafts] = useState<Record<string, string>>({});
  const [evaluatingTaskId, setEvaluatingTaskId] = useState<string | null>(null);
  const [feedbackOverrides, setFeedbackOverrides] = useState<
    Record<string, DrillAiFeedback>
  >({});
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"error" | "success">("error");

  function getTaskCompleted(task: TrainingTask) {
    const override = statusOverrides[task.id];
    if (override) {
      return override === "completed";
    }
    return task.rawStatus === "completed" || task.status === "已完成";
  }

  async function toggleTaskStatus(task: TrainingTask) {
    const currentlyCompleted = getTaskCompleted(task);
    const previousStatus: "pending" | "completed" = currentlyCompleted
      ? "completed"
      : "pending";
    const nextStatus: "pending" | "completed" = currentlyCompleted
      ? "pending"
      : "completed";

    setPendingTaskId(task.id);
    setMessage("");
    setStatusOverrides((prev) => ({ ...prev, [task.id]: nextStatus }));
    onStatusChange?.(task.id, nextStatus);

    try {
      const response = await fetch(`/api/drills/${task.id}`, {
        body: JSON.stringify({ status: nextStatus }),
        headers: {
          "Content-Type": "application/json",
        },
        method: "PATCH",
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!response.ok) {
        setStatusOverrides((prev) => ({ ...prev, [task.id]: previousStatus }));
        onStatusChange?.(task.id, previousStatus);
        setMessageType("error");
        setMessage(payload.error ?? "训练任务更新失败，请稍后重试。");
        return;
      }
    } catch {
      setStatusOverrides((prev) => ({ ...prev, [task.id]: previousStatus }));
      onStatusChange?.(task.id, previousStatus);
      setMessageType("error");
      setMessage("网络异常，训练任务更新失败，请稍后重试。");
    } finally {
      setPendingTaskId(null);
    }
  }

  function resolveActiveSentence(task: TrainingTask): PracticeSentence | null {
    const selectedId = selectedSentenceMap[task.id];
    if (selectedId) {
      const found = practiceSentences.find((item) => item.id === selectedId);
      if (found) {
        return found;
      }
    }

    return pickInitialSentence(task, practiceSentences);
  }

  async function submitInteractiveEval(task: TrainingTask) {
    const sentence = resolveActiveSentence(task);
    const userRewrite = (rewriteDrafts[task.id] ?? "").trim();

    if (!sentence) {
      return;
    }

    if (!userRewrite) {
      setMessageType("error");
      setMessage("请先输入你的英文改写句再提交判分。");
      return;
    }

    setEvaluatingTaskId(task.id);
    setMessage("");

    if (demoPreviewMode) {
      window.setTimeout(() => {
        setFeedbackOverrides((prev) => ({
          ...prev,
          [task.id]: {
            feedback:
              "示例交互体验：已有效修正主谓一致与单复数问题，句意衔接自然。免注册试写或登录后可对你的真实改写实时判分。",
            improved_example:
              "However, some people argue that technology makes individuals overly reliant on machines.",
            original_sentence: sentence.original,
            passed: true,
            score: 4,
          },
        }));
        setMessageType("success");
        setMessage("示例判分完成！注册或免费体验真实诊断即可对你的改写实时打分。");
        setEvaluatingTaskId(null);
      }, 450);
      return;
    }

    try {
      const response = await fetch(`/api/drills/${task.id}/evaluate`, {
        body: JSON.stringify({
          issueHint: sentence.issue,
          originalSentence: sentence.original,
          userRewrite,
        }),
        headers: {
          "Content-Type": "application/json",
        },
        method: "POST",
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        aiFeedback?: DrillAiFeedback;
        evaluation?: DrillAiFeedback;
      };

      if (!response.ok) {
        setMessageType("error");
        setMessage(payload.error ?? "AI 判分失败，请稍后重试。");
        return;
      }

      const feedback = payload.aiFeedback ?? payload.evaluation;
      if (feedback) {
        setFeedbackOverrides((prev) => ({
          ...prev,
          [task.id]: feedback,
        }));
        if (feedback.passed) {
          setStatusOverrides((prev) => ({ ...prev, [task.id]: "completed" }));
          onStatusChange?.(task.id, "completed");
          setMessageType("success");
          setMessage("改写达标！该训练任务已自动标记为已完成。");
        } else {
          setMessageType("error");
          setMessage("已收到教练反馈，可参考提示继续修改重试。");
        }
      }
    } finally {
      setEvaluatingTaskId(null);
    }
  }

  return (
    <Card id="training-plan">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>互动训练计划</CardTitle>
          <Badge variant="soft">
            {practiceSentences.length > 0 && !disabled
              ? "AI 即时判分"
              : "专项复训"}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {tasks.map((task) => {
          const isCompleted = getTaskCompleted(task);
          const isBusy = pendingTaskId === task.id;
          const isEvaluating = evaluatingTaskId === task.id;
          const isExpanded = expandedTaskId === task.id;
          const activeSentence = resolveActiveSentence(task);
          const feedback = feedbackOverrides[task.id] ?? task.aiFeedback ?? null;
          const canPractice = (demoPreviewMode || !disabled) && practiceSentences.length > 0;

          return (
            <div
              className="rounded-2xl border border-[#E9EEE8] bg-white p-4"
              key={task.id}
            >
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div>
                  <p className="font-medium text-[#102014]">{task.title}</p>
                  <p className="mt-1 text-sm text-[#5F6B61]">{task.description}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Badge variant="outline">{task.focusArea}</Badge>
                    <Badge variant="outline">{task.estimatedMinutes} 分钟</Badge>
                    {feedback ? (
                      <Badge variant={feedback.passed ? "soft" : "warning"}>
                        AI 评分 {feedback.score}/5
                      </Badge>
                    ) : null}
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Badge variant={isCompleted ? "soft" : "outline"}>
                    {isCompleted ? "已完成" : task.status}
                  </Badge>
                  {canPractice ? (
                    <Button
                      onClick={() =>
                        setExpandedTaskId((prev) => (prev === task.id ? null : task.id))
                      }
                      size="sm"
                      type="button"
                      variant={isExpanded ? "soft" : "default"}
                    >
                      <Sparkles size={14} />
                      {isExpanded
                        ? "收起练习"
                        : demoPreviewMode
                          ? "体验互动改句"
                          : isCompleted
                            ? "再练一次"
                            : "开始互动训练"}
                      {isExpanded ? (
                        <ChevronUp size={14} />
                      ) : (
                        <ChevronDown size={14} />
                      )}
                    </Button>
                  ) : null}
                  {!demoPreviewMode ? (
                    <Button
                      disabled={disabled || isBusy}
                      onClick={() => toggleTaskStatus(task)}
                      size="sm"
                      type="button"
                      variant="ghost"
                    >
                      {isBusy
                        ? "更新中..."
                        : isCompleted
                          ? "撤销"
                          : "手动完成"}
                    </Button>
                  ) : null}
                </div>
              </div>

              {isExpanded && canPractice && activeSentence ? (
                <div className="mt-4 space-y-4 rounded-2xl border border-[#CFE0CC] bg-[#F7FAF6] p-4">
                  {practiceSentences.length > 1 ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-medium text-[#5F6B61]">
                        选择练习句：
                      </span>
                      {practiceSentences.slice(0, 5).map((item, idx) => (
                        <button
                          className={
                            activeSentence.id === item.id
                              ? "rounded-full bg-[#2F6B45] px-2.5 py-1 text-xs font-medium text-white"
                              : "rounded-full border border-[#DDE5DC] bg-white px-2.5 py-1 text-xs text-[#5F6B61] hover:border-[#2F6B45]"
                          }
                          key={item.id}
                          onClick={() =>
                            setSelectedSentenceMap((prev) => ({
                              ...prev,
                              [task.id]: item.id,
                            }))
                          }
                          type="button"
                        >
                          {item.type === "red" ? "红" : "黄"} {idx + 1}
                        </button>
                      ))}
                    </div>
                  ) : null}

                  <div className="rounded-xl border border-[#E9EEE8] bg-white p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#123D24]">
                        原句（已隐藏参考答案，请先独立改写）
                      </span>
                      <Badge
                        className={
                          activeSentence.type === "red"
                            ? "bg-[#FCE7E2] text-[#8F3125]"
                            : "bg-[#FFF3BF] text-[#6F4A00]"
                        }
                      >
                        {activeSentence.issue}
                      </Badge>
                    </div>
                    <p className="mt-2 text-sm leading-6 text-[#102014]">
                      {activeSentence.original}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-medium text-[#102014]">
                      你的英文改写
                    </label>
                    <Textarea
                      disabled={isEvaluating}
                      onChange={(event) =>
                        setRewriteDrafts((prev) => ({
                          ...prev,
                          [task.id]: event.target.value,
                        }))
                      }
                      placeholder="在这里写下更准确、更自然的英文句子..."
                      rows={3}
                      value={rewriteDrafts[task.id] ?? task.userSubmission ?? ""}
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        disabled={isEvaluating}
                        onClick={() => submitInteractiveEval(task)}
                        size="sm"
                        type="button"
                      >
                        {isEvaluating ? (
                          <>
                            <Loader2 className="animate-spin" size={14} />
                            {demoPreviewMode ? "生成示例判分..." : "AI 教练判分中..."}
                          </>
                        ) : (
                          <>
                            <Sparkles size={14} />
                            {demoPreviewMode ? "体验模拟 AI 判分" : "提交 AI 即时判分"}
                          </>
                        )}
                      </Button>
                      {demoPreviewMode ? (
                        <Button
                          onClick={() =>
                            setRewriteDrafts((prev) => ({
                              ...prev,
                              [task.id]:
                                "However, some people argue that technology makes individuals too dependent on machines.",
                            }))
                          }
                          size="sm"
                          type="button"
                          variant="outline"
                        >
                          填入示例改写
                        </Button>
                      ) : null}
                    </div>
                  </div>

                  {feedback ? (
                    <div
                      className={
                        feedback.passed
                          ? "animate-academic-enter space-y-2.5 rounded-xl border border-[#BBDAC7] bg-[#EBF7F0] p-4 text-sm"
                          : "animate-academic-enter space-y-2.5 rounded-xl border border-[#E8D59C] bg-[#FEF8E6]/70 p-4 text-sm"
                      }
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-semibold text-[#123D24]">
                          {feedback.passed ? (
                            <CheckCircle2
                              className="animate-pop-check text-[#1D6B42]"
                              size={16}
                            />
                          ) : null}
                          <span className="band-num">
                            {feedback.passed
                              ? `改写通过 · ${feedback.score}/5`
                              : `可继续打磨 · ${feedback.score}/5`}
                          </span>
                        </div>
                        {feedback.passed ? (
                          <span
                            className="animate-examiner-stamp inline-flex items-center gap-1 rounded-full border border-[#C68B2C]/60 bg-[#FBF4E4] px-2.5 py-0.5 text-[11px] font-semibold text-[#8A5B0E] shadow-xs"
                            key={`${task.id}-${feedback.score}-${feedback.feedback.slice(0, 12)}`}
                          >
                            <CheckCircle2 size={12} />
                            考官批阅通过 · Passed
                          </span>
                        ) : null}
                      </div>
                      <p className="leading-6 text-[#132018]">{feedback.feedback}</p>
                      <p className="rounded-lg bg-white/85 px-3 py-2 text-xs leading-5 text-[#123D24]">
                        <span className="font-semibold">参考表达：</span>
                        {feedback.improved_example}
                      </p>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          );
        })}
        <StatusMessage message={message} type={messageType} />
      </CardContent>
    </Card>
  );
}
