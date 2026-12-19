"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bot,
  CheckCircle2,
  ChevronRight,
  Code2,
  Download,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { WatchrMark } from "@/components/watchr-logo";
import { WatchrAutomaticConnect } from "@/components/watchr-automatic-connect";
import { WatchrConnectMethod } from "@/components/watchr-connect-method";
import type { ConnectMethod } from "@/lib/watchr/connect-flow";
import type { ProviderId } from "@/lib/watchr/providers/types";
import {
  allWatchPreferences,
  type Connector,
  type ConnectorMode,
} from "@/lib/watchr/types";

interface CreatedConnector {
  id: string;
  name: string;
  mode: ConnectorMode;
  pairingCode: string;
  pairingExpiresAt: string;
}

const methodLabels: Record<ConnectMethod, string> = {
  automatic: "Connect automatically",
  ai: "Connect with AI",
  developer: "Developer setup",
};

export function OnboardingWizard({
  orgName,
  industry,
  defaultMode,
  baseUrl,
  configuredProviders,
  resumeProvider: initialProvider,
  resumeConnectorId,
  initialError,
}: {
  orgName: string;
  industry: string;
  defaultMode: ConnectorMode;
  baseUrl: string;
  configuredProviders: ProviderId[];
  resumeProvider: ProviderId | null;
  resumeConnectorId: string | null;
  initialError: string | null;
}) {
  const router = useRouter();
  const [method, setMethod] = useState<ConnectMethod | null>(
    initialProvider && resumeConnectorId ? "automatic" : null,
  );
  const [created, setCreated] = useState<CreatedConnector | null>(
    initialProvider && resumeConnectorId
      ? {
          id: resumeConnectorId,
          name: "My app",
          mode: defaultMode,
          pairingCode: "",
          pairingExpiresAt: "",
        }
      : null,
  );
  const [resumeProvider, setResumeProvider] = useState<ProviderId | null>(
    initialProvider,
  );
  const [busyMethod, setBusyMethod] = useState<ConnectMethod | null>(null);
  const [connected, setConnected] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const finishingRef = useRef(false);

  const finish = useCallback(async () => {
    if (finishingRef.current) return;
    finishingRef.current = true;
    setFinishing(true);
    setError(null);
    try {
      const response = await fetch("/api/onboarding/complete", { method: "POST" });
      if (!response.ok) {
        const data = (await response.json()) as { error?: string };
        throw new Error(data.error ?? "Could not open your control room");
      }
      router.push("/admin");
      router.refresh();
    } catch (caught) {
      finishingRef.current = false;
      setFinishing(false);
      setError(
        caught instanceof Error ? caught.message : "Could not open your control room",
      );
    }
  }, [router]);

  useEffect(() => {
    if (!created) return;
    let stopped = false;
    let checking = false;

    async function checkForConnection() {
      if (checking || stopped) return;
      checking = true;
      try {
        const response = await fetch("/api/state", { cache: "no-store" });
        if (!response.ok || stopped) return;
        const state = (await response.json()) as { connectors?: Connector[] };
        const current = state.connectors?.find((item) => item.id === created?.id);
        if (current && (current.status === "connected" || current.pairedAt)) {
          stopped = true;
          setConnected(true);
          await finish();
        }
      } catch {
        // The next poll retries. The user can also refresh this page.
      } finally {
        checking = false;
      }
    }

    void checkForConnection();
    const interval = window.setInterval(() => void checkForConnection(), 2500);
    return () => {
      stopped = true;
      window.clearInterval(interval);
    };
  }, [created, finish]);

  async function createConnector(selected: ConnectMethod) {
    setBusyMethod(selected);
    setError(null);
    try {
      const connectorName =
        selected === "automatic" ? "My app/server" : "My app";
      const mode: ConnectorMode = selected === "ai" ? "protect" : defaultMode;
      const response = await fetch("/api/connectors", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: connectorName,
          mode,
          watchPreferences: allWatchPreferences(true),
        }),
      });
      const data = (await response.json()) as {
        connector?: { id: string; name: string };
        pairingCode?: string;
        pairingExpiresAt?: string;
        error?: string;
      };
      if (!response.ok || !data.connector || !data.pairingCode) {
        throw new Error(data.error ?? "Could not create a pairing code");
      }
      setCreated({
        id: data.connector.id,
        name: data.connector.name,
        mode,
        pairingCode: data.pairingCode,
        pairingExpiresAt: data.pairingExpiresAt ?? "",
      });
      setMethod(selected);
      setResumeProvider(null);
      setConnected(false);
      finishingRef.current = false;
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Could not create a pairing code",
      );
    } finally {
      setBusyMethod(null);
    }
  }

  function chooseAnotherWay() {
    setCreated(null);
    setMethod(null);
    setResumeProvider(null);
    setConnected(false);
    setFinishing(false);
    setError(null);
    finishingRef.current = false;
  }

  const statusTitle = finishing
    ? "Opening your control room..."
    : connected
      ? "App connected. Opening your control room..."
      : method === "automatic"
        ? "Finish connecting your app"
        : method === "ai"
          ? "Waiting for your AI assistant to connect the app"
          : "Waiting for your app to connect";

  return (
    <main className="min-h-screen bg-[#050a08] px-4 py-8 text-[#e8f0ec] sm:px-6 lg:py-12">
      <div className="mx-auto max-w-4xl">
        <header className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl border border-[#9ff06b]/25 bg-[#9ff06b]/10 text-[#b8ff88]">
              <WatchrMark height={18} />
            </span>
            <div>
              <p className="text-sm font-semibold text-white">Watchr AI setup</p>
              <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-white/35">
                {orgName}
              </p>
            </div>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-[#9ff06b]/20 bg-[#9ff06b]/[0.055] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#b8ff88]">
            <ShieldCheck className="size-3.5" aria-hidden />
            Dashboard opens when your app connects
          </div>
        </header>

        <div className="mt-8 rounded-3xl border border-white/10 bg-[#0a1410]/88 p-6 shadow-[0_25px_80px_rgba(0,0,0,0.35)] sm:p-8">
          {error ? (
            <p
              role="alert"
              className="mb-5 rounded-xl border border-red-400/25 bg-red-400/10 px-3.5 py-3 text-sm text-red-200"
            >
              {error}
            </p>
          ) : null}

          {!created || !method ? (
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#9ff06b]">
                Connect your app
              </p>
              <h1 className="mt-2 text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">
                Connect your app to Watchr.
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-white/45">
                Connect your app first. The moment it is connected, your dashboard
                opens immediately. Watchr starts operating when events begin arriving.
              </p>

              <div className="mt-7 grid grid-cols-1 gap-4 md:grid-cols-2">
                <section className="relative flex flex-col rounded-2xl border border-[#9ff06b]/30 bg-[#9ff06b]/[0.055] p-5">
                  <span className="absolute right-4 top-4 rounded-full border border-[#9ff06b]/25 bg-[#9ff06b]/10 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.14em] text-[#b8ff88]">
                    Recommended
                  </span>
                  <span className="grid size-10 place-items-center rounded-xl border border-[#9ff06b]/20 bg-[#9ff06b]/10 text-[#b8ff88]">
                    <Download className="size-5" aria-hidden />
                  </span>
                  <h2 className="mt-4 text-lg font-semibold text-white">
                    Connect automatically
                  </h2>
                  <p className="mt-2 flex-1 text-sm leading-6 text-white/45">
                    Choose where your app lives. Watchr shows only the sign-in and
                    project picker that applies.
                  </p>
                  <p className="mt-3 text-xs leading-5 text-white/35">
                    Supabase, Firebase, hosting platforms, or your own computer/server.
                  </p>
                  <button
                    type="button"
                    onClick={() => void createConnector("automatic")}
                    disabled={Boolean(busyMethod)}
                    className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#9ff06b] px-4 text-sm font-semibold text-[#07100d] transition hover:bg-[#b8ff88] disabled:opacity-50"
                  >
                    {busyMethod === "automatic" ? (
                      <Loader2 className="size-4 animate-spin" aria-hidden />
                    ) : (
                      <Download className="size-4" aria-hidden />
                    )}
                    Set up automatically
                  </button>
                </section>

                <section className="flex flex-col rounded-2xl border border-white/10 bg-black/15 p-5">
                  <span className="grid size-10 place-items-center rounded-xl border border-white/10 bg-white/[0.03] text-[#b8ff88]">
                    <Bot className="size-5" aria-hidden />
                  </span>
                  <h2 className="mt-4 text-lg font-semibold text-white">
                    Connect with AI
                  </h2>
                  <p className="mt-2 flex-1 text-sm leading-6 text-white/45">
                    For web apps, mobile apps, and cloud backends. Copy one prompt
                    into your AI coding assistant. It wires your backend for you.
                  </p>
                  <p className="mt-3 text-xs leading-5 text-white/35">
                    Mobile apps connect through their backend or managed backend.
                  </p>
                  <button
                    type="button"
                    onClick={() => void createConnector("ai")}
                    disabled={Boolean(busyMethod)}
                    className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#9ff06b]/30 bg-[#9ff06b]/10 px-4 text-sm font-semibold text-[#d6ffb7] transition hover:bg-[#9ff06b]/15 disabled:opacity-50"
                  >
                    {busyMethod === "ai" ? (
                      <Loader2 className="size-4 animate-spin" aria-hidden />
                    ) : (
                      <Bot className="size-4" aria-hidden />
                    )}
                    Get AI prompt
                  </button>
                </section>
              </div>

              <p className="mt-4 text-xs leading-5 text-white/35">
                We start with all watch categories enabled and tune the wording for{" "}
                {industry}. You can change them later in Connectors.
              </p>

              <details className="mt-6 rounded-2xl border border-white/8 bg-black/10">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-3.5 text-sm text-white/55 transition hover:text-white">
                  <span className="flex items-center gap-2">
                    <Code2 className="size-4 text-white/35" aria-hidden />
                    Developer setup
                  </span>
                  <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-white/25">
                    SDK · snippets · terminal
                  </span>
                </summary>
                <div className="flex flex-col gap-3 border-t border-white/6 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="max-w-xl text-xs leading-5 text-white/40">
                    Prefer to wire it yourself? Get the SDK, Supabase or Firebase
                    snippets, or the advanced terminal command.
                  </p>
                  <button
                    type="button"
                    onClick={() => void createConnector("developer")}
                    disabled={Boolean(busyMethod)}
                    className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.03] px-4 text-xs font-medium text-white/70 transition hover:text-white disabled:opacity-50"
                  >
                    {busyMethod === "developer" ? (
                      <Loader2 className="size-3.5 animate-spin" aria-hidden />
                    ) : (
                      <Code2 className="size-3.5" aria-hidden />
                    )}
                    Create developer code
                  </button>
                </div>
              </details>

              <div className="mt-6 flex flex-col gap-3 border-t border-white/6 pt-5 sm:flex-row sm:items-center sm:justify-between">
                <Link
                  href="/admin/demo"
                  className="inline-flex items-center gap-2 text-xs text-white/40 transition hover:text-white/75"
                >
                  <ShieldCheck className="size-3.5" aria-hidden />
                  Just exploring? Preview Demo Lab (sample data only)
                  <ChevronRight className="size-3.5" aria-hidden />
                </Link>
                <p className="text-[11px] text-white/25">
                  Demo Lab never fills your company dashboard.
                </p>
              </div>
            </div>
          ) : (
            <div>
              <button
                type="button"
                onClick={chooseAnotherWay}
                className="inline-flex items-center gap-1.5 text-xs text-white/40 transition hover:text-white/75"
              >
                <ArrowLeft className="size-3.5" aria-hidden />
                Choose a different way
              </button>
              <div className="mt-4">
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#9ff06b]">
                  {methodLabels[method]}
                </p>
                <div className="mt-3">
                  {method === "automatic" ? (
                    <WatchrAutomaticConnect
                      connector={created}
                      baseUrl={baseUrl}
                      configuredProviders={configuredProviders}
                      initialProvider={resumeProvider}
                      initialError={initialError}
                      onConnected={async () => {
                        setConnected(true);
                        await finish();
                      }}
                      onBack={chooseAnotherWay}
                    />
                  ) : (
                    <WatchrConnectMethod
                      method={method}
                      connectorId={created.id}
                      connectorName={created.name}
                      pairingCode={created.pairingCode}
                      pairingExpiresAt={created.pairingExpiresAt}
                      baseUrl={baseUrl}
                    />
                  )}
                </div>
              </div>

              <div
                aria-live="polite"
                className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl border border-white/8 bg-black/15 p-4"
              >
                <span
                  className={`grid size-9 place-items-center rounded-xl border ${
                    connected || finishing
                      ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-200"
                      : "border-amber-300/25 bg-amber-300/10 text-amber-100"
                  }`}
                >
                  {finishing ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                  ) : connected ? (
                    <CheckCircle2 className="size-4" aria-hidden />
                  ) : (
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-white">{statusTitle}</p>
                  <p className="mt-0.5 text-xs leading-5 text-white/38">
                    Your dashboard opens as soon as your app is connected. After that,
                    Watchr starts operating when events arrive.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
