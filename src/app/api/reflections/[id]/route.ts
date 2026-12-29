import { NextResponse } from "next/server";

import { syncEssayStatusForReport } from "@/lib/essay-progress";
import { createClient } from "@/lib/supabase/server";
import { isValidUuid } from "@/lib/writing-coach-service";

type ReflectionRouteProps = {
  params: Promise<{ id: string }>;
};

const MAX_REFLECTION_LENGTH = 5000;

function errorResponse(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function PATCH(request: Request, { params }: ReflectionRouteProps) {
  const { id } = await params;

  if (!isValidUuid(id)) {
    return errorResponse("反思记录 ID 格式不正确。", 400);
  }

  const supabase = await createClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;

  if (claimsError || !userId) {
    return errorResponse("请先登录后再保存反思。", 401);
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return errorResponse("请求格式不正确。", 400);
  }

  const note =
    typeof (body as { note?: unknown }).note === "string"
      ? (body as { note: string }).note.trim()
      : "";

  if (note.length > MAX_REFLECTION_LENGTH) {
    return errorResponse(
      `反思笔记过长，请控制在 ${MAX_REFLECTION_LENGTH} 字符以内。`,
      400,
    );
  }

  const { data: reflection, error } = await supabase
    .from("reflection_notes")
    .update({
      completed: note.length > 0,
      note: note || null,
    })
    .eq("id", id)
    .eq("user_id", userId)
    .select("id,report_id,note,completed")
    .maybeSingle();

  if (error) {
    return errorResponse("反思保存失败，请稍后重试。", 500);
  }

  if (!reflection) {
    return errorResponse("未找到对应的反思记录。", 404);
  }

  await syncEssayStatusForReport({
    reportId: (reflection as { report_id: string }).report_id,
    supabase,
    userId,
  });

  return NextResponse.json({
    completed: (reflection as { completed: boolean }).completed,
    note: (reflection as { note: string | null }).note,
    reflectionId: (reflection as { id: string }).id,
  });
}
