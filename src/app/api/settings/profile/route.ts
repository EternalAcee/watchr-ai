import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { isDemoMode } from "@/lib/supabase/config";
import { requireAdminSession } from "@/lib/watchr/auth";
import { getWatchrService } from "@/lib/watchr/store";
import { jobRoleOptions } from "@/lib/watchr/types";

const schema = z.object({
  displayName: z.string().trim().min(1).max(100).optional(),
  jobRole: z.enum(jobRoleOptions).optional(),
  password: z.string().min(8).max(128).optional(),
});

export async function PATCH(request: NextRequest) {
  try {
    const session = await requireAdminSession();
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Check your profile details." }, { status: 400 });
    }
    if (parsed.data.password && !isDemoMode()) {
      const supabase = await getSupabaseServerClient();
      if (!supabase) throw new Error("Supabase is not configured");
      const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (session.orgId && (parsed.data.displayName || parsed.data.jobRole)) {
      await getWatchrService(session.orgId).updateMember(session.id, {
        displayName: parsed.data.displayName,
        jobRole: parsed.data.jobRole,
      });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { error: message },
      { status: message === "Unauthorized" ? 401 : 500 },
    );
  }
}
