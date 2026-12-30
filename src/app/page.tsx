import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { HomeHeroPreview } from "@/components/home-hero-preview";
import { HomeStorySection } from "@/components/home-story-section";
import { Button } from "@/components/ui/button";
import { getCurrentUserId } from "@/lib/auth";
import { hasSupabaseEnv } from "@/lib/supabase/env";

const trustAnchors = [
  { metric: "TR · CC · LR · GRA", label: "雅思四维评分全面对齐" },
  { metric: "0.5 Band", label: "官方进位规则精准校准" },
  { metric: "词级 Diff", label: "红删绿增直达每个扣分词" },
  { metric: "跨篇记忆", label: "错题闪卡自动沉淀复利" },
];

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let isAuthed = false;
  if (hasSupabaseEnv()) {
    try {
      isAuthed = Boolean(await getCurrentUserId());
    } catch {
      isAuthed = false;
    }
  }

  return (
    <AppShell
      initialIsAuthed={isAuthed}
      latestReportHref={isAuthed ? undefined : "/report/demo"}
    >
      {/* 第一幕：首屏错落开场 + 活体批改剧场 */}
      <section className="mx-auto max-w-4xl text-center">
        <p className="animate-stagger-1 mb-4 inline-flex items-center gap-2 rounded-full border border-[#E8D59C] bg-[#FBF4E4] px-3.5 py-1 text-xs font-semibold text-[#8A5B0E]">
          IELTS Writing Growth Coach · Task 2 私人教练
        </p>
        <h1 className="animate-stagger-2 font-serif text-5xl font-semibold leading-tight text-[#123D24] sm:text-6xl">
          你的雅思写作私人教练
        </h1>
        <p className="animate-stagger-3 mx-auto mt-5 max-w-2xl text-lg leading-8 text-[#5A665E]">
          告别泛用 AI 改错，建立「诊断 → 词级精修 → 复写实证 → 错题沉淀」的长期提分闭环，稳步冲击理想分数。
        </p>
        <div className="animate-stagger-4 mt-8 flex flex-col justify-center gap-3.5 sm:flex-row">
          {isAuthed ? (
            <>
              <Link href="/write">
                <Button size="lg">开始写作训练</Button>
              </Link>
              <Link href="/dashboard">
                <Button size="lg" variant="outline">
                  进入成长看板
                </Button>
              </Link>
            </>
          ) : (
            <>
              <Link href="/trial">
                <Button size="lg">
                  <Sparkles size={18} />
                  免注册免费诊断 1 次
                </Button>
              </Link>
              <Link href="/report/demo">
                <Button size="lg" variant="outline">
                  查看示例教练报告
                </Button>
              </Link>
              <Link href="/write">
                <Button size="lg" variant="soft">
                  登录开始系统训练
                </Button>
              </Link>
            </>
          )}
        </div>
      </section>

      <HomeHeroPreview />

      {/* 第二幕：学术方法论信任锚点条 */}
      <section className="mt-8 grid gap-px overflow-hidden rounded-[22px] border border-[#E2E4DC] bg-[#E2E4DC] sm:grid-cols-2 lg:grid-cols-4">
        {trustAnchors.map((item) => (
          <div
            className="bg-[#FAF9F5] px-5 py-4 text-center transition-colors hover:bg-white"
            key={item.metric}
          >
            <p className="band-num font-serif text-base font-semibold text-[#123D24]">
              {item.metric}
            </p>
            <p className="mt-1 text-xs text-[#5A665E]">{item.label}</p>
          </div>
        ))}
      </section>

      {/* 第三幕：随滚动渐进披露的 4 步提分闭环故事板 */}
      <HomeStorySection />

      {/* 第四幕：深牛津绿沉浸式转化收尾 */}
      <section className="relative mt-20 overflow-hidden rounded-[28px] bg-[#163D26] p-8 text-[#FAF9F5] shadow-[0_24px_60px_rgba(18,61,36,0.2)] sm:p-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-[#C68B2C]/22 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-20 -left-12 h-56 w-56 rounded-full bg-[#3A7E56]/25 blur-3xl"
        />

        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.2em] text-[#E8C57B]">
              START YOUR NEXT DRAFT
            </p>
            <h2 className="mt-2 font-serif text-3xl font-semibold leading-snug sm:text-4xl">
              下一篇 Task 2，让每一次修改都有据可循
            </h2>
            <p className="mt-3 text-sm leading-6 text-[#D8E5DC] sm:text-base">
              无需注册即可体验 1 次真实四维评分与逐句红黄标注，或先打开示例报告感受完整提分闭环。
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            {isAuthed ? (
              <>
                <Link href="/write">
                  <Button
                    className="bg-[#FBF4E4] text-[#8A5B0E] hover:bg-[#F3E5C3]"
                    size="lg"
                  >
                    开始写作训练
                    <ArrowRight size={17} />
                  </Button>
                </Link>
                <Link href="/dashboard">
                  <Button
                    className="border-white/25 bg-white/10 text-white hover:bg-white/20"
                    size="lg"
                    variant="outline"
                  >
                    进入成长看板
                  </Button>
                </Link>
              </>
            ) : (
              <>
                <Link href="/trial">
                  <Button
                    className="gold-sheen-badge bg-[#FBF4E4] text-[#8A5B0E] hover:bg-[#F3E5C3]"
                    size="lg"
                  >
                    <Sparkles size={17} />
                    免注册免费诊断 1 篇
                  </Button>
                </Link>
                <Link href="/report/demo">
                  <Button
                    className="border-white/25 bg-white/10 text-white hover:bg-white/20"
                    size="lg"
                    variant="outline"
                  >
                    先看完整示例报告
                    <ArrowRight size={16} />
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      <p className="mt-8 text-center text-xs text-[#7E8881]">
        AI 诊断仅用于写作训练参考，不代表官方 IELTS 成绩。
      </p>
    </AppShell>
  );
}
