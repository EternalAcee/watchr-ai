import { redirect } from "next/navigation";
import { connection } from "next/server";
import { WatchrMark } from "@/components/watchr-logo";
import { getAdminSession } from "@/lib/watchr/auth";
import { WorkspaceForm } from "./workspace-form";

export const instant = false;

export default async function CompleteWorkspacePage() {
  await connection();
  const session = await getAdminSession();
  if (!session) redirect("/login");
  if (session.orgId) redirect("/admin");
  return (
    <main className="relative grid min-h-screen place-items-center overflow-hidden bg-[#050a08] px-6 py-12 text-[#e8f0ec]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_15%,rgba(159,240,107,0.12),transparent_34%)]" />
      <section className="relative w-full max-w-lg rounded-3xl border border-white/10 bg-[#0a1410]/92 p-8 shadow-[0_28px_80px_rgba(0,0,0,0.42)]">
        <div className="flex items-center gap-3">
          <WatchrMark height={28} />
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#9ff06b]">Watchr AI</p>
            <h1 className="text-2xl font-semibold tracking-[-0.03em]">Finish your workspace</h1>
          </div>
        </div>
        <p className="mt-4 text-sm leading-6 text-white/45">
          Signed in as <span className="text-white/70">{session.email}</span>. Tell Watchr about your company and you&apos;re in.
        </p>
        <div className="mt-6">
          <WorkspaceForm />
        </div>
      </section>
    </main>
  );
}
