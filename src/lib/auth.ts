import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

export type UserProfile = {
  id: string;
  user_id: string;
  target_band: number;
  current_level: string;
  exam_date: string | null;
  main_goal: string;
  onboarding_completed: boolean;
};

export const getCurrentUserId = cache(async () => {
  const cookieStore = await cookies();
  const hasAuthCookie = cookieStore
    .getAll()
    .some((cookie) => cookie.name.startsWith("sb-"));

  if (!hasAuthCookie) {
    return null;
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();

  if (error || !data?.claims?.sub) {
    return null;
  }

  return data.claims.sub;
});

export async function requireUserId(next = "/write") {
  const userId = await getCurrentUserId();

  if (!userId) {
    redirect(`/auth/login?next=${encodeURIComponent(next)}`);
  }

  return userId;
}

export const getUserProfile = cache(async (userId: string) => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("user_profiles")
    .select(
      "id,user_id,target_band,current_level,exam_date,main_goal,onboarding_completed",
    )
    .eq("user_id", userId)
    .maybeSingle();

  return (data as UserProfile | null) ?? null;
});

export const getLatestReportHref = cache(
  async (userId: string): Promise<string> => {
    const supabase = await createClient();
    const { data: latestReport } = await supabase
      .from("writing_reports")
      .select("id")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    return latestReport?.id ? `/report/${latestReport.id}` : "/report/demo";
  },
);

export async function requireOnboardedUser(next = "/write") {
  const userId = await requireUserId(next);
  const profile = await getUserProfile(userId);

  if (!profile?.onboarding_completed) {
    redirect(`/onboarding?next=${encodeURIComponent(next)}`);
  }

  return { userId, profile };
}
