import { ControlRoom, type Section } from "./control-room";
import { clientSession, loadAdminPageData } from "@/lib/watchr/page-data";

export async function AdminSectionPage({ section }: { section: Section }) {
  const { session, state } = await loadAdminPageData();
  return (
    <ControlRoom
      section={section}
      initialState={state}
      session={clientSession(session)}
    />
  );
}
