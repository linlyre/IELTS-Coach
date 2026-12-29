import type { ReactNode } from "react";

import { SiteHeader } from "@/components/site-header";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

async function loadHeaderContext(): Promise<{
  initialIsAuthed: boolean;
  latestReportHref: string;
}> {
  if (!hasSupabaseEnv()) {
    return {
      initialIsAuthed: false,
      latestReportHref: "/report/demo",
    };
  }

  try {
    const supabase = await createClient();
    const { data: claimsData, error } = await supabase.auth.getClaims();
    const userId = claimsData?.claims?.sub;

    if (error || !userId) {
      return {
        initialIsAuthed: false,
        latestReportHref: "/report/demo",
      };
    }

    const { data: latestReport } = await supabase
      .from("writing_reports")
      .select("id")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    return {
      initialIsAuthed: true,
      latestReportHref: latestReport?.id ? `/report/${latestReport.id}` : "/report/demo",
    };
  } catch {
    return {
      initialIsAuthed: false,
      latestReportHref: "/report/demo",
    };
  }
}

export async function AppShell({ children }: { children: ReactNode }) {
  const { initialIsAuthed, latestReportHref } = await loadHeaderContext();

  return (
    <div className="min-h-screen px-4 py-6 sm:px-6 lg:px-10">
      <div className="mx-auto max-w-[1440px] overflow-hidden rounded-[32px] border border-white/70 bg-[#FAFBF7]/95 shadow-[0_24px_70px_rgba(18,61,36,0.12)] backdrop-blur">
        <SiteHeader
          initialIsAuthed={initialIsAuthed}
          latestReportHref={latestReportHref}
        />
        <main className="px-6 py-8 sm:px-10 lg:px-14 lg:py-12">{children}</main>
      </div>
    </div>
  );
}
