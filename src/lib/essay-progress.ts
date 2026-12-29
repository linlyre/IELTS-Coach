import type { SupabaseClient } from "@supabase/supabase-js";

export type EssayStatus = "pending_reflection" | "in_progress" | "completed";

type DrillStatusRow = {
  status: "pending" | "completed";
};

type ReflectionStatusRow = {
  completed: boolean;
};

/**
 * 唯一状态推导函数：保证数据库落库状态与档案页/筛选器展示 100% 一致。
 */
export function deriveEssayStatus({
  completedDrills,
  reflectionCompleted,
  totalDrills,
}: {
  completedDrills: number;
  reflectionCompleted: boolean;
  totalDrills: number;
}): EssayStatus {
  const allDrillsCompleted = totalDrills > 0 && completedDrills >= totalDrills;

  if (reflectionCompleted && allDrillsCompleted) {
    return "completed";
  }

  if (reflectionCompleted || completedDrills > 0) {
    return "in_progress";
  }

  return "pending_reflection";
}

export function getEssayStatusLabel(status: EssayStatus): string {
  if (status === "completed") {
    return "已完成";
  }

  if (status === "in_progress") {
    return "进行中";
  }

  return "待反思";
}

export async function syncEssayStatusForReport({
  reportId,
  supabase,
  userId,
}: {
  reportId: string;
  supabase: SupabaseClient;
  userId: string;
}) {
  const [{ data: report }, { data: reflection }, { data: drills }] =
    await Promise.all([
      supabase
        .from("writing_reports")
        .select("essay_id")
        .eq("id", reportId)
        .eq("user_id", userId)
        .maybeSingle(),
      supabase
        .from("reflection_notes")
        .select("completed")
        .eq("report_id", reportId)
        .eq("user_id", userId)
        .maybeSingle(),
      supabase
        .from("drill_tasks")
        .select("status")
        .eq("report_id", reportId)
        .eq("user_id", userId),
    ]);

  const essayId = (report as { essay_id?: string } | null)?.essay_id;

  if (!essayId) {
    return;
  }

  const reflectionCompleted = Boolean(
    (reflection as ReflectionStatusRow | null)?.completed,
  );
  const drillRows = (drills ?? []) as DrillStatusRow[];
  const completedDrills = drillRows.filter((drill) => drill.status === "completed").length;
  const status = deriveEssayStatus({
    completedDrills,
    reflectionCompleted,
    totalDrills: drillRows.length,
  });

  await supabase
    .from("essays")
    .update({ status })
    .eq("id", essayId)
    .eq("user_id", userId);
}
