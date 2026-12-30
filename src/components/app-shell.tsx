import type { ReactNode } from "react";

import { SiteHeader } from "@/components/site-header";
import { getCurrentUserId, getLatestReportHref } from "@/lib/auth";
import { hasSupabaseEnv } from "@/lib/supabase/env";

async function loadHeaderContext({
  initialIsAuthed,
  latestReportHref,
}: {
  initialIsAuthed?: boolean;
  latestReportHref?: string;
}): Promise<{
  initialIsAuthed: boolean;
  latestReportHref: string;
}> {
  if (initialIsAuthed === false) {
    return {
      initialIsAuthed: false,
      latestReportHref: latestReportHref ?? "/report/demo",
    };
  }

  if (initialIsAuthed === true && latestReportHref) {
    return {
      initialIsAuthed: true,
      latestReportHref,
    };
  }

  if (!hasSupabaseEnv()) {
    return {
      initialIsAuthed: false,
      latestReportHref: "/report/demo",
    };
  }

  try {
    const userId = await getCurrentUserId();

    if (!userId) {
      return {
        initialIsAuthed: false,
        latestReportHref: latestReportHref ?? "/report/demo",
      };
    }

    const resolvedLatestHref =
      latestReportHref ?? (await getLatestReportHref(userId));

    return {
      initialIsAuthed: true,
      latestReportHref: resolvedLatestHref,
    };
  } catch {
    return {
      initialIsAuthed: false,
      latestReportHref: "/report/demo",
    };
  }
}

export async function AppShell({
  children,
  initialIsAuthed,
  latestReportHref,
}: {
  children: ReactNode;
  initialIsAuthed?: boolean;
  latestReportHref?: string;
}) {
  const headerContext = await loadHeaderContext({
    initialIsAuthed,
    latestReportHref,
  });

  return (
    <div className="min-h-screen px-4 py-6 sm:px-6 lg:px-10">
      <div className="mx-auto max-w-[1440px] overflow-x-clip rounded-[32px] border border-[#E2E4DC]/80 bg-[#FAF9F5]/95 shadow-[0_24px_70px_rgba(18,61,36,0.09)] backdrop-blur">
        <SiteHeader
          initialIsAuthed={headerContext.initialIsAuthed}
          latestReportHref={headerContext.latestReportHref}
        />
        <main className="px-6 py-8 sm:px-10 lg:px-14 lg:py-12">{children}</main>
      </div>
    </div>
  );
}
