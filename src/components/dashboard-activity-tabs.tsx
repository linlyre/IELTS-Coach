"use client";

import Link from "next/link";
import { useState } from "react";
import { TrendingUp } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type RevisionEntry = {
  reportId: string;
  title: string;
  createdAt: string;
  parentBand: number;
  currentBand: number;
  delta: number;
};

type RecentEssayEntry = {
  id: string;
  title: string;
  taskType: string;
  createdAt: string;
  diagnosticBand: number | string;
  reportId: string | null;
};

export function DashboardActivityTabs({
  bestDelta,
  recentEssays,
  revisionCount,
  revisions,
}: {
  bestDelta: number;
  recentEssays: RecentEssayEntry[];
  revisionCount: number;
  revisions: RevisionEntry[];
}) {
  const [activeTab, setActiveTab] = useState<"revisions" | "recent">(
    revisions.length > 0 ? "revisions" : "recent",
  );

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              className={cn(
                "rounded-full px-3.5 py-1.5 text-sm font-medium transition",
                activeTab === "revisions"
                  ? "bg-[#123D24] text-white"
                  : "text-[#5F6B61] hover:bg-[#E8F1E7] hover:text-[#123D24]",
              )}
              onClick={() => setActiveTab("revisions")}
              type="button"
            >
              复写提分实证
            </button>
            <button
              className={cn(
                "rounded-full px-3.5 py-1.5 text-sm font-medium transition",
                activeTab === "recent"
                  ? "bg-[#123D24] text-white"
                  : "text-[#5F6B61] hover:bg-[#E8F1E7] hover:text-[#123D24]",
              )}
              onClick={() => setActiveTab("recent")}
              type="button"
            >
              最近作文
            </button>
          </div>
          {activeTab === "revisions" && revisionCount > 0 ? (
            <Badge variant="soft">
              <TrendingUp className="mr-1 inline" size={12} />
              最高 {bestDelta >= 0 ? "+" : ""}
              {bestDelta.toFixed(1)}
            </Badge>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {activeTab === "revisions" ? (
          revisions.length > 0 ? (
            revisions.map((item) => (
              <Link
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#E9EEE8] p-3.5 transition hover:border-[#2F6B45]"
                href={`/report/${item.reportId}`}
                key={item.reportId}
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[#102014]">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-xs text-[#8A938B]">{item.createdAt}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-xs font-medium text-[#5F6B61]">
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
            <p className="rounded-2xl bg-[#FAFBF7] p-4 text-sm leading-6 text-[#5F6B61]">
              还没有 v2 复写记录。打开任意已完成报告点击「修改重写（v2）」，即可在此累计提分实证。
            </p>
          )
        ) : recentEssays.length > 0 ? (
          recentEssays.slice(0, 5).map((essay) => (
            <div
              className="flex items-center justify-between gap-3 rounded-2xl border border-[#E9EEE8] p-3.5"
              key={essay.id}
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-[#102014]">
                  {essay.title}
                </p>
                <p className="mt-0.5 text-xs text-[#8A938B]">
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
          ))
        ) : (
          <p className="rounded-2xl bg-[#FAFBF7] p-4 text-sm leading-6 text-[#5F6B61]">
            暂无作文记录。提交第一篇 Task 2 后，这里会显示最近练习。
          </p>
        )}
      </CardContent>
    </Card>
  );
}
