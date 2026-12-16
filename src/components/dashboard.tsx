"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  Ban,
  Check,
  CheckCircle2,
  CircleAlert,
  FileDown,
  Globe2,
  Link2,
  ListChecks,
  LogIn,
  LockKeyhole,
  Play,
  Radar,
  RefreshCw,
  RotateCcw,
  Server,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  UserCheck,
  X,
  XCircle,
  Zap,
} from "lucide-react";
import { signOutAction } from "@/app/login/actions";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type {
  ActionStatus,
  AuditLog,
  Incident,
  ProposedAction,
  StoredEvent,
  WatchrState,
} from "@/lib/watchr/types";

type Scenario = "normal" | "attack" | "phishing" | "injection" | "reset";

function formatTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "--:--:--";
  return date.toISOString().slice(11, 19);
}

function humanize(value: string): string {
  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function incidentStatusStyle(status: Incident["status"]): string {
  switch (status) {
    case "contained":
      return "border-emerald-400/25 bg-emerald-400/10 text-emerald-200";
    case "needs_review":
      return "border-amber-300/25 bg-amber-300/10 text-amber-100";
    case "resolved":
      return "border-white/15 bg-white/5 text-white/55";
    default:
      return "border-sky-300/25 bg-sky-300/10 text-sky-100";
  }
}

function actionStatusStyle(status: ActionStatus): string {
  switch (status) {
    case "auto_executed":
    case "approved":
      return "border-emerald-400/25 bg-emerald-400/10 text-emerald-200";
    case "pending":
      return "border-amber-300/25 bg-amber-300/10 text-amber-100";
    case "denied":
    case "failed":
      return "border-red-400/25 bg-red-400/10 text-red-200";
    case "rejected":
      return "border-white/15 bg-white/5 text-white/55";
  }
}

function EventIcon({ event }: { event: StoredEvent }) {
  const className = "size-4";
  switch (event.eventType) {
    case "login_failed":
      return <LogIn className={`${className} text-red-300`} aria-hidden />;
    case "login_succeeded":
      return <LogIn className={`${className} text-emerald-300`} aria-hidden />;
    case "file_download":
      return <FileDown className={`${className} text-sky-300`} aria-hidden />;
    case "link_clicked":
      return <Link2 className={`${className} text-amber-200`} aria-hidden />;
    case "firewall_event":
      return <ShieldCheck className={`${className} text-emerald-300`} aria-hidden />;
    default:
      return <Terminal className={`${className} text-white/55`} aria-hidden />;
  }
}

function AuditIcon({ log }: { log: AuditLog }) {
  if (log.eventType.startsWith("guard.denied") || log.eventType === "admin.stopped") {
    return <Ban className="size-3.5 text-red-300" aria-hidden />;
  }
  if (
    log.eventType.startsWith("guard.allow") ||
    log.eventType === "admin.approved" ||
    log.eventType === "incident.updated"
  ) {
    return <CheckCircle2 className="size-3.5 text-emerald-300" aria-hidden />;
  }
  if (log.eventType.startsWith("guard.")) {
    return <CircleAlert className="size-3.5 text-amber-200" aria-hidden />;
  }
  return <Activity className="size-3.5 text-sky-300" aria-hidden />;
}

function ActionRow({
  action,
  busyAction,
  onDecide,
}: {
  action: ProposedAction;
  busyAction: string | null;
  onDecide: (id: string, decision: "approve" | "stop") => Promise<void>;
}) {
  const pending = action.status === "pending";
  return (
    <div
      className={`rounded-2xl border p-4 ${
        pending
          ? "border-amber-300/25 bg-amber-300/[0.055]"
          : "border-white/8 bg-black/15"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <div
            className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border ${
              pending
                ? "border-amber-300/25 bg-amber-300/10 text-amber-100"
                : "border-white/10 bg-white/5 text-white/55"
            }`}
          >
            {action.actionType === "block_ip" ||
            action.actionType === "block_domain" ? (
              <Ban className="size-4" aria-hidden />
            ) : action.actionType === "lock_account" ? (
              <LockKeyhole className="size-4" aria-hidden />
            ) : (
              <ShieldAlert className="size-4" aria-hidden />
            )}
          </div>
          <div className="min-w-0">
            <p className="font-mono text-xs font-medium text-white">
              {humanize(action.actionType)}
              <span className="mx-2 text-white/25">→</span>
              <span className="break-all text-[#b8ff88]">{action.target}</span>
            </p>
            <p className="mt-1.5 text-sm leading-6 text-white/55">
              {action.rationale}
            </p>
          </div>
        </div>
        <span
          className={`shrink-0 rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] ${actionStatusStyle(action.status)}`}
        >
          {humanize(action.status)}
        </span>
      </div>

      <div className="mt-3 flex items-start gap-2 rounded-xl border border-white/7 bg-black/20 px-3 py-2.5 text-xs leading-5 text-white/45">
        <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-[#9ff06b]" aria-hidden />
        <span>{action.guardReason}</span>
      </div>

      {pending ? (
        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void onDecide(action.id, "approve")}
            disabled={busyAction !== null}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#9ff06b] px-3.5 text-xs font-semibold text-[#07100d] transition hover:bg-[#b8ff88] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busyAction === `${action.id}:approve` ? (
              <RefreshCw className="size-3.5 animate-spin" aria-hidden />
            ) : (
              <Check className="size-3.5" aria-hidden />
            )}
            Allow action
          </button>
          <button
            type="button"
            onClick={() => void onDecide(action.id, "stop")}
            disabled={busyAction !== null}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-red-300/25 bg-red-300/[0.07] px-3.5 text-xs font-semibold text-red-100 transition hover:bg-red-300/15 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busyAction === `${action.id}:stop` ? (
              <RefreshCw className="size-3.5 animate-spin" aria-hidden />
            ) : (
              <X className="size-3.5" aria-hidden />
            )}
            Stop
          </button>
          <span className="ml-1 text-xs text-amber-100/60">
            Waiting for your decision
          </span>
        </div>
      ) : null}
    </div>
  );
}

function IncidentCard({
  incident,
  actions,
  busyAction,
  onDecide,
}: {
  incident: Incident;
  actions: ProposedAction[];
  busyAction: string | null;
  onDecide: (id: string, decision: "approve" | "stop") => Promise<void>;
}) {
  const high = incident.riskLevel === "high";
  return (
    <article
      className={`overflow-hidden rounded-2xl border bg-[#0a1410]/80 ${
        high ? "border-red-300/18" : "border-amber-300/18"
      }`}
    >
      <div className="border-b border-white/7 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3.5">
            <div
              className={`grid size-10 shrink-0 place-items-center rounded-xl border ${
                high
                  ? "border-red-300/25 bg-red-300/10 text-red-200"
                  : "border-amber-300/25 bg-amber-300/10 text-amber-100"
              }`}
            >
              {high ? (
                <ShieldAlert className="size-5" aria-hidden />
              ) : (
                <AlertTriangle className="size-5" aria-hidden />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.13em] ${
                    high
                      ? "border-red-300/25 bg-red-300/10 text-red-200"
                      : "border-amber-300/25 bg-amber-300/10 text-amber-100"
                  }`}
                >
                  {incident.riskLevel} risk
                </span>
                <span
                  className={`rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.13em] ${incidentStatusStyle(incident.status)}`}
                >
                  {humanize(incident.status)}
                </span>
                <span className="font-mono text-[10px] text-white/30">
                  {Math.round(incident.confidence * 100)}% confidence ·{" "}
                  {formatTime(incident.createdAt)} UTC
                </span>
              </div>
              <h3 className="mt-2 text-lg font-semibold tracking-[-0.02em] text-white">
                {incident.title}
              </h3>
            </div>
          </div>
          {incident.agentProvider ? (
            <span className="rounded-lg border border-white/8 bg-white/[0.03] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-white/40">
              Agent · {incident.agentProvider}
            </span>
          ) : null}
        </div>

        <p className="mt-4 text-sm leading-6 text-white/65">{incident.summary}</p>

        {incident.evidence.length > 0 ? (
          <ul className="mt-4 grid gap-2">
            {incident.evidence.map((item, index) => (
              <li
                key={`${incident.id}-evidence-${index}`}
                className="flex items-start gap-2.5 text-xs leading-5 text-white/45"
              >
                <span className="mt-2 size-1 shrink-0 rounded-full bg-[#9ff06b]/70" />
                {item}
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="space-y-2.5 p-4 sm:p-5">
        {actions.length > 0 ? (
          actions.map((action) => (
            <ActionRow
              key={action.id}
              action={action}
              busyAction={busyAction}
              onDecide={onDecide}
            />
          ))
        ) : (
          <div className="rounded-xl border border-dashed border-white/10 px-4 py-3 text-xs leading-5 text-white/40">
            No automatic action was proposed. This incident stays visible for
            admin review.
          </div>
        )}
      </div>
    </article>
  );
}

export function Dashboard({
  initialState,
  adminEmail,
}: {
  initialState: WatchrState;
  adminEmail: string;
}) {
  const router = useRouter();
  const [state, setState] = useState(initialState);
  const [busyScenario, setBusyScenario] = useState<Scenario | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/state", { cache: "no-store" });
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      if (!response.ok) return;
      const nextState = (await response.json()) as WatchrState;
      setState(nextState);
    } catch {
      // Polling will retry; keep the last good state on screen.
    }
  }, [router]);

  const scheduleRefresh = useCallback(() => {
    if (refreshTimer.current) clearTimeout(refreshTimer.current);
    refreshTimer.current = setTimeout(() => void refresh(), 250);
  }, [refresh]);

  useEffect(() => {
    const interval = setInterval(() => void refresh(), 2500);
    return () => clearInterval(interval);
  }, [refresh]);

  useEffect(() => {
    if (state.mode !== "supabase") return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const channel = supabase.channel("watchr-live");
    for (const table of [
      "security_events",
      "incidents",
      "proposed_actions",
      "audit_logs",
    ]) {
      channel.on(
        "postgres_changes",
        { event: "*", schema: "public", table },
        () => scheduleRefresh(),
      );
    }
    channel.subscribe();

    return () => {
      if (refreshTimer.current) clearTimeout(refreshTimer.current);
      void supabase.removeChannel(channel);
    };
  }, [scheduleRefresh, state.mode]);

  async function runScenario(scenario: Scenario) {
    setBusyScenario(scenario);
    setError(null);
    try {
      const response = await fetch("/api/demo", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ scenario }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Scenario failed");
      await refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Scenario failed");
    } finally {
      setBusyScenario(null);
    }
  }

  async function decideAction(actionId: string, decision: "approve" | "stop") {
    setBusyAction(`${actionId}:${decision}`);
    setError(null);
    try {
      const response = await fetch(`/api/actions/${actionId}/decision`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Decision failed");
      await refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Decision failed");
    } finally {
      setBusyAction(null);
    }
  }

  const demoDisabled = busyScenario !== null;
  const incidents = state.incidents;
  const events = state.events.slice(0, 9);
  const auditLogs = state.auditLogs.slice(0, 16);

  return (
    <div className="min-h-screen bg-[#050a08] text-[#e8f0ec]">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_8%_0%,rgba(159,240,107,0.09),transparent_28%),radial-gradient(circle_at_95%_8%,rgba(56,189,248,0.05),transparent_24%)]" />

      <header className="sticky top-0 z-30 border-b border-white/7 bg-[#050a08]/88 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1500px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid size-9 shrink-0 place-items-center rounded-xl border border-[#9ff06b]/25 bg-[#9ff06b]/10 text-[#b8ff88]">
              <Radar className="size-4.5" aria-hidden />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold tracking-[-0.02em] text-white">
                Watchr AI
              </p>
              <p className="truncate font-mono text-[10px] uppercase tracking-[0.15em] text-white/35">
                {state.org.name}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] sm:inline-flex ${
                state.mode === "supabase"
                  ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-200"
                  : "border-amber-300/25 bg-amber-300/10 text-amber-100"
              }`}
            >
              <span
                className={`size-1.5 rounded-full ${
                  state.mode === "supabase" ? "bg-emerald-300" : "bg-amber-200"
                }`}
              />
              {state.mode === "supabase" ? "Live · Supabase" : "Local demo · memory"}
            </span>
            <span className="hidden max-w-48 truncate text-xs text-white/40 md:block">
              {adminEmail}
            </span>
            {state.mode === "supabase" ? (
              <form action={signOutAction}>
                <button
                  type="submit"
                  className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-white/55 transition hover:border-white/20 hover:text-white"
                >
                  Sign out
                </button>
              </form>
            ) : null}
          </div>
        </div>
      </header>

      <main className="relative mx-auto max-w-[1500px] space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <section className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div>
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-[#9ff06b]">
              <span className="size-1.5 animate-pulse rounded-full bg-[#9ff06b]" />
              Security operations · live
            </div>
            <h1 className="mt-2.5 text-3xl font-semibold tracking-[-0.04em] text-white sm:text-4xl">
              Watchr control room
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-white/50">
              Observe events as they arrive. Watchr explains the risk, pauses
              actions that need a human, and records every decision.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void runScenario("normal")}
              disabled={demoDisabled}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 text-xs font-medium text-white/65 transition hover:border-white/20 hover:bg-white/[0.06] hover:text-white disabled:opacity-45"
            >
              <Activity className="size-3.5" aria-hidden />
              Normal traffic
            </button>
            <button
              type="button"
              onClick={() => void runScenario("attack")}
              disabled={demoDisabled}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#9ff06b] px-3.5 text-xs font-semibold text-[#07100d] transition hover:bg-[#b8ff88] disabled:opacity-45"
            >
              {busyScenario === "attack" ? (
                <RefreshCw className="size-3.5 animate-spin" aria-hidden />
              ) : (
                <Play className="size-3.5 fill-current" aria-hidden />
              )}
              Run attack replay
            </button>
            <button
              type="button"
              onClick={() => void runScenario("phishing")}
              disabled={demoDisabled}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 text-xs font-medium text-white/65 transition hover:border-white/20 hover:bg-white/[0.06] hover:text-white disabled:opacity-45"
            >
              <Link2 className="size-3.5" aria-hidden />
              Test phishing link
            </button>
            <button
              type="button"
              onClick={() => void runScenario("injection")}
              disabled={demoDisabled}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-amber-300/20 bg-amber-300/[0.06] px-3 text-xs font-medium text-amber-100/80 transition hover:bg-amber-300/10 hover:text-amber-100 disabled:opacity-45"
            >
              <Terminal className="size-3.5" aria-hidden />
              Try prompt injection
            </button>
            <button
              type="button"
              onClick={() => void runScenario("reset")}
              disabled={demoDisabled}
              aria-label="Reset demo"
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-transparent px-2.5 text-xs text-white/35 transition hover:bg-white/[0.04] hover:text-white/70 disabled:opacity-45"
            >
              {busyScenario === "reset" ? (
                <RefreshCw className="size-3.5 animate-spin" aria-hidden />
              ) : (
                <RotateCcw className="size-3.5" aria-hidden />
              )}
              Reset
            </button>
          </div>
        </section>

        {error ? (
          <div
            role="alert"
            className="flex items-center justify-between gap-4 rounded-2xl border border-red-300/25 bg-red-300/[0.07] px-4 py-3 text-sm text-red-100"
          >
            <span className="flex items-center gap-2">
              <XCircle className="size-4 shrink-0" aria-hidden />
              {error}
            </span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="text-red-100/60 transition hover:text-red-100"
              aria-label="Dismiss error"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>
        ) : null}

        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            {
              label: "Events watched",
              value: state.stats.totalEvents,
              icon: Activity,
              tone: "text-sky-300",
            },
            {
              label: "Open incidents",
              value: state.stats.openIncidents,
              icon: ShieldAlert,
              tone: "text-red-300",
            },
            {
              label: "Auto-contained",
              value: state.stats.autoActions,
              icon: Zap,
              tone: "text-emerald-300",
            },
            {
              label: "Awaiting admin",
              value: state.stats.pendingApprovals,
              icon: UserCheck,
              tone:
                state.stats.pendingApprovals > 0
                  ? "text-amber-200"
                  : "text-white/35",
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-white/8 bg-[#0a1410]/75 p-4"
            >
              <div className="flex items-center justify-between gap-3">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/38">
                  {stat.label}
                </p>
                <stat.icon className={`size-4 ${stat.tone}`} aria-hidden />
              </div>
              <p className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-white">
                {stat.value}
              </p>
            </div>
          ))}
        </section>

        <section className="grid gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(330px,0.85fr)]">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold tracking-[-0.02em] text-white">
                  Incidents & guarded actions
                </h2>
                <p className="mt-0.5 text-xs text-white/38">
                  Every proposed action is checked before it can run.
                </p>
              </div>
              <span className="rounded-lg border border-white/8 bg-white/[0.025] px-2.5 py-1 font-mono text-[10px] text-white/40">
                {incidents.length} incident{incidents.length === 1 ? "" : "s"}
              </span>
            </div>

            {incidents.length === 0 ? (
              <div className="grid min-h-72 place-items-center rounded-2xl border border-dashed border-white/10 bg-[#08110e]/55 p-8 text-center">
                <div className="max-w-md space-y-3">
                  <div className="mx-auto grid size-12 place-items-center rounded-2xl border border-white/8 bg-white/[0.03] text-white/35">
                    <ShieldCheck className="size-5" aria-hidden />
                  </div>
                  <h3 className="text-base font-medium text-white/80">
                    No active incidents
                  </h3>
                  <p className="text-sm leading-6 text-white/40">
                    Run normal traffic to see Watchr stay quiet, or run the
                    attack replay to watch the guard contain a live incident.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {incidents.map((incident) => (
                  <IncidentCard
                    key={incident.id}
                    incident={incident}
                    actions={state.actions.filter(
                      (action) => action.incidentId === incident.id,
                    )}
                    busyAction={busyAction}
                    onDecide={decideAction}
                  />
                ))}
              </div>
            )}
          </div>

          <aside className="space-y-4">
            <div className="rounded-2xl border border-white/8 bg-[#0a1410]/80">
              <div className="flex items-center justify-between gap-3 border-b border-white/7 px-4 py-3.5">
                <div className="flex items-center gap-2">
                  <Activity className="size-4 text-[#9ff06b]" aria-hidden />
                  <h2 className="text-sm font-semibold text-white">Live event feed</h2>
                </div>
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-white/30">
                  {state.events.length} total
                </span>
              </div>
              {events.length === 0 ? (
                <div className="px-4 py-8 text-center text-sm leading-6 text-white/35">
                  Waiting for events. Use the demo controls or send a real event
                  to <code className="text-[#b8ff88]">/api/events</code>.
                </div>
              ) : (
                <ul className="divide-y divide-white/5">
                  {events.map((event) => (
                    <li key={event.id} className="flex gap-3 px-4 py-3">
                      <div className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg border border-white/8 bg-white/[0.025]">
                        <EventIcon event={event} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-3">
                          <p className="font-mono text-[11px] font-medium text-white/75">
                            {humanize(event.eventType)}
                          </p>
                          <time className="shrink-0 font-mono text-[10px] text-white/25">
                            {formatTime(event.occurredAt)}
                          </time>
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs leading-5 text-white/42">
                          {event.message ??
                            [event.actor, event.ip, event.target]
                              .filter(Boolean)
                              .join(" · ")}
                        </p>
                        <p className="mt-1 truncate font-mono text-[10px] text-white/25">
                          {event.source}
                          {event.actor ? ` · ${event.actor}` : ""}
                          {event.ip ? ` · ${event.ip}` : ""}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl border border-white/8 bg-[#0a1410]/80">
              <div className="flex items-center justify-between gap-3 border-b border-white/7 px-4 py-3.5">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="size-4 text-[#9ff06b]" aria-hidden />
                  <h2 className="text-sm font-semibold text-white">Never block list</h2>
                </div>
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-white/30">
                  Trusted targets
                </span>
              </div>
              <ul className="divide-y divide-white/5">
                {state.trustedTargets.map((target) => (
                  <li
                    key={target.id}
                    className="flex items-center justify-between gap-3 px-4 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-mono text-xs text-white/70">
                        {target.value}
                      </p>
                      <p className="truncate text-[11px] text-white/30">{target.label}</p>
                    </div>
                    <span className="shrink-0 rounded-md border border-white/8 bg-white/[0.025] px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em] text-white/35">
                      {target.kind}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </section>

        <section className="grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(300px,0.75fr)]">
          <div className="rounded-2xl border border-white/8 bg-[#0a1410]/80">
            <div className="flex items-center justify-between gap-3 border-b border-white/7 px-5 py-4">
              <div className="flex items-center gap-2">
                <ListChecks className="size-4 text-[#9ff06b]" aria-hidden />
                <h2 className="text-sm font-semibold text-white">Audit trail</h2>
              </div>
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-white/30">
                Who did what, when, and why
              </span>
            </div>
            {auditLogs.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-white/35">
                Audit entries appear as Watchr detects, decides, and acts.
              </div>
            ) : (
              <ol className="divide-y divide-white/5">
                {auditLogs.map((log) => (
                  <li key={log.id} className="flex items-start gap-3 px-5 py-3">
                    <div className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg border border-white/8 bg-white/[0.025]">
                      <AuditIcon log={log} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-medium text-white/70">{log.actor}</p>
                        <time className="font-mono text-[10px] text-white/25">
                          {formatTime(log.createdAt)} UTC
                        </time>
                      </div>
                      <p className="mt-1 text-xs leading-5 text-white/42">{log.message}</p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>

          <div className="rounded-2xl border border-white/8 bg-[#0a1410]/80">
            <div className="flex items-center gap-2 border-b border-white/7 px-5 py-4">
              <Server className="size-4 text-[#9ff06b]" aria-hidden />
              <h2 className="text-sm font-semibold text-white">Connectors</h2>
            </div>
            <div className="space-y-2.5 p-4">
              {state.connectors.length === 0 ? (
                <p className="px-1 py-4 text-sm text-white/35">No connector has sent events yet.</p>
              ) : (
                state.connectors.map((connector) => (
                  <div
                    key={connector.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/7 bg-black/15 px-3.5 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-mono text-xs text-white/70">
                        {connector.name}
                      </p>
                      <p className="mt-0.5 text-[11px] text-white/30">
                        {connector.sourceType} · last seen{" "}
                        {connector.lastSeenAt ? formatTime(connector.lastSeenAt) : "never"}
                      </p>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-400/20 bg-emerald-400/8 px-2 py-1 font-mono text-[9px] uppercase tracking-[0.12em] text-emerald-200">
                      <span className="size-1.5 rounded-full bg-emerald-300" />
                      {connector.status}
                    </span>
                  </div>
                ))
              )}
              <div className="flex items-start gap-2.5 rounded-xl border border-white/7 bg-black/15 px-3.5 py-3 text-xs leading-5 text-white/38">
                <Globe2 className="mt-0.5 size-3.5 shrink-0 text-[#9ff06b]" aria-hidden />
                Real connectors post events to the authenticated
                <code className="mx-1 text-[#b8ff88]">/api/events</code>
                endpoint. The demo replay uses the same path.
              </div>
            </div>
          </div>
        </section>

        <footer className="flex flex-col items-start justify-between gap-2 border-t border-white/6 pt-5 text-xs text-white/28 sm:flex-row sm:items-center">
          <p>Watchr AI · Nexus-powered security agent</p>
          <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em]">
            <ShieldCheck className="size-3.5 text-[#9ff06b]" aria-hidden />
            Every action passes through the Action Guard
          </p>
        </footer>
      </main>
    </div>
  );
}
