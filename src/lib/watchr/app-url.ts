import { headers } from "next/headers";

export async function getAppOrigin(): Promise<string> {
  const headerStore = await headers();
  const host = headerStore.get("x-forwarded-host") ?? headerStore.get("host");
  const isLocalHost = Boolean(host && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host));
  const proto = headerStore.get("x-forwarded-proto") ?? (isLocalHost ? "http" : "https");
  return host
    ? `${proto}://${host}`
    : (process.env.NEXT_PUBLIC_APP_URL ?? "https://watchr-ai.vercel.app");
}
