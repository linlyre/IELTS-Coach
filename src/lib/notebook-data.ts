import "server-only";

import { createClient } from "@/lib/supabase/server";
import { normalizeCriterionName, type CanonicalCriterion } from "@/lib/weakness-taxonomy";

export type NotebookEntryType = "red" | "yellow" | "drill_passed";

export type NotebookEntry = {
  id: string;
  type: NotebookEntryType;
  category: CanonicalCriterion;
  original: string;
  improved: string;
  issue: string;
  explanation: string;
  practiceTip: string | null;
  essayTitle: string;
  reportId: string;
  createdAt: string;
};

export type NotebookData = {
  entries: NotebookEntry[];
  latestReportId: string | null;
  summary: {
    total: number;
    redCount: number;
    yellowCount: number;
    drillPassedCount: number;
  };
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("zh-CN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(value));
}

export async function getNotebookData(userId: string): Promise<NotebookData> {
  const supabase = await createClient();

  const [{ data: reports }, { data: previewItems }, { data: drillRows }] =
    await Promise.all([
      supabase
        .from("writing_reports")
        .select("id,created_at,essays(id,topic_type,prompt)")
        .eq("user_id", userId)
        .eq("status", "completed")
        .order("created_at", { ascending: false }),
      supabase
        .from("improvement_preview_items")
        .select(
          "id,report_id,item_type,original_text,ai_response,issue,category,explanation,why_it_works,practice_tip,created_at",
        )
        .eq("user_id", userId)
        .in("item_type", ["red_sentence", "yellow_sentence"])
        .order("created_at", { ascending: false }),
      supabase
        .from("drill_tasks")
        .select(
          "id,report_id,title,focus_area,user_submission,ai_feedback,completed_at,created_at",
        )
        .eq("user_id", userId)
        .not("user_submission", "is", null)
        .order("created_at", { ascending: false }),
    ]);

  const reportList = (reports ?? []) as Array<{
    id: string;
    created_at: string;
    essays:
      | { id: string; topic_type: string | null; prompt: string }
      | Array<{ id: string; topic_type: string | null; prompt: string }>
      | null;
  }>;

  if (reportList.length === 0) {
    return {
      entries: [],
      latestReportId: null,
      summary: {
        drillPassedCount: 0,
        redCount: 0,
        total: 0,
        yellowCount: 0,
      },
    };
  }

  const reportMetaMap = new Map<string, { essayTitle: string; createdAt: string }>();

  for (const report of reportList) {
    const essay = Array.isArray(report.essays) ? report.essays[0] : report.essays;
    const title =
      essay?.topic_type?.trim() ||
      essay?.prompt?.slice(0, 28) ||
      "Task 2 写作练习";
    reportMetaMap.set(report.id, {
      createdAt: formatDate(report.created_at),
      essayTitle: title,
    });
  }

  const entries: NotebookEntry[] = [];

  for (const item of previewItems ?? []) {
    const reportId = item.report_id as string;
    if (!reportMetaMap.has(reportId)) {
      continue;
    }

    const original = (item.original_text as string | null)?.trim();
    const improved = (item.ai_response as string | null)?.trim();
    if (!original || !improved) {
      continue;
    }

    const meta = reportMetaMap.get(reportId);
    const isRed = item.item_type === "red_sentence";

    entries.push({
      category: normalizeCriterionName((item.category as string | null) ?? ""),
      createdAt: meta?.createdAt ?? formatDate(item.created_at as string),
      essayTitle: meta?.essayTitle ?? "Task 2 写作练习",
      explanation:
        (isRed
          ? (item.explanation as string | null)
          : (item.why_it_works as string | null))?.trim() ?? "",
      id: `preview-${item.id as string}`,
      improved,
      issue: (item.issue as string | null)?.trim() || (isRed ? "准确性修正" : "表达升级"),
      original,
      practiceTip: (item.practice_tip as string | null)?.trim() ?? null,
      reportId,
      type: isRed ? "red" : "yellow",
    });
  }

  for (const drill of drillRows ?? []) {
    const reportId = drill.report_id as string;
    if (!reportMetaMap.has(reportId)) {
      continue;
    }

    const feedback = drill.ai_feedback as {
      passed?: boolean;
      score?: number;
      feedback?: string;
      original_sentence?: string;
    } | null;
    const submission = (drill.user_submission as string | null)?.trim();
    if (!feedback?.passed || !submission) {
      continue;
    }

    const meta = reportMetaMap.get(reportId);
    entries.push({
      category: normalizeCriterionName((drill.focus_area as string | null) ?? ""),
      createdAt: meta?.createdAt ?? formatDate(drill.created_at as string),
      essayTitle: meta?.essayTitle ?? "Task 2 写作练习",
      explanation: `AI 判分 ${feedback.score ?? 4}/5 · ${feedback.feedback ?? "改写已通过。"}`,
      id: `drill-${drill.id as string}`,
      improved: submission,
      issue: (drill.title as string | null)?.trim() || "互动改写通过",
      original: feedback.original_sentence?.trim() || "（来自互动改句练习）",
      practiceTip: null,
      reportId,
      type: "drill_passed",
    });
  }

  const redCount = entries.filter((item) => item.type === "red").length;
  const yellowCount = entries.filter((item) => item.type === "yellow").length;
  const drillPassedCount = entries.filter((item) => item.type === "drill_passed").length;

  return {
    entries,
    latestReportId: reportList[0]?.id ?? null,
    summary: {
      drillPassedCount,
      redCount,
      total: entries.length,
      yellowCount,
    },
  };
}
