import "server-only";

import { writingReport as demoWritingReport } from "@/lib/mock-data";
import { createClient } from "@/lib/supabase/server";
import { normalizeCriterionName, normalizeWeaknessTag } from "@/lib/weakness-taxonomy";
import {
  isPendingReportTimedOut,
  PENDING_REPORT_TIMEOUT_MESSAGE,
} from "@/lib/writing-coach-service";

type CriterionJson = {
  score: number;
  comment: string;
};

type CriteriaJson = {
  task_response?: CriterionJson;
  coherence_cohesion?: CriterionJson;
  lexical_resource?: CriterionJson;
  grammar_range_accuracy?: CriterionJson;
};

type CoachMemoryJson = {
  coach_memory?: {
    weakness_pattern?: string;
    suggested_strategy?: string;
  };
} | null;

type EssayRow = {
  id: string;
  prompt: string;
  essay_text: string;
  task_type: string;
  word_count: number;
  parent_essay_id: string | null;
  created_at: string;
};

type ReportRow = {
  id: string;
  essay_id: string;
  status: "pending" | "completed" | "failed";
  coach_summary: string | null;
  diagnostic_band: number | null;
  target_band: number | null;
  word_count: number | null;
  biggest_gap: string | null;
  priority_fix: string | null;
  next_practice_suggestion: string | null;
  criteria: CriteriaJson | null;
  ai_json: CoachMemoryJson;
  error_message: string | null;
  created_at: string;
  updated_at: string | null;
  essays: EssayRow | EssayRow[] | null;
};

type WeaknessTagRow = {
  category: string;
  tag: string;
};

type PreviewItemRow = {
  id?: string;
  item_type: "red_sentence" | "yellow_sentence" | "criteria_advice";
  sort_order: number;
  original_text: string | null;
  ai_response: string | null;
  issue: string | null;
  category: string | null;
  explanation: string | null;
  why_it_works: string | null;
  practice_tip: string | null;
  evaluation: string | null;
  evidence: string | null;
  next_step: string | null;
};

type ReflectionRow = {
  id: string;
  completed: boolean;
  note: string | null;
  questions: string[] | null;
};

export type DrillAiFeedback = {
  passed: boolean;
  score: number;
  feedback: string;
  improved_example: string;
  original_sentence?: string;
  checked_at?: string;
};

type DrillRow = {
  id: string;
  title: string;
  description: string;
  estimated_minutes: number;
  focus_area: string;
  status: "pending" | "completed";
  user_submission: string | null;
  ai_feedback: DrillAiFeedback | null;
  completed_at: string | null;
};

export type RevisionComparison = {
  parentReportId: string;
  parentBand: number;
  bandDelta: number;
  parentRedCount: number;
  currentRedCount: number;
  criteriaDeltas: Array<{
    key: string;
    name: string;
    previous: number;
    current: number;
    delta: number;
  }>;
};

function formatCreatedAt(value: string) {
  return new Intl.DateTimeFormat("zh-CN", {
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(value));
}

function splitEssayIntoParagraphs(essayText: string) {
  return essayText
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}

function getEssay(row: ReportRow) {
  const essay = Array.isArray(row.essays) ? row.essays[0] : row.essays;

  if (!essay) {
    throw new Error("Report essay is missing");
  }

  return essay;
}

function mapCriteria(criteria: CriteriaJson | null) {
  return [
    {
      key: "TR",
      name: "任务回应",
      english: "Task Response",
      score: criteria?.task_response?.score ?? 0,
      comment: criteria?.task_response?.comment ?? "",
    },
    {
      key: "CC",
      name: "连贯与衔接",
      english: "Coherence & Cohesion",
      score: criteria?.coherence_cohesion?.score ?? 0,
      comment: criteria?.coherence_cohesion?.comment ?? "",
    },
    {
      key: "LR",
      name: "词汇资源",
      english: "Lexical Resource",
      score: criteria?.lexical_resource?.score ?? 0,
      comment: criteria?.lexical_resource?.comment ?? "",
    },
    {
      key: "GRA",
      name: "语法丰富度与准确性",
      english: "Grammar Range & Accuracy",
      score: criteria?.grammar_range_accuracy?.score ?? 0,
      comment: criteria?.grammar_range_accuracy?.comment ?? "",
    },
  ];
}

function mapDrillStatus(status: DrillRow["status"]) {
  return status === "completed" ? "已完成" : "未开始";
}

export async function getWritingReportView(reportId: string) {
  if (reportId === "demo") {
    return {
      ...demoWritingReport,
      coachMemory: {
        suggestedStrategy:
          "下一篇先完成主体段 reason + example 提纲，再预留 5 分钟专查主谓一致与单复数。",
        weaknessPattern: "主体段论证偏泛、第三人称单数及复数主语一致性波动",
      },
      errorMessage: null,
      improvementPreview: {
        ...demoWritingReport.improvementPreview,
        redSentences: demoWritingReport.improvementPreview.redSentences.map(
          (item, index) => ({
            ...item,
            id: `demo-red-${index}`,
          }),
        ),
        yellowSentences: demoWritingReport.improvementPreview.yellowSentences.map(
          (item, index) => ({
            ...item,
            id: `demo-yellow-${index}`,
          }),
        ),
      },
      isDemo: true,
      parentEssayId: null,
      reflectionCompleted: false,
      reflectionNote: "",
      reflectionNoteId: null,
      reportId: "demo",
      revisionComparison: {
        bandDelta: 1.0,
        criteriaDeltas: [
          { key: "TR", name: "任务回应", previous: 5.5, current: 6.5, delta: 1.0 },
          { key: "CC", name: "连贯与衔接", previous: 5.5, current: 6.0, delta: 0.5 },
          { key: "LR", name: "词汇资源", previous: 6.0, current: 6.5, delta: 0.5 },
          {
            key: "GRA",
            name: "语法丰富度与准确性",
            previous: 5.0,
            current: 6.0,
            delta: 1.0,
          },
        ],
        currentRedCount: 2,
        parentBand: 5.5,
        parentRedCount: 4,
        parentReportId: "demo",
      } as RevisionComparison | null,
      status: "completed" as const,
      trainingPlan: demoWritingReport.trainingPlan.map((task, index) => ({
        ...task,
        aiFeedback: null as DrillAiFeedback | null,
        id: `demo-drill-${index}`,
        rawStatus: (task.status === "已完成" ? "completed" : "pending") as
          | "completed"
          | "pending",
        userSubmission: null as string | null,
      })),
    };
  }

  const supabase = await createClient();
  const [
    { data: report },
    { data: weaknessTags },
    { data: previewItems },
    { data: reflection },
    { data: drillTasks },
  ] = await Promise.all([
    supabase
      .from("writing_reports")
      .select(
        [
          "id",
          "essay_id",
          "status",
          "coach_summary",
          "diagnostic_band",
          "target_band",
          "word_count",
          "biggest_gap",
          "priority_fix",
          "next_practice_suggestion",
          "criteria",
          "ai_json",
          "error_message",
          "created_at",
          "updated_at",
          "essays(id,prompt,essay_text,task_type,word_count,parent_essay_id,created_at)",
        ].join(","),
      )
      .eq("id", reportId)
      .maybeSingle(),
    supabase.from("weakness_tags").select("category,tag").eq("report_id", reportId),
    supabase
      .from("improvement_preview_items")
      .select(
        "id,item_type,sort_order,original_text,ai_response,issue,category,explanation,why_it_works,practice_tip,evaluation,evidence,next_step",
      )
      .eq("report_id", reportId)
      .order("sort_order", { ascending: true }),
    supabase
      .from("reflection_notes")
      .select("id,questions,note,completed")
      .eq("report_id", reportId)
      .maybeSingle(),
    supabase
      .from("drill_tasks")
      .select(
        "id,title,description,estimated_minutes,focus_area,status,user_submission,ai_feedback,completed_at",
      )
      .eq("report_id", reportId)
      .order("created_at", { ascending: true }),
  ]);

  if (!report) {
    return null;
  }

  const reportRow = report as unknown as ReportRow;
  if (
    reportRow.status === "pending" &&
    isPendingReportTimedOut(reportRow.updated_at)
  ) {
    await supabase
      .from("writing_reports")
      .update({
        error_message: PENDING_REPORT_TIMEOUT_MESSAGE,
        status: "failed",
      })
      .eq("id", reportId)
      .eq("status", "pending");

    reportRow.status = "failed";
    reportRow.error_message = PENDING_REPORT_TIMEOUT_MESSAGE;
  }

  const essay = getEssay(reportRow);

  const items = (previewItems ?? []) as PreviewItemRow[];
  const reflectionRow = reflection as ReflectionRow | null;
  const redSentences = items
    .filter((item) => item.item_type === "red_sentence")
    .map((item, index) => ({
      aiAnswer: item.ai_response ?? "",
      category: item.category ?? "",
      explanation: item.explanation ?? "",
      id: item.id ?? `red-${index}`,
      issue: item.issue ?? "",
      original: item.original_text ?? "",
    }));
  const yellowSentences = items
    .filter((item) => item.item_type === "yellow_sentence")
    .map((item, index) => ({
      aiImprovement: item.ai_response ?? "",
      category: item.category ?? "",
      id: item.id ?? `yellow-${index}`,
      issue: item.issue ?? "",
      original: item.original_text ?? "",
      practiceTip: item.practice_tip ?? "",
      whyItWorks: item.why_it_works ?? "",
    }));

  const mappedCriteria = mapCriteria(reportRow.criteria);

  let revisionComparison: RevisionComparison | null = null;
  if (essay.parent_essay_id && reportRow.status === "completed") {
    const { data: parentReport } = await supabase
      .from("writing_reports")
      .select("id,diagnostic_band,criteria")
      .eq("essay_id", essay.parent_essay_id)
      .eq("status", "completed")
      .maybeSingle();

    if (parentReport?.id && typeof parentReport.diagnostic_band === "number") {
      const { count: parentRedCount } = await supabase
        .from("improvement_preview_items")
        .select("id", { count: "exact", head: true })
        .eq("report_id", parentReport.id)
        .eq("item_type", "red_sentence");

      const previousCriteria = mapCriteria(
        (parentReport.criteria as CriteriaJson | null) ?? null,
      );
      const currentBand = reportRow.diagnostic_band ?? 0;

      revisionComparison = {
        bandDelta: Number((currentBand - parentReport.diagnostic_band).toFixed(1)),
        criteriaDeltas: mappedCriteria.map((item, index) => {
          const previous = previousCriteria[index]?.score ?? 0;
          return {
            current: item.score,
            delta: Number((item.score - previous).toFixed(1)),
            key: item.key,
            name: item.name,
            previous,
          };
        }),
        currentRedCount: redSentences.length,
        parentBand: parentReport.diagnostic_band,
        parentRedCount: parentRedCount ?? 0,
        parentReportId: parentReport.id as string,
      };
    }
  }

  const normalizedTags = Array.from(
    new Set(
      ((weaknessTags ?? []) as WeaknessTagRow[]).map((item) =>
        normalizeWeaknessTag(item.tag, item.category),
      ),
    ),
  );

  const weaknessPattern = reportRow.ai_json?.coach_memory?.weakness_pattern?.trim();
  const suggestedStrategy = reportRow.ai_json?.coach_memory?.suggested_strategy?.trim();

  return {
    biggestGap: reportRow.biggest_gap
      ? normalizeCriterionName(reportRow.biggest_gap)
      : reportRow.status === "pending"
        ? "诊断中"
        : "报告生成失败",
    coachMemory:
      weaknessPattern || suggestedStrategy
        ? {
            suggestedStrategy: suggestedStrategy || "",
            weaknessPattern: weaknessPattern || "",
          }
        : null,
    coachSummary: reportRow.coach_summary ?? "",
    createdAt: formatCreatedAt(reportRow.created_at),
    criteria: mappedCriteria,
    diagnosticBand: reportRow.diagnostic_band ?? "-",
    errorMessage: reportRow.error_message,
    essayId: essay.id,
    improvementPreview: {
      criteriaAdvice: items
        .filter((item) => item.item_type === "criteria_advice")
        .map((item) => ({
          category: item.category ?? "",
          english: item.category ?? "",
          evaluation: item.evaluation ?? "",
          evidence: item.evidence ?? "",
          nextStep: item.next_step ?? "",
        })),
      redSentences,
      yellowSentences,
    },
    isDemo: false,
    nextPracticeSuggestion: reportRow.next_practice_suggestion ?? "",
    originalEssay: splitEssayIntoParagraphs(essay.essay_text),
    parentEssayId: essay.parent_essay_id,
    priorityFix: reportRow.priority_fix ?? "",
    reflectionCompleted: reflectionRow?.completed ?? false,
    reflectionNote: reflectionRow?.note ?? "",
    reflectionNoteId: reflectionRow?.id ?? null,
    reflectionQuestions: (reflectionRow?.questions ?? []) as string[],
    reportId: reportRow.id,
    revisionComparison,
    sentenceCoachingLab: yellowSentences.map((item) => ({
      improved: item.aiImprovement,
      issue: item.issue,
      original: item.original,
    })),
    status: reportRow.status,
    targetBand: reportRow.target_band ?? "-",
    taskTitle: essay.prompt,
    taskType: "Task 2 学术类",
    trainingPlan: ((drillTasks ?? []) as DrillRow[]).map((task) => ({
      aiFeedback: task.ai_feedback ?? null,
      description: task.description,
      estimatedMinutes: task.estimated_minutes,
      focusArea: task.focus_area,
      id: task.id,
      rawStatus: task.status,
      status: mapDrillStatus(task.status),
      title: task.title,
      userSubmission: task.user_submission ?? null,
    })),
    weaknessTags: normalizedTags,
    wordCount: reportRow.word_count ?? essay.word_count,
  };
}
