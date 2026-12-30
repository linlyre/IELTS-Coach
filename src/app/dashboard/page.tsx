import Link from "next/link";
import {
  ArrowUpRight,
  BookOpenCheck,
  Brain,
  CalendarDays,
  PieChart,
  TrendingUp,
} from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { BandTrendChart, CriteriaRadarChart } from "@/components/charts";
import { DashboardActivityTabs } from "@/components/dashboard-activity-tabs";
import { IconPill } from "@/components/icon-pill";
import { PageHeading } from "@/components/page-heading";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireOnboardedUser } from "@/lib/auth";
import { getDashboardData } from "@/lib/learning-data";

const metricIcons = {
  currentBand: ArrowUpRight,
  drillCompletion: PieChart,
  revisionDelta: TrendingUp,
  savedSentences: BookOpenCheck,
};

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const { profile, userId } = await requireOnboardedUser("/dashboard");
  const dashboardData = await getDashboardData({ profile, userId });

  return (
    <AppShell
      initialIsAuthed={true}
      latestReportHref={
        dashboardData.latestReportId
          ? `/report/${dashboardData.latestReportId}`
          : "/report/demo"
      }
    >
      <PageHeading
        action={
          dashboardData.examCountdown.days !== null ? (
            <Badge className="px-3.5 py-1.5 text-xs" variant="soft">
              <CalendarDays className="mr-1.5 inline" size={14} />
              距考试 {dashboardData.examCountdown.days} 天（
              {dashboardData.examCountdown.targetDate}）
            </Badge>
          ) : (
            <Link href="/settings">
              <Badge className="px-3.5 py-1.5 text-xs" variant="outline">
                <CalendarDays className="mr-1.5 inline" size={14} />
                设置考试日期 →
              </Badge>
            </Link>
          )
        }
        description="追踪提分趋势、复写实证与弱项演进。"
        title="成长看板"
      />

      {/* 第 1 层：4 张核心指标卡 */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {dashboardData.metricCards.map((metric) => {
          const Icon = metricIcons[metric.key as keyof typeof metricIcons];
          const cardContent = (
            <Card className="h-full transition hover:border-[#2F6B45]/50">
              <CardContent className="p-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-[#5F6B61]">
                    {metric.title}
                  </p>
                  <IconPill>
                    <Icon size={17} />
                  </IconPill>
                </div>
                <p className="band-num mt-3 text-4xl font-semibold text-[#132018]">
                  {metric.value}
                </p>
                <p className="mt-2 text-xs leading-5 text-[#7E8881]">
                  {metric.detail}
                </p>
              </CardContent>
            </Card>
          );

          return "href" in metric && metric.href ? (
            <Link href={metric.href} key={metric.title}>
              {cardContent}
            </Link>
          ) : (
            <div key={metric.title}>{cardContent}</div>
          );
        })}
      </section>

      {/* 第 2 层：双列主图（去掉重复的四维进度条卡） */}
      <section className="mt-5 grid gap-5 xl:grid-cols-[1.25fr_0.75fr]">
        <Card>
          <CardHeader>
            <CardTitle>分数趋势</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <BandTrendChart
              data={dashboardData.bandTrend}
              targetBand={profile.target_band}
            />
            <p className="rounded-xl bg-[#E9F2EC] px-4 py-2.5 text-sm text-[#5A665E]">
              {dashboardData.trendInsight}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>四维能力雷达</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <CriteriaRadarChart data={dashboardData.criteriaAverage} />
            <p className="rounded-xl bg-[#E9F2EC] px-4 py-2.5 text-sm text-[#5A665E]">
              {dashboardData.weaknessInsight}
            </p>
          </CardContent>
        </Card>
      </section>

      {/* 第 3 层：双列行动与记忆（合并复写/最近作文，移除写死本周建议模板卡） */}
      <section className="mt-5 grid gap-5 xl:grid-cols-2">
        <DashboardActivityTabs
          bestDelta={dashboardData.revisionSummary.bestDelta}
          recentEssays={dashboardData.recentEssays}
          revisionCount={dashboardData.revisionSummary.revisionCount}
          revisions={dashboardData.revisionSummary.recent}
        />

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Brain className="text-[#2F6B45]" size={18} />
              弱项演进与私人教练记忆
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[#E9EEE8] bg-[#FAFBF7] p-3.5">
                <p className="text-xs font-semibold text-[#A33F31]">近期高频弱项</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {dashboardData.weaknessEvolution.persistent.length > 0 ? (
                    dashboardData.weaknessEvolution.persistent.map((item) => (
                      <Badge key={item.tag} variant="outline">
                        {item.tag} ×{item.count}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-xs text-[#8A938B]">暂无数据</span>
                  )}
                </div>
              </div>
              <div className="rounded-xl border border-[#CFE0CC] bg-[#F3F8F2] p-3.5">
                <p className="text-xs font-semibold text-[#2F6B45]">较早期已减少</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {dashboardData.weaknessEvolution.improved.length > 0 ? (
                    dashboardData.weaknessEvolution.improved.map((item) => (
                      <Badge key={item.tag} variant="soft">
                        {item.tag} ({item.earlierCount}→{item.recentCount})
                      </Badge>
                    ))
                  ) : (
                    <span className="text-xs text-[#5F6B61]">
                      完成 2 篇以上后显示改善追踪
                    </span>
                  )}
                </div>
              </div>
            </div>

            {dashboardData.coachMemoryTimeline.length > 0 ? (
              <div className="space-y-2">
                {dashboardData.coachMemoryTimeline.slice(0, 2).map((item) => (
                  <Link
                    className="block rounded-xl border border-[#E2E4DC] bg-white px-3.5 py-2.5 text-xs leading-5 transition hover:border-[#245B3A]"
                    href={`/report/${item.reportId}`}
                    key={item.reportId}
                  >
                    <div className="flex items-center justify-between font-medium text-[#123D24]">
                      <span className="band-num">
                        {item.date} · Band {item.band.toFixed(1)}
                      </span>
                      <span className="text-[#245B3A]">查看 →</span>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[#5A665E]">
                      {item.weaknessPattern || item.suggestedStrategy}
                    </p>
                  </Link>
                ))}
              </div>
            ) : null}
          </CardContent>
        </Card>
      </section>
    </AppShell>
  );
}
