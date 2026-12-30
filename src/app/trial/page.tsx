import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { AppShell } from "@/components/app-shell";
import { TrialWriteForm } from "@/components/trial-write-form";
import { getCurrentUserId } from "@/lib/auth";
import { TRIAL_COOKIE_NAME, verifyTrialCookieValue } from "@/lib/trial-cookie";

export const dynamic = "force-dynamic";

export default async function TrialPage() {
  const userId = await getCurrentUserId();
  if (userId) {
    redirect("/write");
  }

  const cookieStore = await cookies();
  const hasUsedTrial = verifyTrialCookieValue(
    cookieStore.get(TRIAL_COOKIE_NAME)?.value,
  );

  return (
    <AppShell initialIsAuthed={false} latestReportHref="/report/demo">
      <TrialWriteForm hasUsedTrial={hasUsedTrial} />
    </AppShell>
  );
}
