import { AppShell } from "@/components/app-shell";
import { TrialReportView } from "@/components/trial-report-view";

export const dynamic = "force-dynamic";

export default function TrialReportPage() {
  return (
    <AppShell>
      <TrialReportView />
    </AppShell>
  );
}
