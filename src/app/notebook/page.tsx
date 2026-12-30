import { AppShell } from "@/components/app-shell";
import { NotebookClient } from "@/components/notebook-client";
import { PageHeading } from "@/components/page-heading";
import { requireOnboardedUser } from "@/lib/auth";
import { getNotebookData } from "@/lib/notebook-data";

export const dynamic = "force-dynamic";

export default async function NotebookPage() {
  const { userId } = await requireOnboardedUser("/notebook");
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
      <NotebookClient data={data} />
    </AppShell>
  );
}
