import { redirect } from "next/navigation";
import { connection } from "next/server";
import { DemoLab } from "@/components/control-room";
import { getAdminSession } from "@/lib/watchr/auth";
import { getWatchrService } from "@/lib/watchr/store";
import { DEMO_ORG_ID } from "@/lib/watchr/types";

export const instant = false;

export default async function DemoLabPage() {
  await connection();
  const session = await getAdminSession();
  if (!session) redirect("/login");
  const state = await getWatchrService(DEMO_ORG_ID).getState();
  return <DemoLab initialState={state} />;
}
