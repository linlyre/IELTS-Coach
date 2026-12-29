import { AppShell } from "@/components/app-shell";
import { TrialClaimClient } from "@/components/trial-claim-client";
import { requireOnboardedUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function TrialClaimPage() {
  await requireOnboardedUser("/trial/claim");

  return (
    <AppShell>
      <TrialClaimClient />
    </AppShell>
  );
}
