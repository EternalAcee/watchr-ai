import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { isDemoMode } from "@/lib/supabase/config";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { requireOrgManager } from "@/lib/watchr/auth";
import { getWatchrService } from "@/lib/watchr/store";

const schema = z.object({
  confirmName: z.string().trim().min(1).max(120),
});

export async function DELETE(request: NextRequest) {
  try {
    if (isDemoMode()) {
      return NextResponse.json(
        { error: "Workspace deletion is only available in the hosted app." },
        { status: 400 },
      );
    }
    const session = await requireOrgManager();
    if (session.accessLevel !== "owner") {
      return NextResponse.json(
        { error: "Only the workspace owner can delete this workspace." },
        { status: 403 },
      );
    }
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success || parsed.data.confirmName !== session.orgName) {
      return NextResponse.json(
        { error: "Type the workspace name exactly to confirm deletion." },
        { status: 400 },
      );
    }
    await getWatchrService(session.orgId).deleteWorkspace();
    const supabase = await getSupabaseServerClient();
    if (supabase) await supabase.auth.signOut();
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { error: message },
      { status: message === "Unauthorized" ? 401 : 500 },
    );
  }
}
