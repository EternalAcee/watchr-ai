import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSupabaseServerClient } from "@/lib/supabase/server";

function loginError(request: NextRequest, message: string) {
  const url = new URL("/login", request.url);
  url.searchParams.set("error", message);
  return NextResponse.redirect(url);
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const providerError = request.nextUrl.searchParams.get("error");
  if (providerError) {
    return loginError(
      request,
      request.nextUrl.searchParams.get("error_description") ??
        "Google sign-in was cancelled.",
    );
  }
  if (!code) return loginError(request, "Google sign-in did not return a code.");

  const supabase = await getSupabaseServerClient();
  if (!supabase) return loginError(request, "Supabase is not configured.");
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) {
    return loginError(request, error?.message ?? "Could not complete Google sign-in.");
  }

  const admin = createSupabaseAdminClient();
  const { data: membership } = await admin
    .from("organization_members")
    .select("org_id")
    .eq("user_id", data.user.id)
    .limit(1)
    .maybeSingle<{ org_id: string }>();
  return NextResponse.redirect(
    new URL(membership?.org_id ? "/admin" : "/onboarding/workspace", request.url),
  );
}
