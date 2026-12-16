import { getSupabaseServerClient } from "@/lib/supabase/server";
import { isDemoMode } from "@/lib/supabase/config";

export interface AdminSession {
  id: string;
  email: string;
}

export async function getAdminSession(): Promise<AdminSession | null> {
  if (isDemoMode()) {
    return { id: "demo-admin", email: "demo-admin@watchr.local" };
  }

  const supabase = await getSupabaseServerClient();
  if (!supabase) return null;

  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;

  return {
    id: data.user.id,
    email: data.user.email ?? "admin",
  };
}

export async function requireAdminSession(): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  return session;
}
