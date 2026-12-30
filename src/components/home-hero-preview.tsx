"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  CheckCircle2,
  Layers,
  Pause,
  Play,
  RotateCw,
  Sparkles,
  TrendingUp,
} from "lucide-react";

import { AnimatedBand } from "@/components/animated-band";
import { cn } from "@/lib/utils";

type ShowcaseTab = "diff" | "revision" | "flashcard";
type DiffSentenceId = 1 | 2;
type DramaStage = 0 | 1 | 2 | 3;

const TABS: Array<{ id: ShowcaseTab; label: string; sub: string }> = [
  { id: "diff", label: "逐句红黄 Diff", sub: "Live Demo" },
  { id: "revision", label: "v1 → v2 提分对比", sub: "Revision Proof" },
  { id: "flashcard", label: "考前 3D 闪卡", sub: "Mistake Notebook" },
];

const DRAMA_STEPS: Array<{ stage: DramaStage; label: string }> = [
  { stage: 0, label: "① 审题扫描" },
  { stage: 1, label: "② 红黄定位" },
  { stage: 2, label: "③ 词级精修" },
  { stage: 3, label: "④ 提分校准" },
];

const SENTENCE_DIFF_MAP: Record<
  DiffSentenceId,
  {
    badge: string;
    category: string;
    explanation: string;
    tokens: Array<{ type: "same" | "del" | "ins"; text: string }>;
    tone: "yellow" | "red";
  }
> = {
  1: {
    badge: "标黄 1 · 表达升级",
    category: "Lexical Resource",
    explanation: "think / advantages / disadvantages 偏口语，替换为学术高频搭配更自然。",
    tokens: [
      { text: "Many people ", type: "same" },
      { text: "think", type: "del" },
      { text: "believe", type: "ins" },
      { text: " that technology ", type: "same" },
      { text: "has", type: "del" },
      { text: "offers", type: "ins" },
      { text: " more ", type: "same" },
      { text: "advantages than disadvantages.", type: "del" },
      { text: "benefits than drawbacks.", type: "ins" },
    ],
    tone: "yellow",
  },
  2: {
    badge: "标红 2 · 指代略泛",
    category: "Coherence & Cohesion",
    explanation: "句首 This 指代模糊，补足具体名词短语与受益对象后逻辑更清晰。",
    tokens: [
      { text: "This", type: "del" },
      { text: "This flexibility", type: "ins" },
      { text: " saves ", type: "same" },
      { text: "commuting ", type: "ins" },
      { text: "time and gives ", type: "same" },
      { text: "people more choices.", type: "del" },
      { text: "learners broader access to global resources.", type: "ins" },
    ],
    tone: "red",
  },
};

export function HomeHeroPreview() {
  const [activeTab, setActiveTab] = useState<ShowcaseTab>("diff");
  const [dramaStage, setDramaStage] = useState<DramaStage>(0);
  const [selectedSentence, setSelectedSentence] = useState<DiffSentenceId>(2);
  const [isPaused, setIsPaused] = useState(false);
  const [miniFlipped, setMiniFlipped] = useState(false);

  // 第一幕活体批改剧场：每 1.5s 自动推进一步，悬停或用户手动接管后暂停
  useEffect(() => {
    if (isPaused || activeTab !== "diff") {
      return;
    }

    const timer = window.setInterval(() => {
      setDramaStage((prev) => ((prev + 1) % 4) as DramaStage);
    }, 1550);

    return () => window.clearInterval(timer);
  }, [activeTab, isPaused]);

  function handleSelectSentence(id: DiffSentenceId) {
    setIsPaused(true);
    setSelectedSentence(id);
    setDramaStage((prev) => (prev < 2 ? 2 : prev));
  }

  function handleJumpStage(stage: DramaStage) {
    setIsPaused(true);
    setDramaStage(stage);
  }

  const activeDiff = SENTENCE_DIFF_MAP[selectedSentence];
  const marksVisible = dramaStage >= 1;
  const diffVisible = dramaStage >= 2;
  const scoreVisible = dramaStage >= 3;

  return (
    <section
      aria-label="产品实时演示舞台"
      className="animate-stagger-4 mt-10 rounded-[28px] border border-[#1E472D]/40 bg-[#163D26] p-4 shadow-[0_26px_64px_rgba(18,61,36,0.22)] sm:p-5"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className="relative overflow-hidden rounded-[22px] border border-white/10 bg-[#163D26] p-5 text-[#F7F6F2] sm:p-7">
        {/* 暖金与柔绿克制氛围光 */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#C68B2C]/22 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-20 h-64 w-64 rounded-full bg-[#3A7E56]/25 blur-3xl"
        />

        {/* 顶部交互切换条 */}
        <div className="relative mb-6 flex flex-col gap-3 border-b border-white/12 pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  className={cn(
                    "shrink-0 whitespace-nowrap cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium transition-all duration-200",
                    active
                      ? "bg-[#FBF4E4] text-[#8A5B0E] shadow-xs"
                      : "bg-white/8 text-white/75 hover:bg-white/15 hover:text-white",
                  )}
                  key={tab.id}
                  onClick={() => {
                    setActiveTab(tab.id);
                    if (tab.id === "diff") {
                      setDramaStage(0);
                    }
                    if (tab.id === "flashcard") {
                      setMiniFlipped(false);
                    }
                  }}
                  type="button"
                >
                  <span>{tab.label}</span>
                  <span className="ml-1.5 hidden opacity-65 xl:inline">
                    {tab.sub}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-3">
            {activeTab === "diff" ? (
              <button
                aria-label={isPaused ? "继续自动演绎" : "暂停自动演绎"}
                className="inline-flex shrink-0 whitespace-nowrap cursor-pointer items-center gap-1 rounded-full border border-white/15 bg-white/8 px-3 py-1 text-[11px] text-white/85 transition hover:bg-white/15 hover:text-white"
                onClick={() => setIsPaused((prev) => !prev)}
                type="button"
              >
                {isPaused ? <Play size={11} /> : <Pause size={11} />}
                {isPaused ? "继续演绎" : "暂停"}
              </button>
            ) : null}
            <Link
              className="inline-flex shrink-0 whitespace-nowrap items-center gap-1 text-xs font-medium text-[#EBD9AE] transition hover:text-white"
              href="/report/demo/preview"
            >
              亲自体验完整示例
              <ArrowUpRight size={14} />
            </Link>
          </div>
        </div>

        {/* Tab 1：活体批改剧场 */}
        {activeTab === "diff" ? (
          <div className="relative space-y-4">
            <div className="grid gap-5 lg:grid-cols-[1.18fr_0.82fr]">
              {/* 左侧原文 + 扫描光束 + 可点击高亮句 */}
              <div className="relative overflow-hidden rounded-2xl border border-[#E2E4DC]/90 bg-[#FAF9F5] p-5 text-[#132018] shadow-sm">
                {dramaStage === 0 ? (
                  <div
                    aria-hidden="true"
                    className="animate-scan-beam pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-transparent via-[#245B3A]/18 to-transparent"
                  />
                ) : null}

                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#123D24]">
                    Task 2 原始作文切片
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="rounded-full bg-[#FDF1EF] px-2 py-0.5 text-[11px] font-medium text-[#B44335]">
                      ● 标红 1
                    </span>
                    <span className="rounded-full bg-[#FEF8E6] px-2 py-0.5 text-[11px] font-medium text-[#946200]">
                      ● 标黄 1
                    </span>
                  </span>
                </div>

                <p className="font-serif text-[14.5px] leading-8">
                  <button
                    className={cn(
                      "inline cursor-pointer rounded px-1 py-0.5 text-left transition-all duration-300",
                      marksVisible
                        ? "bg-[#FEF8E6] text-[#946200]"
                        : "bg-transparent text-[#132018]",
                      marksVisible &&
                        selectedSentence === 1 &&
                        "ring-1.5 ring-[#C68B2C] animate-mark-pulse-yellow",
                    )}
                    onClick={() => handleSelectSentence(1)}
                    type="button"
                  >
                    {marksVisible ? (
                      <span className="mr-1 inline-flex h-4 min-w-4 -translate-y-0.5 items-center justify-center rounded-full bg-[#C68B2C] px-1 font-sans text-[10px] font-semibold leading-none text-white">
                        1
                      </span>
                    ) : null}
                    Many people think that technology has more advantages than disadvantages.
                  </button>{" "}
                  For example, students learn from global courses, and workers finish tasks remotely.{" "}
                  <button
                    className={cn(
                      "inline cursor-pointer rounded px-1 py-0.5 text-left transition-all duration-300",
                      marksVisible
                        ? "bg-[#FDF1EF] text-[#B44335]"
                        : "bg-transparent text-[#132018]",
                      marksVisible &&
                        selectedSentence === 2 &&
                        "ring-1.5 ring-[#B44335] animate-mark-pulse-red",
                    )}
                    onClick={() => handleSelectSentence(2)}
                    type="button"
                  >
                    {marksVisible ? (
                      <span className="mr-1 inline-flex h-4 min-w-4 -translate-y-0.5 items-center justify-center rounded-full bg-[#B44335] px-1 font-sans text-[10px] font-semibold leading-none text-white">
                        2
                      </span>
                    ) : null}
                    This saves time and gives people more choices.
                  </button>
                </p>

                <p className="mt-3 text-[11px] text-[#7E8881]">
                  点击句中标黄 1 或标红 2，可随时接管并切换右侧词级 Diff。
                </p>
              </div>

              {/* 右侧词级 Diff + 提分仪表 */}
              <div className="flex flex-col justify-between gap-4 rounded-2xl border border-white/15 bg-white/8 p-5 backdrop-blur-sm">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#FBF4E4]">
                      <Sparkles size={13} />
                      {diffVisible ? activeDiff.badge : "AI 私教正在定位扣分句…"}
                    </span>
                    <span className="text-white/65">{activeDiff.category}</span>
                  </div>

                  {diffVisible ? (
                    <div
                      className="animate-academic-enter space-y-2.5"
                      key={`diff-${selectedSentence}-${dramaStage >= 2 ? "on" : "off"}`}
                    >
                      <p className="rounded-xl bg-[#FAF9F5] p-3.5 text-sm leading-7 text-[#132018]">
                        {activeDiff.tokens.map((token, idx) => {
                          if (token.type === "del") {
                            return (
                              <del
                                className="mx-0.5 inline-block rounded bg-[#FDF1EF] px-1 text-[#B44335] line-through decoration-[#B44335]/80"
                                key={idx}
                              >
                                {token.text}
                              </del>
                            );
                          }
                          if (token.type === "ins") {
                            return (
                              <ins
                                className="animate-diff-ins mx-0.5 inline-block rounded bg-[#EBF7F0] px-1 font-semibold text-[#1D6B42] no-underline"
                                key={idx}
                              >
                                {token.text}
                              </ins>
                            );
                          }
                          return <span key={idx}>{token.text}</span>;
                        })}
                      </p>
                      <p className="text-xs leading-5 text-[#D6E5DB]">
                        {activeDiff.explanation}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5 rounded-xl border border-white/10 bg-white/5 p-4">
                      <div className="shimmer-overlay h-3 w-3/4 rounded-full bg-white/15" />
                      <div className="shimmer-overlay h-3 w-full rounded-full bg-white/12" />
                      <div className="shimmer-overlay h-3 w-2/3 rounded-full bg-white/10" />
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between border-t border-white/10 pt-3">
                  <div className="flex items-baseline gap-2 text-xs">
                    <span className="text-white/65">预估复写后</span>
                    {scoreVisible ? (
                      <AnimatedBand
                        className="font-serif text-xl font-semibold text-white"
                        from={5.5}
                        key="hero-band-up"
                        value={6.5}
                      />
                    ) : (
                      <span className="band-num font-serif text-xl font-semibold text-white/65">
                        5.5
                      </span>
                    )}
                  </div>
                  <span
                    className={cn(
                      "band-num rounded-full bg-[#FBF4E4] px-2.5 py-0.5 text-xs font-semibold text-[#8A5B0E]",
                      scoreVisible && "gold-sheen-badge",
                    )}
                  >
                    {scoreVisible ? "+1.0 Band" : "等待校准"}
                  </span>
                </div>
              </div>
            </div>

            {/* 4 拍演绎进度条 */}
            <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-4">
              {DRAMA_STEPS.map((item) => {
                const isActive = dramaStage === item.stage;
                const isPast = dramaStage > item.stage;
                return (
                  <button
                    className={cn(
                      "cursor-pointer space-y-1.5 rounded-xl px-2.5 py-1.5 text-left transition-colors",
                      isActive ? "bg-white/12" : "hover:bg-white/8",
                    )}
                    key={item.stage}
                    onClick={() => handleJumpStage(item.stage)}
                    type="button"
                  >
                    <p
                      className={cn(
                        "text-[11px] font-medium",
                        isActive
                          ? "text-[#FBF4E4]"
                          : isPast
                            ? "text-[#CBE0D2]"
                            : "text-white/50",
                      )}
                    >
                      {item.label}
                    </p>
                    <div className="h-1 overflow-hidden rounded-full bg-white/15">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
                          isActive
                            ? "w-full bg-[#E8C57B]"
                            : isPast
                              ? "w-full bg-[#68A87E]"
                              : "w-0",
                        )}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* Tab 2：v1 → v2 提分对比 */}
        {activeTab === "revision" ? (
          <div
            className="animate-academic-enter relative grid gap-5 lg:grid-cols-[0.9fr_1.1fr]"
            key="revision"
          >
            <div className="flex flex-col justify-between rounded-2xl border border-white/15 bg-white/8 p-5">
              <div>
                <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#EBD9AE]">
                  <TrendingUp size={14} />
                  复写提分实证（v1 → v2）
                </p>
                <div className="band-num mt-3 flex items-baseline gap-3">
                  <span className="text-2xl text-white/60 line-through">5.5</span>
                  <span className="text-xl text-white/40">→</span>
                  <AnimatedBand
                    className="font-serif text-5xl font-semibold text-white"
                    from={5.5}
                    value={6.5}
                  />
                  <span className="gold-sheen-badge rounded-full bg-[#FBF4E4] px-2.5 py-0.5 text-xs font-semibold text-[#8A5B0E]">
                    +1.0 Band
                  </span>
                </div>
              </div>
              <div className="mt-5 flex items-center justify-between rounded-xl bg-white/8 px-3.5 py-2.5 text-xs">
                <span className="text-white/80">标红错句显著收敛</span>
                <span className="band-num font-semibold text-[#CBE0D2]">
                  4 处 → 2 处 (-50%)
                </span>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {[
                { name: "任务回应 TR", prev: "5.5", curr: "6.5", delta: "+1.0" },
                { name: "连贯衔接 CC", prev: "5.5", curr: "6.0", delta: "+0.5" },
                { name: "词汇资源 LR", prev: "6.0", curr: "6.5", delta: "+0.5" },
                { name: "语法准确 GRA", prev: "5.0", curr: "6.0", delta: "+1.0" },
              ].map((item) => (
                <div
                  className="rounded-2xl border border-[#E2E4DC]/90 bg-[#FAF9F5] p-4 text-[#132018]"
                  key={item.name}
                >
                  <p className="text-xs text-[#5A665E]">{item.name}</p>
                  <div className="band-num mt-2 flex items-baseline justify-between">
                    <span className="text-base font-semibold">
                      {item.prev} → {item.curr}
                    </span>
                    <span className="rounded-full bg-[#EBF7F0] px-2 py-0.5 text-xs font-semibold text-[#1D6B42]">
                      {item.delta}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {/* Tab 3：可翻转迷你 3D 闪卡 */}
        {activeTab === "flashcard" ? (
          <div className="animate-academic-enter relative space-y-3" key="flashcard">
            <div className="card-3d-scene mx-auto max-w-2xl">
              <div
                className={cn(
                  "card-3d-inner cursor-pointer",
                  miniFlipped && "is-flipped",
                )}
                onClick={() => setMiniFlipped((prev) => !prev)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setMiniFlipped((prev) => !prev);
                  }
                }}
                role="button"
                tabIndex={0}
              >
                <div className="card-3d-face flex flex-col justify-between rounded-2xl border border-[#E2E4DC] bg-[#FAF9F5] p-6 text-[#132018] shadow-sm">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#7E8881]">
                      <Layers className="text-[#245B3A]" size={14} />
                      考前闪卡 · 正面（点击翻转看高分改写）
                    </span>
                    <span className="rounded-full bg-[#FEF8E6] px-2 py-0.5 font-medium text-[#946200]">
                      观点展开不足
                    </span>
                  </div>
                  <p className="mt-5 font-serif text-lg leading-8 text-[#132018]">
                    Technology makes our life easier and more comfortable.
                  </p>
                  <p className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium text-[#245B3A]">
                    <RotateCw size={13} />
                    轻点卡片翻转查看参考表达
                  </p>
                </div>

                <div className="card-3d-face card-3d-back flex flex-col justify-between rounded-2xl border border-[#BBDAC7] bg-[#EBF7F0] p-6 text-[#132018] shadow-sm">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#1D6B42]">
                      <CheckCircle2 size={14} />
                      自动沉淀 · 推荐高分表达
                    </span>
                    <span className="text-[#5A665E]">Task Response</span>
                  </div>
                  <p className="mt-5 font-serif text-lg font-semibold leading-8 text-[#123D24]">
                    Technology streamlines daily routines and allows people to work, study and communicate more conveniently.
                  </p>
                  <p className="mt-5 text-xs text-[#5A665E]">
                    已自动跨篇汇入「个人句型错题本」，支持键盘 Space / ← / → / M 高效刷卡。
                  </p>
                </div>
              </div>
            </div>
            <p className="text-center text-xs text-[#CBE0D2]">
              <Link className="underline-offset-4 hover:underline" href="/notebook">
                直接体验完整 7 张示例闪卡 →
              </Link>
            </p>
          </div>
        ) : null}
      </div>
    </section>
  );
}
