import { redirect } from "next/navigation";

import { AppShell } from "@/components/app-shell";
import { NotebookClient } from "@/components/notebook-client";
import { PageHeading } from "@/components/page-heading";
import { getCurrentUserId, getUserProfile } from "@/lib/auth";
import { demoNotebookData } from "@/lib/mock-data";
import { getNotebookData } from "@/lib/notebook-data";
import { hasSupabaseEnv } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

type NotebookPageProps = {
  searchParams?: Promise<{
    demo?: string;
  }>;
};

export default async function NotebookPage({ searchParams }: NotebookPageProps) {
  const params = await searchParams;
  const forceDemo = params?.demo === "1";

  let userId: string | null = null;
  if (!forceDemo && hasSupabaseEnv()) {
    try {
      userId = await getCurrentUserId();
    } catch {
      userId = null;
    }
  }

  if (userId) {
    const profile = await getUserProfile(userId);
    if (!profile?.onboarding_completed) {
      redirect("/onboarding?next=%2Fnotebook");
    }

    const data = await getNotebookData(userId);

    return (
      <AppShell
        initialIsAuthed={true}
        latestReportHref={
          data.latestReportId ? `/report/${data.latestReportId}` : "/report/demo"
        }
      >
        <PageHeading
          description="跨篇汇总所有标红错题、标黄升级句和互动通过佳句，支持考前碎片时间闪卡自测。"
          title="个人句型与错题本"
        />
        <NotebookClient data={data} isDemo={false} />
      </AppShell>
    );
  }

  return (
    <AppShell initialIsAuthed={false} latestReportHref="/report/demo">
      <PageHeading
        description="跨篇汇总所有标红错题、标黄升级句和互动通过佳句，支持考前碎片时间闪卡自测。"
        title="个人句型与错题本"
      />
      <NotebookClient data={demoNotebookData} isDemo={true} />
    </AppShell>
  );
}
