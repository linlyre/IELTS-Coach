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
import { IconPill } from "@/components/icon-pill";
import { PageHeading } from "@/components/page-heading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
    <AppShell>
      <PageHeading
        description="追踪你的提分趋势、复写实证与弱项演进，聚焦最有效的下一步。"
        title="成长看板"
      />

      <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        {dashboardData.metricCards.map((metric) => {
          const Icon = metricIcons[metric.key as keyof typeof metricIcons];
          const cardContent = (
            <Card className="h-full transition hover:border-[#2F6B45]/50">
              <CardContent className="p-6">
                <IconPill>
                  <Icon size={20} />
                </IconPill>
                <p className="mt-4 text-sm font-medium text-[#5F6B61]">
                  {metric.title}
                </p>
                <p className="mt-2 text-4xl font-semibold text-[#102014]">
                  {metric.value}
                </p>
                <p className="mt-2 text-sm leading-6 text-[#5F6B61]">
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

      <section className="mt-5 grid gap-5 xl:grid-cols-[1.2fr_0.8fr_0.9fr]">
        <Card>
          <CardHeader>
            <CardTitle>分数趋势</CardTitle>
          </CardHeader>
          <CardContent>
            <BandTrendChart data={dashboardData.bandTrend} />
            <p className="rounded-2xl bg-[#E8F1E7] px-4 py-3 text-sm text-[#5F6B61]">
              {dashboardData.trendInsight}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>四维均值</CardTitle>
          </CardHeader>
          <CardContent>
            <CriteriaRadarChart data={dashboardData.criteriaAverage} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>短板聚焦</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {dashboardData.criteriaAverage.map((item) => (
              <div key={item.name}>
                <div className="flex justify-between text-sm">
                  <span>{item.name}</span>
                  <span>{item.score}/9</span>
                </div>
                <div className="mt-2 h-2 rounded-full bg-[#E9EEE8]">
                  <div
                    className="h-2 rounded-full bg-[#2F6B45]"
                    style={{ width: `${(item.score / 9) * 100}%` }}
                  />
                </div>
              </div>
            ))}
            <div className="rounded-2xl bg-[#E8F1E7] p-4 text-sm leading-6 text-[#5F6B61]">
              {dashboardData.weaknessInsight}
            </div>
          </CardContent>
        </Card>
      </section>

      <section className="mt-5 grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="text-[#2F6B45]" size={18} />
                复写提分实证（v1 → v2）
              </CardTitle>
              {dashboardData.revisionSummary.revisionCount > 0 ? (
                <Badge variant="soft">
                  最高 {dashboardData.revisionSummary.bestDelta >= 0 ? "+" : ""}
                  {dashboardData.revisionSummary.bestDelta.toFixed(1)}
                </Badge>
              ) : null}
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {dashboardData.revisionSummary.recent.length > 0 ? (
              dashboardData.revisionSummary.recent.map((item) => (
                <Link
                  className="flex items-center justify-between gap-3 rounded-2xl border border-[#E9EEE8] p-4 transition hover:border-[#2F6B45]"
                  href={`/report/${item.reportId}`}
                  key={item.reportId}
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[#102014]">{item.title}</p>
                    <p className="mt-1 text-xs text-[#8A938B]">{item.createdAt}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="text-sm font-medium text-[#5F6B61]">
                      {item.parentBand.toFixed(1)} → {item.currentBand.toFixed(1)}
                    </span>
                    <Badge variant={item.delta > 0 ? "soft" : "outline"}>
                      {item.delta > 0 ? "+" : ""}
                      {item.delta.toFixed(1)}
                    </Badge>
                  </div>
                </Link>
              ))
            ) : (
              <div className="rounded-2xl bg-[#FAFBF7] p-5 text-sm leading-6 text-[#5F6B61]">
                还没有 v2 复写记录。打开任意已完成的教练报告，点击「基于建议修改重写（v2）」，即可在此累计你的真实提分实证。
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Brain className="text-[#2F6B45]" size={18} />
              弱项演进与私人教练记忆
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-[#E9EEE8] bg-[#FAFBF7] p-4">
                <p className="text-xs font-semibold text-[#A33F31]">
                  近期高频弱项
                </p>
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
              <div className="rounded-2xl border border-[#CFE0CC] bg-[#F3F8F2] p-4">
                <p className="text-xs font-semibold text-[#2F6B45]">
                  较早期已减少
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {dashboardData.weaknessEvolution.improved.length > 0 ? (
                    dashboardData.weaknessEvolution.improved.map((item) => (
                      <Badge key={item.tag} variant="soft">
                        {item.tag} ({item.earlierCount}→{item.recentCount})
                      </Badge>
                    ))
                  ) : (
                    <span className="text-xs text-[#5F6B61]">
                      完成 2 篇以上报告后显示改善追踪
                    </span>
                  )}
                </div>
              </div>
            </div>

            {dashboardData.coachMemoryTimeline.length > 0 ? (
              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-[#123D24]">
                  最近教练记忆轨迹（自动注入下一篇批改）
                </p>
                {dashboardData.coachMemoryTimeline.map((item) => (
                  <Link
                    className="block rounded-xl border border-[#E9EEE8] bg-white p-3 text-xs leading-5 transition hover:border-[#2F6B45]"
                    href={`/report/${item.reportId}`}
                    key={item.reportId}
                  >
                    <div className="flex items-center justify-between font-medium text-[#123D24]">
                      <span>
                        {item.date} · Band {item.band.toFixed(1)}
                      </span>
                      <span className="text-[#2F6B45]">查看 →</span>
                    </div>
                    {item.weaknessPattern ? (
                      <p className="mt-1 text-[#5F6B61]">
                        模式：{item.weaknessPattern}
                      </p>
                    ) : null}
                    {item.suggestedStrategy ? (
                      <p className="text-[#5F6B61]">
                        策略：{item.suggestedStrategy}
                      </p>
                    ) : null}
                  </Link>
                ))}
              </div>
            ) : null}
          </CardContent>
        </Card>
      </section>

      <section className="mt-5 grid gap-5 xl:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>最近作文</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {dashboardData.recentEssays.slice(0, 5).map((essay) => (
              <div
                className="flex items-center justify-between gap-4"
                key={essay.id}
              >
                <div className="min-w-0">
                  <p className="font-medium">{essay.title}</p>
                  <p className="text-sm text-[#5F6B61]">
                    {essay.taskType} · {essay.createdAt}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Badge>{essay.diagnosticBand}</Badge>
                  {essay.reportId ? (
                    <Link href={`/report/${essay.reportId}`}>
                      <Button size="sm" variant="outline">
                        查看
                      </Button>
                    </Link>
                  ) : null}
                </div>
              </div>
            ))}
            {dashboardData.recentEssays.length === 0 ? (
              <p className="text-sm leading-6 text-[#5F6B61]">
                暂无作文记录。提交第一篇 Task 2 后，这里会显示最近练习。
              </p>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>考试倒计时</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-start gap-4">
              <IconPill>
                <CalendarDays size={20} />
              </IconPill>
              <div>
                <p className="text-sm text-[#5F6B61]">目标考试日期</p>
                <p className="mt-1 text-xl font-semibold">
                  {dashboardData.examCountdown.targetDate}
                </p>
              </div>
            </div>
            <div className="mt-6 rounded-2xl bg-[#FAFBF7] p-5 text-center">
              <p className="text-5xl font-semibold text-[#123D24]">
                {dashboardData.examCountdown.days ?? "-"}
              </p>
              <p className="mt-1 text-sm text-[#5F6B61]">天</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>本周建议</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {dashboardData.weeklySuggestions.map((suggestion) => (
              <div
                className="rounded-2xl border border-[#E9EEE8] p-4"
                key={suggestion.title}
              >
                <p className="font-medium">{suggestion.title}</p>
                <p className="mt-1 text-sm text-[#5F6B61]">
                  {suggestion.description}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      </section>
    </AppShell>
  );
}
