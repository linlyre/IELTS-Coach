"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  CheckCircle2,
  Highlighter,
  Layers,
  RotateCw,
  Target,
  TrendingUp,
} from "lucide-react";

import { AnimatedBand } from "@/components/animated-band";
import { cn } from "@/lib/utils";

type StoryStep = {
  bullets: [string, string];
  desc: string;
  id: number;
  num: string;
  pain: string;
  title: string;
};

const STORY_STEPS: StoryStep[] = [
  {
    bullets: ["TR / CC / LR / GRA 官方 0.5 进位校准", "自动标记当前最大短板与优先改进策略"],
    desc: "普通 AI 常给出一段泛泛夸奖加笼统建议；我们按雅思四维评分维度拆解，一眼定位卡住 6.5 的真正瓶颈。",
    id: 0,
    num: "01",
    pain: "告别泛泛而谈",
    title: "四维诊断，直接钉死最大短板",
  },
  {
    bullets: ["按原文阅读顺序严格编号 1 → N", "先红删原错词，再绿增推荐表达"],
    desc: "不用在长段批注里来回找原句。点击任意高亮处，右侧检视器同步聚焦词级 Diff，修改轨迹一目了然。",
    id: 1,
    num: "02",
    pain: "看得见的句子手术",
    title: "顺序红黄批注 + 词级 Diff",
  },
  {
    bullets: ["隐藏参考答案，先独立重写再即时判分", "v1 → v2 分数对比与错句收敛率实证"],
    desc: "看完建议不等于学会。改句通过立即盖下考官批阅印章，复写整篇后用真实分数证明进步。",
    id: 2,
    num: "03",
    pain: "改完当场验分",
    title: "互动判分 + 复写提分实证",
  },
  {
    bullets: ["标红错题、标黄升级与通过佳句自动归集", "Space / ← / → / M 键盘刷卡与进度持久化"],
    desc: "每写一篇，错题资产自动复利增长。考前打开闪卡库即可针对高频弱项快速查漏补缺。",
    id: 3,
    num: "04",
    pain: "越写越懂你的错题资产",
    title: "跨篇错题本与 3D 考前闪卡",
  },
];

const CRITERIA_BARS = [
  { key: "TR", label: "任务回应", score: 6.5, weak: false },
  { key: "CC", label: "连贯衔接", score: 6.0, weak: true },
  { key: "LR", label: "词汇资源", score: 6.5, weak: false },
  { key: "GRA", label: "语法准确", score: 6.0, weak: true },
];

export function HomeStorySection() {
  const [activeStep, setActiveStep] = useState(0);
  const [headerVisible, setHeaderVisible] = useState(false);
  const [storyMiniFlipped, setStoryMiniFlipped] = useState(false);
  const headerRef = useRef<HTMLDivElement>(null);
  const stepRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    const node = headerRef.current;
    if (!node) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setHeaderVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const observers: IntersectionObserver[] = [];

    stepRefs.current.forEach((el, index) => {
      if (!el) {
        return;
      }

      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              setActiveStep(index);
            }
          });
        },
        {
          rootMargin: "-32% 0px -38% 0px",
          threshold: 0.15,
        },
      );

      observer.observe(el);
      observers.push(observer);
    });

    return () => {
      observers.forEach((obs) => obs.disconnect());
    };
  }, []);

  return (
    <section className="mt-20">
      <div
        className={cn(
          "reveal-section mx-auto max-w-3xl text-center",
          headerVisible && "is-visible",
        )}
        ref={headerRef}
      >
        <p className="text-xs font-semibold tracking-[0.2em] text-[#8A5B0E]">
          HOW THE GROWTH LOOP WORKS
        </p>
        <h2 className="mt-3 font-serif text-3xl font-semibold leading-snug text-[#123D24] sm:text-4xl">
          不是又一个泛用 AI 改错，而是一套可验证的提分系统
        </h2>
        <p className="mt-3 text-base leading-7 text-[#5A665E]">
          向下滚动或点击左侧步骤，逐幕展开从诊断、精修、验分到沉淀的完整教学闭环。
        </p>
      </div>

      <div className="mt-10 grid gap-6 lg:grid-cols-[0.92fr_1.08fr] lg:items-start">
        {/* 左栏：4 步渐进叙事卡 */}
        <div className="space-y-4">
          {STORY_STEPS.map((step, index) => {
            const isActive = activeStep === index;
            return (
              <button
                className={cn(
                  "block w-full cursor-pointer rounded-[22px] border p-6 text-left transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
                  isActive
                    ? "border-[#245B3A] bg-white shadow-[0_16px_40px_rgba(18,61,36,0.09)]"
                    : "border-[#E2E4DC] bg-[#FAF9F5]/80 opacity-80 hover:border-[#245B3A]/40 hover:opacity-100",
                )}
                key={step.id}
                onClick={() => {
                  setActiveStep(index);
                  if (index === 3) {
                    setStoryMiniFlipped(false);
                  }
                }}
                ref={(node) => {
                  stepRefs.current[index] = node;
                }}
                type="button"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={cn(
                      "band-num inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold",
                      isActive
                        ? "bg-[#123D24] text-white"
                        : "bg-[#E9F2EC] text-[#245B3A]",
                    )}
                  >
                    {step.num} · {step.pain}
                  </span>
                  {isActive ? (
                    <span className="h-2 w-2 rounded-full bg-[#C68B2C]" />
                  ) : null}
                </div>
                <h3 className="mt-4 font-serif text-xl font-semibold text-[#132018]">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-[#5A665E]">
                  {step.desc}
                </p>
                <ul className="mt-4 space-y-1.5 text-xs text-[#245B3A]">
                  {step.bullets.map((bullet) => (
                    <li className="flex items-center gap-2" key={bullet}>
                      <CheckCircle2 className="shrink-0" size={14} />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              </button>
            );
          })}
        </div>

        {/* 右栏：吸顶动态视觉舞台 */}
        <aside className="lg:sticky lg:top-8">
          <div className="rounded-[26px] border border-[#E2E4DC] bg-white p-6 shadow-[0_20px_50px_rgba(18,61,36,0.08)] sm:p-7">
            {activeStep === 0 ? (
              <div className="animate-academic-enter space-y-5" key="stage-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="inline-flex items-center gap-2 text-sm font-semibold text-[#123D24]">
                    <Target className="text-[#245B3A]" size={17} />
                    对比：普通 AI vs 结构化四维诊断
                  </p>
                  <span className="rounded-full bg-[#FBF4E4] px-2.5 py-0.5 text-[11px] font-semibold text-[#8A5B0E]">
                    0.5 进位校准
                  </span>
                </div>

                <div className="rounded-2xl border border-[#EBECE6] bg-[#FAF9F5] p-4 opacity-70">
                  <p className="text-[11px] font-semibold text-[#7E8881]">
                    普通通用聊天 AI
                  </p>
                  <p className="mt-1.5 text-xs leading-6 text-[#7E8881] line-through decoration-[#B44335]/35">
                    “你的文章整体不错，建议多用高级词汇、注意语法并丰富论据…”（无法定位扣分句，无法追踪长期弱项）
                  </p>
                </div>

                <div className="space-y-3 rounded-2xl border border-[#BBDAC7] bg-[#EBF7F0]/60 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#123D24]">
                      AI 雅思教练 · 四维校准
                    </span>
                    <span className="band-num text-xs font-semibold text-[#8A5B0E]">
                      短板锁定：GRA / CC
                    </span>
                  </div>
                  {CRITERIA_BARS.map((bar) => (
                    <div className="space-y-1" key={bar.key}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#132018]">
                          <strong className="mr-1.5">{bar.key}</strong>
                          {bar.label}
                        </span>
                        <span
                          className={cn(
                            "band-num font-semibold",
                            bar.weak ? "text-[#946200]" : "text-[#123D24]",
                          )}
                        >
                          {bar.score.toFixed(1)}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-white">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]",
                            bar.weak ? "bg-[#C68B2C]" : "bg-[#245B3A]",
                          )}
                          style={{ width: `${(bar.score / 9) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {activeStep === 1 ? (
              <div className="animate-academic-enter space-y-5" key="stage-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="inline-flex items-center gap-2 text-sm font-semibold text-[#123D24]">
                    <Highlighter className="text-[#946200]" size={17} />
                    聚焦聚光灯 + 词级 Diff
                  </p>
                  <Link
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#245B3A] hover:underline"
                    href="/report/demo/preview"
                  >
                    打开标注页
                    <ArrowUpRight size={13} />
                  </Link>
                </div>

                <div className="space-y-3 rounded-2xl border border-[#EBECE6] bg-[#FAF9F5] p-5 text-sm leading-7">
                  <p className="opacity-45">
                    Students can learn knowledge from different countries, and workers finish tasks remotely.
                  </p>
                  <p className="rounded-xl bg-white p-3.5 text-[#132018] shadow-xs ring-2 ring-[#B44335]/35">
                    <span className="mr-1.5 inline-flex h-4 min-w-4 -translate-y-0.5 items-center justify-center rounded-full bg-[#B44335] px-1 text-[10px] font-semibold text-white">
                      3
                    </span>
                    <del className="rounded bg-[#FDF1EF] px-1 text-[#B44335] line-through">
                      This
                    </del>{" "}
                    <ins className="animate-diff-ins rounded bg-[#EBF7F0] px-1 font-semibold text-[#1D6B42] no-underline">
                      This flexibility
                    </ins>{" "}
                    saves{" "}
                    <ins className="animate-diff-ins rounded bg-[#EBF7F0] px-1 font-semibold text-[#1D6B42] no-underline">
                      commuting
                    </ins>{" "}
                    time and gives{" "}
                    <del className="rounded bg-[#FDF1EF] px-1 text-[#B44335] line-through">
                      people more choices.
                    </del>{" "}
                    <ins className="animate-diff-ins rounded bg-[#EBF7F0] px-1 font-semibold text-[#1D6B42] no-underline">
                      learners broader access to global resources.
                    </ins>
                  </p>
                  <p className="opacity-45">
                    In conclusion, if used carefully, technology improves study and daily life.
                  </p>
                </div>

                <p className="rounded-xl bg-[#FEF8E6]/75 px-4 py-3 text-xs leading-6 text-[#946200]">
                  点击某一句时，其余段落自动柔化降噪，像私人外教用红笔把视线稳稳锁定在这一行。
                </p>
              </div>
            ) : null}

            {activeStep === 2 ? (
              <div className="animate-academic-enter space-y-5" key="stage-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="inline-flex items-center gap-2 text-sm font-semibold text-[#123D24]">
                    <TrendingUp className="text-[#245B3A]" size={17} />
                    互动改句判分 & 复写提分实证
                  </p>
                  <span className="animate-examiner-stamp inline-flex items-center gap-1 rounded-full border border-[#C68B2C]/60 bg-[#FBF4E4] px-2.5 py-0.5 text-[11px] font-semibold text-[#8A5B0E]">
                    <CheckCircle2 size={12} />
                    考官批阅通过 · 5/5
                  </span>
                </div>

                <div className="space-y-3 rounded-2xl border border-[#BBDAC7] bg-[#EBF7F0]/75 p-4 text-sm">
                  <p className="text-xs font-medium text-[#5A665E]">你的独立改写</p>
                  <p className="font-medium leading-6 text-[#123D24]">
                    However, some people argue that technology makes individuals overly dependent on machines.
                  </p>
                  <p className="rounded-xl bg-white/90 px-3.5 py-2.5 text-xs leading-5 text-[#5A665E]">
                    AI 评语：主谓一致完全修正，并替换了更自然的学术动词 argue 与 overly dependent。
                  </p>
                </div>

                <div className="flex items-center justify-between rounded-2xl bg-[#163D26] p-5 text-white">
                  <div>
                    <p className="text-xs text-[#CBE0D2]">v1 → v2 复写诊断分</p>
                    <div className="band-num mt-1 flex items-baseline gap-2.5">
                      <span className="text-lg text-white/55 line-through">5.5</span>
                      <span className="text-white/40">→</span>
                      <AnimatedBand
                        className="font-serif text-4xl font-semibold text-white"
                        from={5.5}
                        value={6.5}
                      />
                    </div>
                  </div>
                  <span className="gold-sheen-badge band-num rounded-full bg-[#FBF4E4] px-3 py-1 text-xs font-semibold text-[#8A5B0E]">
                    +1.0 Band
                  </span>
                </div>
              </div>
            ) : null}

            {activeStep === 3 ? (
              <div className="animate-academic-enter space-y-5" key="stage-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="inline-flex items-center gap-2 text-sm font-semibold text-[#123D24]">
                    <Layers className="text-[#245B3A]" size={17} />
                    3D 闪卡 + 长期提分轨迹
                  </p>
                  <Link
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#245B3A] hover:underline"
                    href="/notebook"
                  >
                    进入错题本
                    <ArrowUpRight size={13} />
                  </Link>
                </div>

                <div className="card-3d-scene">
                  <div
                    className={cn(
                      "card-3d-inner cursor-pointer",
                      storyMiniFlipped && "is-flipped",
                    )}
                    onClick={() => setStoryMiniFlipped((prev) => !prev)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setStoryMiniFlipped((prev) => !prev);
                      }
                    }}
                    role="button"
                    tabIndex={0}
                  >
                    <div className="card-3d-face rounded-2xl border border-[#E2E4DC] bg-[#FAF9F5] p-5">
                      <p className="text-[11px] font-medium text-[#B44335]">
                        语法错题 · 主谓一致（点击 3D 翻面）
                      </p>
                      <p className="mt-3 font-serif text-base leading-7 text-[#132018]">
                        However, some people says technology make people lazy.
                      </p>
                      <p className="mt-3 inline-flex items-center gap-1 text-xs text-[#245B3A]">
                        <RotateCw size={12} />
                        点击翻面
                      </p>
                    </div>
                    <div className="card-3d-face card-3d-back rounded-2xl border border-[#BBDAC7] bg-[#EBF7F0] p-5">
                      <p className="text-[11px] font-semibold text-[#1D6B42]">
                        推荐改写
                      </p>
                      <p className="mt-3 font-serif text-base font-semibold leading-7 text-[#123D24]">
                        However, some people say technology makes people lazy.
                      </p>
                      <p className="mt-3 text-xs text-[#5A665E]">
                        已自动同步至错题本并持久化掌握进度。
                      </p>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#EBECE6] bg-[#FAF9F5] p-4">
                  <div className="mb-3 flex items-center justify-between text-xs text-[#5A665E]">
                    <span>6 周复训分数轨迹示意</span>
                    <span className="band-num font-semibold text-[#123D24]">
                      5.5 → 7.0
                    </span>
                  </div>
                  <div className="grid grid-cols-4 items-end gap-3 pt-2">
                    {[
                      { h: "h-10", label: "第 1 篇", score: "5.5" },
                      { h: "h-14", label: "第 3 篇", score: "6.0" },
                      { h: "h-20", label: "第 5 篇", score: "6.5" },
                      { h: "h-24", label: "第 8 篇", score: "7.0" },
                    ].map((bar, idx) => (
                      <div className="flex flex-col items-center gap-1.5" key={bar.label}>
                        <span className="band-num text-[11px] font-semibold text-[#123D24]">
                          {bar.score}
                        </span>
                        <div
                          className={cn(
                            "w-full rounded-t-lg transition-all duration-500",
                            bar.h,
                            idx === 3 ? "bg-[#C68B2C]" : "bg-[#245B3A]",
                          )}
                        />
                        <span className="text-[10px] text-[#7E8881]">{bar.label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </aside>
      </div>
    </section>
  );
}
