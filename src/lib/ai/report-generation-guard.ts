import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

export class ReportRateLimitError extends Error {
  constructor(message = "Report generation rate limit exceeded") {
    super(message);
    this.name = "ReportRateLimitError";
  }
}

export class ReportQueueError extends Error {
  constructor(message = "Too many concurrent report generations") {
    super(message);
    this.name = "ReportQueueError";
  }
}

const DEFAULT_MAX_CONCURRENCY = 2;
const DEFAULT_USER_WINDOW_MS = 10 * 60_000;
const DEFAULT_USER_MAX_REQUESTS = 5;
const IN_FLIGHT_STALE_MS = 3 * 60_000;

const DEFAULT_DRILL_WINDOW_MS = 10 * 60_000;
const DEFAULT_DRILL_MAX_REQUESTS = 20;
const REPORT_ROUTES = ["api", "regenerate", "server_action"] as const;

function getPositiveInteger(name: string, fallback: number) {
  const value = Number(process.env[name]);
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

function maxConcurrency() {
  return getPositiveInteger("REPORT_GENERATION_MAX_CONCURRENCY", DEFAULT_MAX_CONCURRENCY);
}

function userWindowMs() {
  return getPositiveInteger("REPORT_GENERATION_USER_WINDOW_MS", DEFAULT_USER_WINDOW_MS);
}

function userMaxRequests() {
  return getPositiveInteger(
    "REPORT_GENERATION_USER_MAX_REQUESTS",
    DEFAULT_USER_MAX_REQUESTS,
  );
}

function drillWindowMs() {
  return getPositiveInteger("DRILL_EVAL_USER_WINDOW_MS", DEFAULT_DRILL_WINDOW_MS);
}

function drillMaxRequests() {
  return getPositiveInteger(
    "DRILL_EVAL_USER_MAX_REQUESTS",
    DEFAULT_DRILL_MAX_REQUESTS,
  );
}

/**
 * 基于 Supabase Postgres ai_usage_logs 的跨实例分布式限流（仅统计完整报告路由）。
 * - 绝不被 drill_eval 互动判分记录误伤。
 * - 仅计入 completed 和未过期的 started 任务，模型异常失败不扣用户配额。
 */
export async function assertUserCanGenerateReport({
  supabase,
  userId,
}: {
  supabase: SupabaseClient;
  userId: string;
}) {
  const now = Date.now();
  const windowStartIso = new Date(now - userWindowMs()).toISOString();
  const inFlightCutoffMs = now - IN_FLIGHT_STALE_MS;

  const { data, error } = await supabase
    .from("ai_usage_logs")
    .select("status,created_at")
    .eq("user_id", userId)
    .in("route", [...REPORT_ROUTES])
    .in("status", ["started", "completed"])
    .gte("created_at", windowStartIso)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    throw error;
  }

  const rows = (data ?? []) as Array<{ status: string; created_at: string }>;
  let completedCount = 0;
  let activeCount = 0;

  for (const row of rows) {
    if (row.status === "completed") {
      completedCount += 1;
      continue;
    }

    if (row.status === "started") {
      const createdAtMs = new Date(row.created_at).getTime();
      if (Number.isFinite(createdAtMs) && createdAtMs >= inFlightCutoffMs) {
        activeCount += 1;
      }
    }
  }

  if (activeCount >= maxConcurrency()) {
    throw new ReportQueueError("你已有报告正在分析中，请稍候完成后再提交。");
  }

  if (completedCount + activeCount >= userMaxRequests()) {
    throw new ReportRateLimitError("短时间内生成请求较多，请稍后再试。");
  }
}

/**
 * 互动微训练改句判分独立限流（与完整作文报告互不干扰）。
 */
export async function assertUserCanEvaluateDrill({
  supabase,
  userId,
}: {
  supabase: SupabaseClient;
  userId: string;
}) {
  const windowStartIso = new Date(Date.now() - drillWindowMs()).toISOString();

  const { count, error } = await supabase
    .from("ai_usage_logs")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("route", "drill_eval")
    .eq("status", "completed")
    .gte("created_at", windowStartIso);

  if (error) {
    throw error;
  }

  if ((count ?? 0) >= drillMaxRequests()) {
    throw new ReportRateLimitError("短时间内互动判分次数较多，请稍后再试。");
  }
}
