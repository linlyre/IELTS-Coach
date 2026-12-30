import Link from "next/link";
import { redirect } from "next/navigation";
import { BookOpenCheck, CheckCircle2, Sparkles, TrendingUp } from "lucide-react";

import { signup } from "@/app/auth/actions";
import { AppShell } from "@/components/app-shell";
import { StatusMessage } from "@/components/status-message";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { getCurrentUserId, getUserProfile } from "@/lib/auth";

type SignupPageProps = {
  searchParams?: Promise<{
    message?: string;
    next?: string;
    type?: string;
  }>;
};

export const dynamic = "force-dynamic";

const VALUE_POINTS = [
  {
    desc: "对齐 TR / CC / LR / GRA 四维标准，红删绿增直达扣分句。",
    icon: Sparkles,
    title: "四维深度诊断 + 词级 Diff",
  },
  {
    desc: "当场重写关键句并即时判分，用真实分数对比验证进步。",
    icon: CheckCircle2,
    title: "互动改句判分 + v1 → v2 复写实证",
  },
  {
    desc: "错题与佳句自动沉淀，考前支持键盘快捷键闪卡高效自测。",
    icon: BookOpenCheck,
    title: "跨篇错题本与考前闪卡",
  },
] as const;

export default async function SignupPage({ searchParams }: SignupPageProps) {
  const params = await searchParams;
  const userId = await getCurrentUserId();
  const next =
    params?.next?.startsWith("/") && !params.next.startsWith("//")
      ? params.next
      : "/write";

  if (userId) {
    const profile = await getUserProfile(userId);
    redirect(
      profile?.onboarding_completed
        ? next
        : `/onboarding?next=${encodeURIComponent(next)}`,
    );
  }

  const loginHref =
    next !== "/write"
      ? `/auth/login?next=${encodeURIComponent(next)}`
      : "/auth/login";

  return (
    <AppShell>
      <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-stretch">
        <section className="flex flex-col justify-between rounded-[28px] bg-[#163D26] p-8 text-[#FAF9F5] shadow-[0_20px_50px_rgba(18,61,36,0.16)] sm:p-10">
          <div className="space-y-5">
            <p className="text-xs font-semibold tracking-[0.2em] text-[#E8C57B]">
              ACADEMIC WRITING GROWTH LOOP
            </p>
            <h1 className="font-serif text-2xl leading-snug font-semibold sm:text-3xl">
              建立你的个人雅思 Task 2 提分档案
            </h1>
            <p className="text-sm leading-6 text-[#D8E5DC]">
              创建账号后设定目标分与考试日期，每次写作的诊断报告、弱项演进与闪卡都会自动沉淀。
            </p>

            <div className="space-y-3 pt-2">
              {VALUE_POINTS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    className="flex items-start gap-3 rounded-2xl border border-white/12 bg-white/8 p-4"
                    key={item.title}
                  >
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#E8C57B]/15 text-[#E8C57B]">
                      <Icon size={16} />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-white">{item.title}</p>
                      <p className="mt-0.5 text-xs leading-5 text-[#CFE0D4]">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E8C57B]/30 bg-white/8 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <TrendingUp className="text-[#E8C57B]" size={18} />
              <div>
                <p className="band-num text-base font-semibold text-white">
                  5.5 → 7.0
                </p>
                <p className="text-[11px] text-[#CFE0D4]">典型 6 周复训轨迹示意</p>
              </div>
            </div>
            <span className="band-num rounded-full bg-[#FBF4E4] px-3 py-1 text-xs font-semibold text-[#8A5B0E]">
              +1.5 Band
            </span>
          </div>
        </section>

        <Card className="flex flex-col justify-center rounded-[28px] border-[#E2E4DC] bg-white p-2 sm:p-4">
          <CardHeader className="pb-4">
            <CardTitle className="font-serif text-2xl text-[#123D24]">
              创建你的写作训练档案
            </CardTitle>
            <p className="mt-1 text-sm text-[#5A665E]">
              注册后即可设定目标分数，开始结构化提分闭环。
            </p>
          </CardHeader>
          <CardContent>
            <form action={signup} className="space-y-4">
              <StatusMessage message={params?.message} type={params?.type} />
              <input name="next" type="hidden" value={next} />
              <label
                className="block space-y-1.5 text-sm font-medium text-[#132018]"
                htmlFor="signup-email"
              >
                <span>邮箱地址</span>
                <Input
                  autoComplete="email"
                  className="border-[#E2E4DC]"
                  id="signup-email"
                  name="email"
                  placeholder="name@example.com"
                  required
                  type="email"
                />
              </label>
              <label
                className="block space-y-1.5 text-sm font-medium text-[#132018]"
                htmlFor="signup-password"
              >
                <span>设置密码</span>
                <PasswordInput
                  autoComplete="new-password"
                  id="signup-password"
                  minLength={8}
                  name="password"
                  placeholder="至少 8 位字符"
                  required
                />
              </label>
              <label
                className="block space-y-1.5 text-sm font-medium text-[#132018]"
                htmlFor="signup-confirm-password"
              >
                <span>确认密码</span>
                <PasswordInput
                  autoComplete="new-password"
                  id="signup-confirm-password"
                  minLength={8}
                  name="confirmPassword"
                  placeholder="再次输入密码"
                  required
                />
              </label>
              <Button className="mt-2 w-full" size="lg" type="submit">
                {next === "/trial/claim"
                  ? "注册并保存体验报告"
                  : "注册并设置目标"}
              </Button>
            </form>
            <p className="mt-5 text-center text-sm text-[#5A665E]">
              已有账号？{" "}
              <Link
                className="font-semibold text-[#123D24] hover:underline"
                href={loginHref}
              >
                返回登录
              </Link>
            </p>
            <p className="mt-3 text-center text-xs text-[#7E8881]">
              还没体验？{" "}
              <Link
                className="font-medium text-[#245B3A] hover:underline"
                href="/trial"
              >
                免注册免费诊断 1 篇作文
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
