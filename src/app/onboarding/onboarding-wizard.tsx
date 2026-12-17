"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Monitor,
  Radar,
  ShieldCheck,
  ShieldAlert,
} from "lucide-react";
import { WatchrConnectInstructions } from "@/components/watchr-connect-instructions";
import {
  allWatchPreferences,
  industryWatchPreferences,
  watchCategoryGroups,
  type Connector,
  type ConnectorMode,
  type WatchPreferences,
} from "@/lib/watchr/types";

interface CreatedConnector {
  id: string;
  name: string;
  mode: ConnectorMode;
  pairingCode: string;
  pairingExpiresAt: string;
}

export function OnboardingWizard({
  orgName,
  industry,
  defaultMode,
  initialConnectors,
  baseUrl,
}: {
  orgName: string;
  industry: string;
  defaultMode: ConnectorMode;
  initialConnectors: Connector[];
  baseUrl: string;
}) {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(initialConnectors.length > 0 ? 2 : 1);
  const [preferences, setPreferences] = useState<WatchPreferences>(() =>
    industryWatchPreferences(industry),
  );
  const [mode, setMode] = useState<ConnectorMode>(defaultMode);
  const [connectorName, setConnectorName] = useState("My app/server");
  const [created, setCreated] = useState<CreatedConnector | null>(null);
  const [connected, setConnected] = useState(
    initialConnectors.some((item) => item.status === "connected" || item.pairedAt),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const allSelected = Object.values(preferences).every(Boolean);

  const refreshStatus = useCallback(async () => {
    if (!created) return;
    try {
      const response = await fetch("/api/state", { cache: "no-store" });
      if (!response.ok) return;
      const state = (await response.json()) as { connectors: Connector[] };
      const current = state.connectors.find((item) => item.id === created.id);
      if (current?.status === "connected" || current?.pairedAt) {
        setConnected(true);
      }
    } catch {
      // User can still press "Test connection".
    }
  }, [created]);

  useEffect(() => {
    if (!created || connected) return;
    timer.current = setInterval(() => void refreshStatus(), 3000);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [connected, created, refreshStatus]);

  function toggleAll() {
    setPreferences(allWatchPreferences(!allSelected));
  }

  async function createConnector() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/connectors", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: connectorName, mode, watchPreferences: preferences }),
      });
      const data = (await response.json()) as {
        connector?: { id: string; name: string };
        pairingCode?: string;
        pairingExpiresAt?: string;
        error?: string;
      };
      if (!response.ok || !data.connector || !data.pairingCode) {
        throw new Error(data.error ?? "Could not create connector");
      }
      setCreated({
        id: data.connector.id,
        name: data.connector.name,
        mode,
        pairingCode: data.pairingCode,
        pairingExpiresAt: data.pairingExpiresAt ?? "",
      });
      setConnected(false);
      setStep(2);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not create connector");
    } finally {
      setBusy(false);
    }
  }

  async function finish() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/onboarding/complete", { method: "POST" });
      if (!response.ok) {
        const data = (await response.json()) as { error?: string };
        throw new Error(data.error ?? "Could not finish onboarding");
      }
      router.push("/admin");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not finish onboarding");
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#050a08] px-4 py-8 text-[#e8f0ec] sm:px-6 lg:py-12">
      <div className="mx-auto max-w-4xl">
        <header className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl border border-[#9ff06b]/25 bg-[#9ff06b]/10 text-[#b8ff88]">
              <Radar className="size-5" aria-hidden />
            </span>
            <div>
              <p className="text-sm font-semibold text-white">Watchr AI setup</p>
              <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-white/35">
                {orgName}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-white/40">
            {[1, 2, 3].map((number) => (
              <span
                key={number}
                className={`grid size-7 place-items-center rounded-full border font-mono ${
                  step >= number
                    ? "border-[#9ff06b]/40 bg-[#9ff06b]/12 text-[#b8ff88]"
                    : "border-white/10 bg-white/[0.02] text-white/25"
                }`}
              >
                {step > number ? <Check className="size-3.5" aria-hidden /> : number}
              </span>
            ))}
          </div>
        </header>

        <div className="mt-8 rounded-3xl border border-white/10 bg-[#0a1410]/88 p-6 shadow-[0_25px_80px_rgba(0,0,0,0.35)] sm:p-8">
          {error ? (
            <p role="alert" className="mb-5 rounded-xl border border-red-400/25 bg-red-400/10 px-3.5 py-3 text-sm text-red-200">
              {error}
            </p>
          ) : null}

          {step === 1 ? (
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#9ff06b]">
                Step 1 of 3 · What to watch
              </p>
              <h1 className="mt-2 text-3xl font-semibold tracking-[-0.04em]">
                What should Watchr watch for {orgName}?
              </h1>
              <p className="mt-2 text-sm leading-6 text-white/45">
                We pre-selected sensible categories for {industry}. Choose everything,
                or tick only what you want. You can change this later.
              </p>

              <button
                type="button"
                onClick={toggleAll}
                className="mt-6 flex w-full items-center justify-between gap-4 rounded-2xl border border-[#9ff06b]/25 bg-[#9ff06b]/[0.06] px-4 py-3.5 text-left transition hover:bg-[#9ff06b]/[0.09]"
              >
                <span>
                  <span className="block text-sm font-semibold text-white">Select all — recommended</span>
                  <span className="text-xs text-white/40">Watch all activity types your connector can collect.</span>
                </span>
                <span className={`grid size-6 place-items-center rounded-md border ${allSelected ? "border-[#9ff06b] bg-[#9ff06b] text-[#07100d]" : "border-white/20 bg-black/20"}`}>
                  {allSelected ? <Check className="size-4" aria-hidden /> : null}
                </span>
              </button>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {watchCategoryGroups.map((group) => {
                  const selected = group.types.every((type) => preferences[type]);
                  const partial = group.types.some((type) => preferences[type]) && !selected;
                  return (
                    <button
                      key={group.id}
                      type="button"
                      onClick={() => {
                        const next = !selected;
                        setPreferences((previous) => {
                          const updated = { ...previous };
                          for (const type of group.types) updated[type] = next;
                          return updated;
                        });
                      }}
                      className={`rounded-2xl border p-4 text-left transition ${
                        selected
                          ? "border-[#9ff06b]/30 bg-[#9ff06b]/[0.055]"
                          : "border-white/8 bg-black/15 hover:border-white/15"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-medium text-white">{group.title}</p>
                          <p className="mt-1 text-xs leading-5 text-white/40">{group.description}</p>
                        </div>
                        <span className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded border ${selected ? "border-[#9ff06b] bg-[#9ff06b] text-[#07100d]" : partial ? "border-amber-300 bg-amber-300/20" : "border-white/15"}`}>
                          {selected ? <Check className="size-3.5" aria-hidden /> : null}
                        </span>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {group.types.map((type) => (
                          <span
                            key={type}
                            className={`rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] ${
                              preferences[type]
                                ? "border-[#9ff06b]/20 bg-[#9ff06b]/8 text-[#b8ff88]"
                                : "border-white/8 text-white/25"
                            }`}
                          >
                            {type.replace(/_/g, " ")}
                          </span>
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="mt-7 flex justify-end">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  disabled={!Object.values(preferences).some(Boolean)}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#9ff06b] px-5 text-sm font-semibold text-[#07100d] transition hover:bg-[#b8ff88] disabled:opacity-45"
                >
                  Continue to connect
                  <ChevronRight className="size-4" aria-hidden />
                </button>
              </div>
            </div>
          ) : null}

          {step === 2 ? (
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#9ff06b]">
                Step 2 of 3 · Connect your app
              </p>
              <h1 className="mt-2 text-3xl font-semibold tracking-[-0.04em]">
                Connect your app to Watchr.
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-white/45">
                Watchr Connect runs inside your app&apos;s backend—Supabase, Firebase,
                or your own server. Once connected, real security events appear
                automatically. There is no test step to complete.
              </p>

              {!created ? (
                <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-[1fr_0.9fr]">
                  <div className="space-y-4">
                    <div>
                      <label htmlFor="connector-name" className="text-xs font-medium text-white/60">
                        What are we connecting?
                      </label>
                      <input
                        id="connector-name"
                        value={connectorName}
                        onChange={(event) => setConnectorName(event.target.value)}
                        className="mt-1.5 h-11 w-full rounded-xl border border-white/10 bg-[#07100d] px-3.5 text-sm text-white outline-none focus:border-[#9ff06b]/60"
                      />
                    </div>
                    <div>
                      <p className="text-xs font-medium text-white/60">How should Watchr respond?</p>
                      <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <button
                          type="button"
                          onClick={() => setMode("monitor")}
                          className={`rounded-2xl border p-4 text-left transition ${mode === "monitor" ? "border-[#9ff06b]/35 bg-[#9ff06b]/[0.06]" : "border-white/8 bg-black/15"}`}
                        >
                          <Monitor className="size-4 text-[#9ff06b]" aria-hidden />
                          <p className="mt-2 text-sm font-medium text-white">Monitor</p>
                          <p className="mt-1 text-xs leading-5 text-white/40">Watch and alert. Actions stay simulated.</p>
                        </button>
                        <button
                          type="button"
                          onClick={() => setMode("protect")}
                          className={`rounded-2xl border p-4 text-left transition ${mode === "protect" ? "border-amber-300/35 bg-amber-300/[0.06]" : "border-white/8 bg-black/15"}`}
                        >
                          <ShieldAlert className="size-4 text-amber-200" aria-hidden />
                          <p className="mt-2 text-sm font-medium text-white">Protect</p>
                          <p className="mt-1 text-xs leading-5 text-white/40">Connector runs your app&apos;s block/lock handler.</p>
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="rounded-2xl border border-white/8 bg-black/15 p-4 text-xs leading-6 text-white/42">
                    <p className="flex items-center gap-2 font-medium text-white/75">
                      <ShieldCheck className="size-4 text-[#9ff06b]" aria-hidden />
                      How connecting works
                    </p>
                    <ol className="mt-3 list-decimal space-y-2 pl-4">
                      <li>Click <strong className="text-white/75">Create pairing code</strong>.</li>
                      <li>Choose <strong className="text-white/75">Supabase</strong>, <strong className="text-white/75">Firebase</strong>, or <strong className="text-white/75">Node / Next.js</strong> and add the short connector code to your backend.</li>
                      <li>Start your app. Real events appear in Watchr automatically.</li>
                    </ol>
                    <p className="mt-3 text-[11px] text-white/30">
                      The old log-file terminal command is under Advanced.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="mt-6 space-y-5">
                  <WatchrConnectInstructions
                    connectorId={created.id}
                    connectorName={created.name}
                    pairingCode={created.pairingCode}
                    pairingExpiresAt={created.pairingExpiresAt}
                    baseUrl={baseUrl}
                  />

                  <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/8 bg-black/15 p-4">
                    <span className={`grid size-9 place-items-center rounded-xl border ${connected ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-200" : "border-amber-300/25 bg-amber-300/10 text-amber-100"}`}>
                      {connected ? <CheckCircle2 className="size-4" aria-hidden /> : <Loader2 className="size-4 animate-spin" aria-hidden />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-white">
                        {connected ? "Connected — real events are arriving" : "Waiting for real events from your app"}
                      </p>
                      <p className="text-xs text-white/38">
                        {connected
                          ? "Your company's live feed will show activity as it happens."
                          : "No test event is needed. Start your app and the first real event will appear automatically."}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
                {!created ? (
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/10 px-4 text-sm text-white/60 hover:text-white"
                  >
                    <ChevronLeft className="size-4" aria-hidden />
                    Back
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setCreated(null);
                      setConnected(false);
                    }}
                    className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/10 px-4 text-sm text-white/60 hover:text-white"
                  >
                    <ChevronLeft className="size-4" aria-hidden />
                    New code
                  </button>
                )}
                {!created ? (
                  <button
                    type="button"
                    onClick={() => void createConnector()}
                    disabled={busy || !connectorName.trim()}
                    className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#9ff06b] px-5 text-sm font-semibold text-[#07100d] hover:bg-[#b8ff88] disabled:opacity-45"
                  >
                    {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                    Create pairing code
                    <ChevronRight className="size-4" aria-hidden />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#9ff06b] px-5 text-sm font-semibold text-[#07100d] hover:bg-[#b8ff88]"
                  >
                    Continue
                    <ChevronRight className="size-4" aria-hidden />
                  </button>
                )}
              </div>
            </div>
          ) : null}

          {step === 3 ? (
            <div className="text-center">
              <div className="mx-auto grid size-14 place-items-center rounded-2xl border border-[#9ff06b]/25 bg-[#9ff06b]/10 text-[#b8ff88]">
                <CheckCircle2 className="size-6" aria-hidden />
              </div>
              <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.18em] text-[#9ff06b]">
                Step 3 of 3 · Ready
              </p>
              <h1 className="mt-2 text-3xl font-semibold tracking-[-0.04em]">
                {orgName} is ready for Watchr.
              </h1>
              <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-white/45">
                Your workspace is separate from every other company. You will start
                in {mode === "protect" ? "Protect" : "Monitor"} mode. You can change
                modes, watch categories, and team members in the control room.
              </p>
              <div className="mx-auto mt-6 max-w-md rounded-2xl border border-white/8 bg-black/15 p-4 text-left text-xs leading-6 text-white/45">
                <p className="flex items-center gap-2 text-white/75">
                  <ShieldCheck className="size-4 text-[#9ff06b]" aria-hidden />
                  {mode === "protect" ? "Protect mode is on" : "Monitor mode is on"}
                </p>
                {mode === "protect"
                  ? "Watchr can queue approved IP/domain blocks and account locks for the connector on your server."
                  : "Watchr will watch and alert. Actions stay simulated until you turn on Protect mode."}
              </div>
              <button
                type="button"
                onClick={() => void finish()}
                disabled={busy}
                className="mt-7 inline-flex h-11 items-center gap-2 rounded-xl bg-[#9ff06b] px-6 text-sm font-semibold text-[#07100d] hover:bg-[#b8ff88] disabled:opacity-50"
              >
                {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                Enter control room
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </main>
  );
}
