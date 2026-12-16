import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, CircleAlert } from "lucide-react";
import { Dashboard } from "@/components/dashboard";
import { getAdminSession } from "@/lib/watchr/auth";
import { getWatchrService } from "@/lib/watchr/store";

export const instant = false;

export default async function AdminPage() {
  await connection();
  const session = await getAdminSession();
  if (!session) redirect("/login");

  let state = null;
  let errorMessage = "";
  try {
    state = await getWatchrService().getState();
  } catch (error) {
    errorMessage =
      error instanceof Error ? error.message : "Watchr could not load its data.";
  }

  if (!state) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#050a08] px-6 text-[#e8f0ec]">
        <div className="w-full max-w-lg rounded-3xl border border-red-300/20 bg-[#0a1410] p-8 text-center">
          <div className="mx-auto grid size-12 place-items-center rounded-2xl border border-red-300/25 bg-red-300/10 text-red-200">
            <CircleAlert className="size-5" aria-hidden />
          </div>
          <h1 className="mt-5 text-xl font-semibold">Watchr needs configuration</h1>
          <p className="mt-2 text-sm leading-6 text-white/50">
            The control room could not reach its data store. Check the Supabase
            environment variables in Vercel, then redeploy.
          </p>
          <p className="mt-4 rounded-xl border border-white/8 bg-black/20 px-3 py-2.5 font-mono text-[11px] leading-5 text-red-200/75">
            {errorMessage}
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center gap-2 text-sm text-[#b8ff88] hover:underline"
          >
            <ArrowLeft className="size-4" aria-hidden />
            Back to overview
          </Link>
        </div>
      </main>
    );
  }

  return <Dashboard initialState={state} adminEmail={session.email} />;
}
