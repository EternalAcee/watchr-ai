import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getAdminSession } from "@/lib/watchr/auth";
import { getWatchrService } from "@/lib/watchr/store";
import { OnboardingWizard } from "./onboarding-wizard";

export const instant = false;

export default async function OnboardingPage() {
  await connection();
  const session = await getAdminSession();
  if (!session) redirect("/login");
  if (!session.orgId) redirect("/signup");
  if (session.onboardingCompleted) redirect("/admin");

  const state = await getWatchrService(session.orgId).getState();
  return (
    <OnboardingWizard
      orgName={state.org.name}
      industry={state.org.industry}
      defaultMode={state.org.defaultMode}
      initialConnectors={state.connectors}
    />
  );
}
