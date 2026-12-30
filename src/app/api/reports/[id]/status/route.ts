import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";
import {
  isPendingReportTimedOut,
  isValidUuid,
  PENDING_REPORT_TIMEOUT_MESSAGE,
} from "@/lib/writing-coach-service";

type StatusRouteProps = {
  params: Promise<{ id: string }>;
};

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: StatusRouteProps) {
  const { id } = await params;

  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "报告 ID 格式不正确。" }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;

  if (claimsError || !userId) {
    return NextResponse.json({ error: "请先登录。" }, { status: 401 });
  }

  const { data: report, error } = await supabase
    .from("writing_reports")
    .select("id,status,error_message,updated_at")
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();

  if (error || !report) {
    return NextResponse.json({ error: "未找到该报告。" }, { status: 404 });
  }

  if (report.status === "pending" && isPendingReportTimedOut(report.updated_at)) {
    await supabase
      .from("writing_reports")
      .update({
        error_message: PENDING_REPORT_TIMEOUT_MESSAGE,
        status: "failed",
      })
      .eq("id", id)
      .eq("user_id", userId)
      .eq("status", "pending");

    return NextResponse.json({
      errorMessage: PENDING_REPORT_TIMEOUT_MESSAGE,
      reportId: report.id,
      status: "failed",
      updatedAt: new Date().toISOString(),
    });
  }

  return NextResponse.json({
    errorMessage: report.error_message ?? null,
    reportId: report.id,
    status: report.status,
    updatedAt: report.updated_at,
  });
}
