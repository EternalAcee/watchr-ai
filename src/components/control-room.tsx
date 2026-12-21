"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Ban,
  Bot,
  Check,
  CheckCircle2,
  ChevronRight,
  Code2,
  Download,
  FileDown,
  KeyRound,
  Link2,
  ListChecks,
  Loader2,
  LockKeyhole,
  LogIn,
  Menu,
  Play,
  RotateCcw,
  Server,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Trash2,
  UserPlus,
  UserCheck,
  Users,
  X,
  XCircle,
  Zap,
} from "lucide-react";
import { WatchrMark } from "@/components/watchr-logo";
import { signOutAction } from "@/app/login/actions";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { ConnectMethod } from "@/lib/watchr/connect-flow";
import type { ProviderId } from "@/lib/watchr/providers/types";
import { WatchrAutomaticConnect } from "./watchr-automatic-connect";
import { WatchrConnectMethod } from "./watchr-connect-method";
import {
  allWatchPreferences,
  industryOptions,
  jobRoleOptions,
  watchCategoryGroups,
  type AccessLevel,
  type Connector,
  type ConnectorMode,
  type EventType,
  type ProposedAction,
  type StoredEvent,
  type WatchPreferences,
  type WatchrState,
} from "@/lib/watchr/types";

export type Section =
  | "overview"
  | "events"
  | "incidents"
  | "approvals"
  | "audit"
  | "connectors"
  | "safe-list"
  | "settings";

export interface ControlRoomSession {
  email: string;
  displayName: string;
  accessLevel: AccessLevel;
  jobRole: string;
  orgName: string;
  industry: string;
}

const navItems: Array<{
  id: Section;
  label: string;
  href: string;
  icon: typeof Activity;
}> = [
  { id: "overview", label: "Overview", href: "/admin", icon: Activity },
  { id: "events", label: "Live Events", href: "/admin/events", icon: ListChecks },
  { id: "incidents", label: "Incidents", href: "/admin/incidents", icon: ShieldAlert },
  { id: "approvals", label: "Approvals", href: "/admin/approvals", icon: UserCheck },
  { id: "audit", label: "Audit Trail", href: "/admin/audit", icon: KeyRound },
  { id: "connectors", label: "Connectors", href: "/admin/connectors", icon: Server },
  { id: "safe-list", label: "Safe List", href: "/admin/safe-list", icon: ShieldCheck },
  { id: "settings", label: "Settings", href: "/admin/settings", icon: Settings },
];

function formatTime(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toISOString().slice(11, 19);
}

function humanize(value: string): string {
  return value.replace(/_/g, " ").replace(/\b\w/g, (character) => character.toUpperCase());
}

function incidentTone(status: string): string {
  if (status === "contained") return "border-emerald-400/25 bg-emerald-400/10 text-emerald-200";
  if (status === "needs_review") return "border-amber-300/25 bg-amber-300/10 text-amber-100";
  if (status === "resolved") return "border-white/15 bg-white/5 text-white/55";
  return "border-sky-300/25 bg-sky-300/10 text-sky-100";
}

function actionTone(status: string): string {
  if (status === "auto_executed" || status === "approved") {
    return "border-emerald-400/25 bg-emerald-400/10 text-emerald-200";
  }
  if (status === "pending") return "border-amber-300/25 bg-amber-300/10 text-amber-100";
  if (status === "denied" || status === "failed") {
    return "border-red-400/25 bg-red-400/10 text-red-200";
  }
  return "border-white/15 bg-white/5 text-white/55";
}

function deliveryLabel(action: ProposedAction): string {
  if (action.deliveryStatus === "delivered") return "Delivered to connector";
  if (action.deliveryStatus === "queued") return "Queued for connector";
  if (action.deliveryStatus === "failed") return "Delivery failed";
  if (action.deliveryStatus === "simulated") return "Simulated mode";
  return "Not queued";
}

function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

function downloadCsv(filename: string, headers: string[], rows: unknown[][]) {
  const csv = [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
  const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function EventTypeIcon({ event }: { event: StoredEvent }) {
  const className = "size-4";
  if (event.eventType === "login_failed") return <LogIn className={`${className} text-red-300`} aria-hidden />;
  if (event.eventType === "login_succeeded") return <LogIn className={`${className} text-emerald-300`} aria-hidden />;
  if (event.eventType === "file_download") return <FileDown className={`${className} text-sky-300`} aria-hidden />;
  if (event.eventType === "link_clicked") return <Link2 className={`${className} text-amber-200`} aria-hidden />;
  if (event.eventType === "firewall_event") return <ShieldCheck className={`${className} text-emerald-300`} aria-hidden />;
  return <Terminal className={`${className} text-white/55`} aria-hidden />;
}

function useLiveState(initialState: WatchrState, endpoint = "/api/state") {
  const router = useRouter();
  const [state, setState] = useState(initialState);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch(endpoint, { cache: "no-store" });
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      if (!response.ok) return;
      setState((await response.json()) as WatchrState);
    } catch {
      // Keep the last good state; polling retries.
    }
  }, [endpoint, router]);

  const schedule = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void refresh(), 250);
  }, [refresh]);

  useEffect(() => {
    const interval = setInterval(() => void refresh(), 3000);
    return () => clearInterval(interval);
  }, [refresh]);

  useEffect(() => {
    if (state.mode !== "supabase" || endpoint !== "/api/state") return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    const channel = supabase.channel("watchr-control-room");
    for (const table of ["security_events", "incidents", "proposed_actions", "audit_logs", "connectors"]) {
      channel.on("postgres_changes", { event: "*", schema: "public", table }, () => schedule());
    }
    channel.subscribe();
    return () => {
      if (timer.current) clearTimeout(timer.current);
      void supabase.removeChannel(channel);
    };
  }, [endpoint, schedule, state.mode]);

  return { state, setState, refresh };
}

function Sidebar({
  section,
  orgName,
  session,
}: {
  section: Section;
  orgName: string;
  session: ControlRoomSession;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [mobileOpen]);
  const links = (
    <>
      {navItems.map((item) => {
        const active = section === item.id;
        return (
          <Link
            key={item.id}
            href={item.href}
            onClick={() => setMobileOpen(false)}
            className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm transition ${
              active
                ? "bg-[#9ff06b]/10 text-[#b8ff88]"
                : "text-white/48 hover:bg-white/[0.035] hover:text-white/80"
            }`}
          >
            <item.icon className="size-4" aria-hidden />
            {item.label}
          </Link>
        );
      })}
    </>
  );

  return (
    <>
      <aside className="hidden w-60 shrink-0 flex-col border-r border-white/7 bg-[#07100d]/80 lg:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-white/7 px-4">
          <span className="grid size-9 place-items-center rounded-xl border border-[#9ff06b]/25 bg-[#9ff06b]/10 text-[#b8ff88]">
            <WatchrMark height={16} />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white">Watchr AI</p>
            <p className="truncate font-mono text-[9px] uppercase tracking-[0.13em] text-white/35">
              {orgName}
            </p>
          </div>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto p-3">{links}</nav>
        <div className="border-t border-white/7 p-3">
          <p className="px-3 pb-2 font-mono text-[9px] uppercase tracking-[0.16em] text-white/25">
            Sandbox
          </p>
          <Link
            href="/admin/demo"
            className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-white/40 transition hover:bg-white/[0.035] hover:text-white/75"
          >
            <Play className="size-4" aria-hidden />
            Demo Lab
          </Link>
          <div className="mt-3 rounded-xl border border-white/7 bg-black/15 px-3 py-2.5">
            <p className="truncate text-xs text-white/65">{session.displayName}</p>
            <p className="truncate text-[10px] text-white/30">{session.jobRole}</p>
          </div>
        </div>
      </aside>

      <div className="w-full min-w-0 border-b border-white/7 bg-[#07100d]/95 px-4 py-3 lg:hidden">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" onClick={() => setMobileOpen(true)} aria-label="Open navigation" className="grid size-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.03] text-white/65 hover:text-white">
              <Menu className="size-4" aria-hidden />
            </button>
            <div className="flex min-w-0 items-center gap-2">
              <WatchrMark height={14} />
              <span className="truncate text-sm font-semibold text-white">{orgName}</span>
            </div>
          </div>
          <form action={signOutAction}>
            <button type="submit" className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[11px] text-white/55 hover:text-white">Sign out</button>
          </form>
        </div>
      </div>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" aria-label="Close navigation" onClick={() => setMobileOpen(false)} className="absolute inset-0 bg-black/65 backdrop-blur-sm" />
          <aside className="relative flex h-full w-72 max-w-[82vw] flex-col border-r border-white/10 bg-[#07100d] shadow-[20px_0_60px_rgba(0,0,0,0.55)]">
            <div className="flex h-16 items-center justify-between gap-3 border-b border-white/7 px-4">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="grid size-9 place-items-center rounded-xl border border-[#9ff06b]/25 bg-[#9ff06b]/10 text-[#b8ff88]"><WatchrMark height={16} /></span>
                <div className="min-w-0"><p className="text-sm font-semibold text-white">Watchr AI</p><p className="truncate font-mono text-[9px] uppercase tracking-[0.13em] text-white/35">{orgName}</p></div>
              </div>
              <button type="button" onClick={() => setMobileOpen(false)} aria-label="Close navigation" className="rounded-lg p-1.5 text-white/45 hover:bg-white/[0.05] hover:text-white"><X className="size-4" aria-hidden /></button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto p-3">{links}</nav>
            <div className="border-t border-white/7 p-3">
              <p className="px-3 pb-2 font-mono text-[9px] uppercase tracking-[0.16em] text-white/25">Sandbox</p>
              <Link href="/admin/demo" onClick={() => setMobileOpen(false)} className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-white/40 transition hover:bg-white/[0.035] hover:text-white/75"><Play className="size-4" aria-hidden />Demo Lab</Link>
              <div className="mt-3 rounded-xl border border-white/7 bg-black/15 px-3 py-2.5"><p className="truncate text-xs text-white/65">{session.displayName}</p><p className="truncate text-[10px] text-white/30">{session.jobRole}</p></div>
            </div>
          </aside>
        </div>
      ) : null}
    </>
  );
}

function PageHeading({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
      <h1 className="text-3xl font-semibold tracking-[-0.04em] text-white">{title}</h1>
      {action}
    </div>
  );
}

function StatCard({ label, value, icon: Icon, tone }: { label: string; value: number; icon: typeof Activity; tone: string }) {
  return (
    <div className="rounded-2xl border border-white/8 bg-[#0a1410]/75 p-3.5 sm:p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-white/38 sm:text-[10px] sm:tracking-[0.16em]">{label}</p>
        <Icon className={`size-4 ${tone}`} aria-hidden />
      </div>
      <p className="mt-3 text-2xl font-semibold tracking-[-0.04em] text-white sm:text-3xl">{value}</p>
    </div>
  );
}

function ActionCard({
  action,
  onDecide,
  busy,
}: {
  action: ProposedAction;
  onDecide?: (id: string, decision: "approve" | "stop") => Promise<void>;
  busy?: string | null;
}) {
  const pending = action.status === "pending";
  return (
    <div className={`rounded-2xl border p-4 ${pending ? "border-amber-300/25 bg-amber-300/[0.055]" : "border-white/8 bg-black/15"}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <div className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border ${pending ? "border-amber-300/25 bg-amber-300/10 text-amber-100" : "border-white/10 bg-white/5 text-white/55"}`}>
            {action.actionType === "block_ip" || action.actionType === "block_domain" ? <Ban className="size-4" aria-hidden /> : action.actionType === "lock_account" ? <LockKeyhole className="size-4" aria-hidden /> : <ShieldAlert className="size-4" aria-hidden />}
          </div>
          <div className="min-w-0">
            <p className="font-mono text-xs font-medium text-white">
              {humanize(action.actionType)} <span className="mx-1.5 text-white/25">→</span>
              <span className="break-all text-[#b8ff88]">{action.target}</span>
            </p>
            <p className="mt-1.5 text-sm leading-6 text-white/55">{action.rationale}</p>
          </div>
        </div>
        <span className={`shrink-0 rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] ${actionTone(action.status)}`}>
          {humanize(action.status)}
        </span>
      </div>
      <div className="mt-3 flex items-start gap-2 rounded-xl border border-white/7 bg-black/20 px-3 py-2.5 text-xs leading-5 text-white/45">
        <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-[#9ff06b]" aria-hidden />
        <span>{action.guardReason}</span>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px] text-white/32">
        <span className="rounded-md border border-white/8 px-2 py-0.5 font-mono uppercase tracking-[0.1em]">{deliveryLabel(action)}</span>
        {action.decidedBy ? <span>Decided by {action.decidedBy}</span> : null}
      </div>
      {pending && onDecide ? (
        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <button type="button" onClick={() => void onDecide(action.id, "approve")} disabled={Boolean(busy)} className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#9ff06b] px-3.5 text-xs font-semibold text-[#07100d] hover:bg-[#b8ff88] disabled:opacity-50">
            {busy === `${action.id}:approve` ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Check className="size-3.5" aria-hidden />}
            Allow action
          </button>
          <button type="button" onClick={() => void onDecide(action.id, "stop")} disabled={Boolean(busy)} className="inline-flex h-9 items-center gap-2 rounded-lg border border-red-300/25 bg-red-300/[0.07] px-3.5 text-xs font-semibold text-red-100 hover:bg-red-300/15 disabled:opacity-50">
            {busy === `${action.id}:stop` ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <X className="size-3.5" aria-hidden />}
            Stop
          </button>
          <span className="text-xs text-amber-100/60">Waiting for your decision</span>
        </div>
      ) : null}
    </div>
  );
}

function IncidentCard({ incident, actions, onDecide, busy }: { incident: WatchrState["incidents"][number]; actions: ProposedAction[]; onDecide?: (id: string, decision: "approve" | "stop") => Promise<void>; busy?: string | null }) {
  const high = incident.riskLevel === "high";
  return (
    <article className={`overflow-hidden rounded-2xl border bg-[#0a1410]/80 ${high ? "border-red-300/18" : "border-amber-300/18"}`}>
      <div className="border-b border-white/7 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3.5">
            <div className={`grid size-10 shrink-0 place-items-center rounded-xl border ${high ? "border-red-300/25 bg-red-300/10 text-red-200" : "border-amber-300/25 bg-amber-300/10 text-amber-100"}`}>
              {high ? <ShieldAlert className="size-5" aria-hidden /> : <AlertTriangle className="size-5" aria-hidden />}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.13em] ${high ? "border-red-300/25 bg-red-300/10 text-red-200" : "border-amber-300/25 bg-amber-300/10 text-amber-100"}`}>{incident.riskLevel} risk</span>
                <span className={`rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.13em] ${incidentTone(incident.status)}`}>{humanize(incident.status)}</span>
                <span className="font-mono text-[10px] text-white/30">{Math.round(incident.confidence * 100)}% confidence · {formatTime(incident.createdAt)} UTC</span>
              </div>
              <h3 className="mt-2 text-lg font-semibold tracking-[-0.02em] text-white">{incident.title}</h3>
            </div>
          </div>
          {incident.agentProvider ? <span className="rounded-lg border border-white/8 bg-white/[0.03] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-white/40">Agent · {incident.agentProvider}</span> : null}
        </div>
        <p className="mt-4 text-sm leading-6 text-white/65">{incident.summary}</p>
        {incident.evidence.length ? (
          <ul className="mt-4 grid gap-2">
            {incident.evidence.map((item, index) => (
              <li key={`${incident.id}-${index}`} className="flex items-start gap-2.5 text-xs leading-5 text-white/45">
                <span className="mt-2 size-1 shrink-0 rounded-full bg-[#9ff06b]/70" />
                {item}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <div className="space-y-2.5 p-4 sm:p-5">
        {actions.length ? actions.map((action) => <ActionCard key={action.id} action={action} onDecide={onDecide} busy={busy} />) : <div className="rounded-xl border border-dashed border-white/10 px-4 py-3 text-xs leading-5 text-white/40">No automatic action was proposed. This incident stays visible for admin review.</div>}
      </div>
    </article>
  );
}

function EventRows({ events, emptyMessage = "No events yet. Connect a source in Connectors." }: { events: StoredEvent[]; emptyMessage?: string }) {
  if (!events.length) return <div className="px-4 py-10 text-center text-sm text-white/35">{emptyMessage}</div>;
  return (
    <ul className="divide-y divide-white/5">
      {events.map((event) => (
        <li key={event.id} className="flex gap-3 px-4 py-3">
          <div className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg border border-white/8 bg-white/[0.025]"><EventTypeIcon event={event} /></div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-3">
              <p className="font-mono text-[11px] font-medium text-white/75">{humanize(event.eventType)}</p>
              <time className="shrink-0 font-mono text-[10px] text-white/25">{formatTime(event.occurredAt)} UTC</time>
            </div>
            <p className="mt-1 text-xs leading-5 text-white/45">{event.message ?? [event.actor, event.ip, event.target].filter(Boolean).join(" · ")}</p>
            <p className="mt-1 truncate font-mono text-[10px] text-white/25">{[event.connector, event.actor, event.ip].filter(Boolean).join(" · ")}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

function AuditRows({ logs }: { logs: WatchrState["auditLogs"] }) {
  if (!logs.length) return <div className="px-5 py-10 text-center text-sm text-white/35">Audit entries appear as Watchr detects, decides, and acts.</div>;
  return (
    <ol className="divide-y divide-white/5">
      {logs.map((log) => (
        <li key={log.id} className="flex items-start gap-3 px-5 py-3">
          <div className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg border border-white/8 bg-white/[0.025]">
            {log.eventType.includes("denied") || log.eventType === "admin.stopped" ? <Ban className="size-3.5 text-red-300" aria-hidden /> : log.eventType.includes("allow") || log.eventType === "admin.approved" || log.eventType === "incident.updated" ? <CheckCircle2 className="size-3.5 text-emerald-300" aria-hidden /> : <Activity className="size-3.5 text-sky-300" aria-hidden />}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-white/70">{log.actor}</p>
              <time className="font-mono text-[10px] text-white/25">{formatTime(log.createdAt)} UTC</time>
            </div>
            <p className="mt-1 text-xs leading-5 text-white/42">{log.message}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

function WatchSelector({ value, onChange }: { value: WatchPreferences; onChange: (next: WatchPreferences) => void }) {
  const all = Object.values(value).every(Boolean);
  return (
    <div className="space-y-2.5">
      <button type="button" onClick={() => onChange(allWatchPreferences(!all))} className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs ${all ? "border-[#9ff06b]/30 bg-[#9ff06b]/[0.06] text-white" : "border-white/10 bg-black/15 text-white/60"}`}>
        <span><strong>Select all</strong> — recommended</span>
        <span className={`grid size-5 place-items-center rounded border ${all ? "border-[#9ff06b] bg-[#9ff06b] text-[#07100d]" : "border-white/20"}`}>{all ? <Check className="size-3.5" aria-hidden /> : null}</span>
      </button>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {watchCategoryGroups.map((group) => {
          const selected = group.types.every((type) => value[type]);
          return (
            <button key={group.id} type="button" onClick={() => { const next = !selected; onChange({ ...value, ...Object.fromEntries(group.types.map((type) => [type, next])) } as WatchPreferences); }} className={`rounded-xl border p-3 text-left ${selected ? "border-[#9ff06b]/25 bg-[#9ff06b]/[0.045]" : "border-white/8 bg-black/15"}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-white/80">{group.title}</span>
                <span className={`grid size-4 place-items-center rounded border ${selected ? "border-[#9ff06b] bg-[#9ff06b] text-[#07100d]" : "border-white/15"}`}>{selected ? <Check className="size-3" aria-hidden /> : null}</span>
              </div>
              <p className="mt-1 text-[10px] leading-4 text-white/35">{group.description}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ConnectorsView({ state, refresh, canManage, configuredProviders }: { state: WatchrState; refresh: () => Promise<void>; canManage: boolean; configuredProviders: ProviderId[] }) {
  const [name, setName] = useState("My app");
  const [method, setMethod] = useState<ConnectMethod | null>(null);
  const [created, setCreated] = useState<{ id: string; name: string; pairingCode: string; pairingExpiresAt: string } | null>(null);
  const [busyMethod, setBusyMethod] = useState<ConnectMethod | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const connectedConnector = created
    ? state.connectors.find(
        (item) =>
          item.id === created.id && (item.status === "connected" || Boolean(item.pairedAt)),
      )
    : null;
  const displayMessage = connectedConnector
    ? `${connectedConnector.name} connected. Watchr is now monitoring it.`
    : message;

  async function createConnector(selected: ConnectMethod) {
    setBusyMethod(selected);
    setMessage(null);
    try {
      const connectorName = name.trim() || "My app";
      const mode: ConnectorMode = selected === "ai" ? "protect" : state.org.defaultMode;
      const response = await fetch("/api/connectors", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: connectorName, mode, watchPreferences: allWatchPreferences(true) }) });
      const data = (await response.json()) as { connector?: { id: string; name: string }; pairingCode?: string; pairingExpiresAt?: string; error?: string };
      if (!response.ok) throw new Error(data.error ?? "Could not create connector");
      setCreated({ id: data.connector?.id ?? "", name: data.connector?.name ?? connectorName, pairingCode: data.pairingCode ?? "", pairingExpiresAt: data.pairingExpiresAt ?? "" });
      setMethod(selected);
      await refresh();
    } catch (caught) { setMessage(caught instanceof Error ? caught.message : "Could not create connector"); } finally { setBusyMethod(null); }
  }

  async function updateConnector(id: string, patch: Record<string, unknown>) {
    setMessage(null);
    const response = await fetch(`/api/connectors/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(patch) });
    if (!response.ok) { const data = (await response.json()) as { error?: string }; setMessage(data.error ?? "Update failed"); return; }
    await refresh();
  }

  async function deleteConnector(id: string) {
    if (!window.confirm("Remove this connector? Its pairing and queued actions will stop.")) return;
    const response = await fetch(`/api/connectors/${id}`, { method: "DELETE" });
    if (response.ok) await refresh(); else setMessage("Could not remove connector");
  }

  return (
    <div className="space-y-6">
      <PageHeading title="Connectors" />
      {displayMessage ? <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-white/65">{displayMessage}</div> : null}
      {canManage ? (
        <section className="rounded-2xl border border-white/8 bg-[#0a1410]/80 p-5">
          <div className="flex items-center gap-2"><Server className="size-4 text-[#9ff06b]" aria-hidden /><h2 className="text-sm font-semibold text-white">Connect another app</h2></div>
          {!created || connectedConnector ? (
            <div className="mt-4 space-y-4">
              <div className="max-w-md"><label htmlFor="new-connector-name" className="text-xs text-white/55">Name this app</label><input id="new-connector-name" value={name} onChange={(event) => setName(event.target.value)} className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-[#07100d] px-3 text-sm text-white outline-none focus:border-[#9ff06b]/60" /></div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <section className="rounded-2xl border border-[#9ff06b]/25 bg-[#9ff06b]/[0.045] p-4">
                  <div className="flex items-center justify-between gap-3"><p className="flex items-center gap-2 text-sm font-medium text-white"><Download className="size-4 text-[#9ff06b]" aria-hidden />Connect automatically</p><span className="rounded-full border border-[#9ff06b]/20 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em] text-[#b8ff88]">Recommended</span></div>
                  <p className="mt-2 text-xs leading-5 text-white/42">Choose where your app lives and sign in.</p>
                  <button type="button" onClick={() => void createConnector("automatic")} disabled={Boolean(busyMethod) || !name.trim()} className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#9ff06b] px-4 text-xs font-semibold text-[#07100d] hover:bg-[#b8ff88] disabled:opacity-45">{busyMethod === "automatic" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Download className="size-4" aria-hidden />}Set up automatically</button>
                </section>
                <section className="rounded-2xl border border-white/8 bg-black/15 p-4">
                  <p className="flex items-center gap-2 text-sm font-medium text-white"><Bot className="size-4 text-[#9ff06b]" aria-hidden />Connect with AI</p>
                  <p className="mt-2 text-xs leading-5 text-white/42">Copy one prompt into your AI coding assistant.</p>
                  <button type="button" onClick={() => void createConnector("ai")} disabled={Boolean(busyMethod) || !name.trim()} className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#9ff06b]/25 bg-[#9ff06b]/10 px-4 text-xs font-semibold text-[#d6ffb7] hover:bg-[#9ff06b]/15 disabled:opacity-45">{busyMethod === "ai" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Bot className="size-4" aria-hidden />}Get AI prompt</button>
                </section>
              </div>
              <details className="rounded-xl border border-white/8 bg-black/10"><summary className="flex cursor-pointer list-none items-center gap-2 px-3.5 py-3 text-xs text-white/50 hover:text-white/75"><Code2 className="size-3.5" aria-hidden />Advanced setup</summary><div className="border-t border-white/6 px-3.5 py-3"><p className="mb-2.5 text-xs leading-5 text-white/38">For developers: generate a pairing code for the terminal or SDK.</p><button type="button" onClick={() => void createConnector("developer")} disabled={Boolean(busyMethod) || !name.trim()} className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/12 bg-white/[0.03] px-3 text-xs text-white/65 hover:text-white disabled:opacity-45">{busyMethod === "developer" ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Code2 className="size-3.5" aria-hidden />}Create pairing code</button></div></details>
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {method === "automatic" ? (
                <WatchrAutomaticConnect
                  connector={created}
                  baseUrl={process.env.NEXT_PUBLIC_APP_URL || "https://watchr-ai.vercel.app"}
                  configuredProviders={configuredProviders}
                  onConnected={async () => {
                    await refresh();
                    setMessage(`${created.name} connected. Watchr is now monitoring it.`);
                    setCreated(null);
                    setMethod(null);
                    setName("My app");
                  }}
                  onBack={() => { setCreated(null); setMethod(null); }}
                />
              ) : method ? (
                <WatchrConnectMethod method={method} connectorId={created.id} connectorName={created.name} pairingCode={created.pairingCode} pairingExpiresAt={created.pairingExpiresAt} baseUrl={process.env.NEXT_PUBLIC_APP_URL || "https://watchr-ai.vercel.app"} />
              ) : null}
              <button type="button" onClick={() => { setCreated(null); setMethod(null); setName("My app"); }} className="inline-flex h-9 items-center rounded-lg border border-white/10 px-3 text-xs text-white/55 hover:text-white">Add another source</button>
            </div>
          )}
        </section>
      ) : null}
      <section className="space-y-3">
        <div className="flex items-center justify-between"><h2 className="text-sm font-semibold text-white">Your connectors</h2><span className="font-mono text-[10px] text-white/30">{state.connectors.length} total</span></div>
        {!state.connectors.length ? <div className="rounded-2xl border border-dashed border-white/10 p-8 text-center text-sm text-white/35">No connectors yet. Add your first app above.</div> : state.connectors.map((connector) => <ConnectorCard key={connector.id} connector={connector} onUpdate={updateConnector} onDelete={deleteConnector} canManage={canManage} />)}
      </section>
    </div>
  );
}

function ConnectorCard({ connector, onUpdate, onDelete, canManage }: { connector: Connector; onUpdate: (id: string, patch: Record<string, unknown>) => Promise<void>; onDelete: (id: string) => Promise<void>; canManage: boolean }) {
  const [prefs, setPrefs] = useState(connector.watchPreferences);
  const [editing, setEditing] = useState(false);
  const statusStyle = connector.status === "connected" ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-200" : connector.status === "waiting" ? "border-amber-300/25 bg-amber-300/10 text-amber-100" : "border-white/15 bg-white/5 text-white/45";
  return (
    <article className="rounded-2xl border border-white/8 bg-[#0a1410]/80 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3"><div className="grid size-9 place-items-center rounded-xl border border-white/8 bg-white/[0.025] text-[#9ff06b]"><Server className="size-4" aria-hidden /></div><div><p className="text-sm font-medium text-white">{connector.name}</p><p className="mt-0.5 font-mono text-[10px] text-white/32">Last seen {connector.lastSeenAt ? `${formatTime(connector.lastSeenAt)} UTC` : "never"}</p></div></div>
        <div className="flex flex-wrap items-center gap-2"><span className={`rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] ${statusStyle}`}>{connector.status}</span><span className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-white/50">{connector.mode}</span></div>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">{watchCategoryGroups.map((group) => { const on = group.types.every((type) => connector.watchPreferences[type]); return <span key={group.id} className={`rounded-md border px-2 py-0.5 text-[10px] ${on ? "border-[#9ff06b]/18 bg-[#9ff06b]/5 text-[#b8ff88]" : "border-white/8 text-white/25"}`}>{group.title}</span>; })}</div>
      {canManage ? (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/6 pt-3">
          <button type="button" onClick={() => void onUpdate(connector.id, { mode: connector.mode === "monitor" ? "protect" : "monitor" })} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 px-2.5 text-xs text-white/60 hover:text-white">{connector.mode === "monitor" ? "Turn on Protect" : "Switch to Monitor"}</button>
          <button type="button" onClick={() => setEditing((value) => !value)} className="inline-flex h-8 items-center rounded-lg px-2.5 text-xs text-white/45 hover:text-white">{editing ? "Close watch list" : "Edit watch list"}</button>
          <button type="button" onClick={() => void onDelete(connector.id)} className="ml-auto inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs text-red-200/50 hover:text-red-200"><Trash2 className="size-3.5" aria-hidden />Remove</button>
        </div>
      ) : null}
      {editing && canManage ? <div className="mt-3 rounded-xl border border-white/8 bg-black/15 p-3"><WatchSelector value={prefs} onChange={setPrefs} /><button type="button" onClick={() => void onUpdate(connector.id, { watchPreferences: prefs }).then(() => setEditing(false))} className="mt-3 inline-flex h-8 items-center rounded-lg bg-[#9ff06b] px-3 text-xs font-semibold text-[#07100d]">Save watch list</button></div> : null}
    </article>
  );
}

function SafeListView({ state, refresh, canManage }: { state: WatchrState; refresh: () => Promise<void>; canManage: boolean }) {
  const [kind, setKind] = useState<"ip" | "domain" | "account">("ip");
  const [value, setValue] = useState("");
  const [label, setLabel] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function add() { setBusy(true); setMessage(null); try { const response = await fetch("/api/safe-list", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind, value, label }) }); const data = (await response.json()) as { error?: string }; if (!response.ok) throw new Error(data.error ?? "Could not add"); setValue(""); setLabel(""); await refresh(); } catch (caught) { setMessage(caught instanceof Error ? caught.message : "Could not add"); } finally { setBusy(false); } }
  async function remove(id: string) { const response = await fetch(`/api/safe-list/${id}`, { method: "DELETE" }); if (response.ok) await refresh(); }
  return (
    <div className="space-y-6">
      <PageHeading title="Safe List" />
      {message ? <div className="rounded-xl border border-red-300/20 bg-red-300/[0.06] px-4 py-3 text-sm text-red-100">{message}</div> : null}
      {canManage ? <section className="rounded-2xl border border-white/8 bg-[#0a1410]/80 p-5"><h2 className="text-sm font-semibold text-white">Add a protected target</h2><div className="mt-4 grid gap-3 md:grid-cols-[140px_1fr_1fr_auto]"><select value={kind} onChange={(event) => setKind(event.target.value as "ip" | "domain" | "account")} className="h-10 rounded-xl border border-white/10 bg-[#07100d] px-3 text-sm text-white"><option value="ip">IP address</option><option value="domain">Domain</option><option value="account">Account</option></select><input value={value} onChange={(event) => setValue(event.target.value)} placeholder="e.g. 203.0.113.10" className="h-10 rounded-xl border border-white/10 bg-[#07100d] px-3 text-sm text-white outline-none" /><input value={label} onChange={(event) => setLabel(event.target.value)} placeholder="Label (Office IP)" className="h-10 rounded-xl border border-white/10 bg-[#07100d] px-3 text-sm text-white outline-none" /><button type="button" onClick={() => void add()} disabled={busy || !value.trim() || !label.trim()} className="inline-flex h-10 items-center justify-center rounded-xl bg-[#9ff06b] px-4 text-sm font-semibold text-[#07100d] disabled:opacity-45">Add</button></div></section> : null}
      <section className="overflow-hidden rounded-2xl border border-white/8 bg-[#0a1410]/80"><div className="border-b border-white/7 px-5 py-4"><h2 className="text-sm font-semibold text-white">Protected targets</h2></div>{!state.trustedTargets.length ? <div className="p-8 text-center text-sm text-white/35">Nothing on the safe list yet.</div> : <ul className="divide-y divide-white/5">{state.trustedTargets.map((target) => <li key={target.id} className="flex items-center justify-between gap-4 px-5 py-3"><div><p className="font-mono text-xs text-white/75">{target.value}</p><p className="text-[11px] text-white/35">{target.label}</p></div><div className="flex items-center gap-2"><span className="rounded-md border border-white/8 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em] text-white/40">{target.kind}</span>{canManage ? <button type="button" onClick={() => void remove(target.id)} className="rounded-lg p-1.5 text-white/25 hover:bg-red-300/10 hover:text-red-200" aria-label={`Remove ${target.value}`}><Trash2 className="size-3.5" aria-hidden /></button> : null}</div></li>)}</ul>}</section>
    </div>
  );
}

function SettingsView({ state, session, refresh, canManage }: { state: WatchrState; session: ControlRoomSession; refresh: () => Promise<void>; canManage: boolean }) {
  const router = useRouter();
  const [companyName, setCompanyName] = useState(state.org.name);
  const [industry, setIndustry] = useState(state.org.industry);
  const [timezone, setTimezone] = useState(state.org.timezone);
  const [defaultMode, setDefaultMode] = useState<ConnectorMode>(state.org.defaultMode);
  const [displayName, setDisplayName] = useState(session.displayName);
  const [jobRole, setJobRole] = useState(session.jobRole);
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [inviteRole, setInviteRole] = useState("Software Developer / Engineer");
  const [inviteAccess, setInviteAccess] = useState<"admin" | "member">("member");
  const [inviteResult, setInviteResult] = useState<{ email: string; temporaryPassword: string } | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleting, setDeleting] = useState(false);

  async function saveCompany() { setBusy(true); setError(null); setMessage(null); try { const response = await fetch("/api/settings/company", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: companyName, industry, timezone, defaultMode }) }); const data = (await response.json()) as { error?: string }; if (!response.ok) throw new Error(data.error ?? "Save failed"); setMessage("Company settings saved."); await refresh(); } catch (caught) { setError(caught instanceof Error ? caught.message : "Save failed"); } finally { setBusy(false); } }
  async function saveProfile() { setBusy(true); setError(null); setMessage(null); try { const response = await fetch("/api/settings/profile", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ displayName, jobRole, ...(password ? { password } : {}) }) }); const data = (await response.json()) as { error?: string }; if (!response.ok) throw new Error(data.error ?? "Save failed"); setPassword(""); setMessage("Your profile was updated."); await refresh(); } catch (caught) { setError(caught instanceof Error ? caught.message : "Save failed"); } finally { setBusy(false); } }
  async function addTeammate() { setBusy(true); setError(null); setMessage(null); setInviteResult(null); try { const response = await fetch("/api/settings/team", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: inviteEmail, displayName: inviteName, jobRole: inviteRole, accessLevel: inviteAccess }) }); const data = (await response.json()) as { error?: string; email?: string; temporaryPassword?: string }; if (!response.ok) throw new Error(data.error ?? "Could not add teammate"); setInviteResult({ email: data.email ?? inviteEmail, temporaryPassword: data.temporaryPassword ?? "" }); setInviteEmail(""); setInviteName(""); await refresh(); } catch (caught) { setError(caught instanceof Error ? caught.message : "Could not add teammate"); } finally { setBusy(false); } }
  async function updateMember(userId: string, patch: Record<string, unknown>) { const response = await fetch(`/api/settings/team/${userId}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(patch) }); if (response.ok) await refresh(); else { const data = (await response.json()) as { error?: string }; setError(data.error ?? "Update failed"); } }
  async function removeMember(userId: string) { if (!window.confirm("Remove this teammate from the company?")) return; const response = await fetch(`/api/settings/team/${userId}`, { method: "DELETE" }); if (response.ok) await refresh(); else { const data = (await response.json()) as { error?: string }; setError(data.error ?? "Remove failed"); } }
  async function deleteWorkspace() { if (deleteConfirm !== state.org.name) { setError("Type the workspace name exactly to confirm deletion."); return; } if (!window.confirm("Delete this workspace and all of its data? This cannot be undone.")) return; setDeleting(true); setError(null); setMessage(null); try { const response = await fetch("/api/settings/workspace", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ confirmName: deleteConfirm }) }); const data = (await response.json()) as { error?: string }; if (!response.ok) throw new Error(data.error ?? "Could not delete workspace"); router.replace("/signup"); router.refresh(); } catch (caught) { setError(caught instanceof Error ? caught.message : "Could not delete workspace"); } finally { setDeleting(false); } }
  const field = "h-10 w-full rounded-xl border border-white/10 bg-[#07100d] px-3 text-sm text-white outline-none focus:border-[#9ff06b]/60";
  return (
    <div className="space-y-6">
      <PageHeading title="Settings" />
      {message ? <div className="rounded-xl border border-emerald-400/20 bg-emerald-400/[0.06] px-4 py-3 text-sm text-emerald-100">{message}</div> : null}
      {error ? <div className="rounded-xl border border-red-300/20 bg-red-300/[0.06] px-4 py-3 text-sm text-red-100">{error}</div> : null}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <section className="rounded-2xl border border-white/8 bg-[#0a1410]/80 p-5"><h2 className="text-sm font-semibold text-white">Company profile</h2><p className="mt-1 text-xs text-white/38">Used to tailor your watch categories.</p><div className="mt-4 space-y-3"><div><label htmlFor="settings-company" className="text-xs text-white/50">Company name</label><input id="settings-company" value={companyName} onChange={(event) => setCompanyName(event.target.value)} disabled={!canManage} className={`${field} mt-1`} /></div><div><label htmlFor="settings-industry" className="text-xs text-white/50">Industry / niche</label><input id="settings-industry" list="settings-industry-list" value={industry} onChange={(event) => setIndustry(event.target.value)} disabled={!canManage} className={`${field} mt-1`} /><datalist id="settings-industry-list">{industryOptions.map((item) => <option key={item} value={item} />)}</datalist></div><div className="grid grid-cols-1 gap-3 sm:grid-cols-2"><div><label htmlFor="settings-timezone" className="text-xs text-white/50">Timezone</label><select id="settings-timezone" value={timezone} onChange={(event) => setTimezone(event.target.value)} disabled={!canManage} className={`${field} mt-1`}>{["UTC", "Europe/London", "Europe/Lagos", "America/New_York", "America/Los_Angeles", "Asia/Kolkata", "Asia/Singapore"].map((zone) => <option key={zone} value={zone}>{zone}</option>)}</select></div><div><label htmlFor="settings-mode" className="text-xs text-white/50">Default response mode</label><select id="settings-mode" value={defaultMode} onChange={(event) => setDefaultMode(event.target.value as ConnectorMode)} disabled={!canManage} className={`${field} mt-1`}><option value="monitor">Monitor (safe default)</option><option value="protect">Protect (connector actions)</option></select></div></div><p className="mt-3 w-full text-xs leading-6 text-white/45">{defaultMode === "monitor" ? "Monitor records and explains events. Actions are only simulated; nothing runs on your apps." : "Protect lets approved or auto-allowed actions run through your connected apps. High-risk actions still wait for you."}</p><button type="button" onClick={() => void saveCompany()} disabled={!canManage || busy} className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-[#9ff06b] px-4 text-sm font-semibold text-[#07100d] disabled:opacity-45 sm:w-auto">Save company</button></div></section>
        <section className="rounded-2xl border border-white/8 bg-[#0a1410]/80 p-5"><h2 className="text-sm font-semibold text-white">My profile & security</h2><p className="mt-1 text-xs text-white/38">Your name, role, and password.</p><div className="mt-4 space-y-3"><div><label htmlFor="settings-name" className="text-xs text-white/50">Your name</label><input id="settings-name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} className={`${field} mt-1`} /></div><div><label htmlFor="settings-role" className="text-xs text-white/50">Your role</label><input id="settings-role" list="settings-role-list" value={jobRole} onChange={(event) => setJobRole(event.target.value)} className={`${field} mt-1`} /><datalist id="settings-role-list">{jobRoleOptions.map((item) => <option key={item} value={item} />)}</datalist></div><div><label htmlFor="settings-email" className="text-xs text-white/50">Email</label><input id="settings-email" value={session.email} disabled className={`${field} mt-1 opacity-50`} /></div><div><label htmlFor="settings-password" className="text-xs text-white/50">New password (optional)</label><input id="settings-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Leave blank to keep current" className={`${field} mt-1`} /></div><button type="button" onClick={() => void saveProfile()} disabled={busy} className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-[#9ff06b] px-4 text-sm font-semibold text-[#07100d] disabled:opacity-45 sm:w-auto">Save profile</button></div></section>
      </div>
      <section className="rounded-2xl border border-white/8 bg-[#0a1410]/80 p-5"><div className="flex items-center gap-2"><Users className="size-4 text-[#9ff06b]" aria-hidden /><h2 className="text-sm font-semibold text-white">Team & access</h2></div><p className="mt-1 text-xs text-white/38">Owners and admins manage settings. Members can view the control room and approve actions.</p><div className="mt-4 hidden overflow-x-auto md:block"><table className="w-full min-w-[620px] text-left text-xs"><thead className="font-mono text-[10px] uppercase tracking-[0.12em] text-white/30"><tr><th className="pb-2 font-normal">Member</th><th className="pb-2 font-normal">Job role</th><th className="pb-2 font-normal">Access</th><th className="pb-2 font-normal" /></tr></thead><tbody className="divide-y divide-white/5">{state.members.map((member) => <tr key={member.userId}><td className="py-3 pr-4"><p className="font-medium text-white/80">{member.displayName}{member.userId === state.members.find((item) => item.accessLevel === "owner")?.userId ? " (Owner)" : ""}</p><p className="mt-0.5 text-[10px] text-white/35">{member.email}</p></td><td className="py-3 pr-4"><select value={member.jobRole} disabled={!canManage || member.accessLevel === "owner"} onChange={(event) => void updateMember(member.userId, { jobRole: event.target.value })} className="h-8 rounded-lg border border-white/8 bg-[#07100d] px-2 text-xs text-white/65 disabled:opacity-55">{jobRoleOptions.map((role) => <option key={role} value={role}>{role}</option>)}</select></td><td className="py-3 pr-4"><select value={member.accessLevel} disabled={!canManage || member.accessLevel === "owner"} onChange={(event) => void updateMember(member.userId, { accessLevel: event.target.value })} className="h-8 rounded-lg border border-white/8 bg-[#07100d] px-2 text-xs text-white/65 disabled:opacity-55"><option value="owner">Owner</option><option value="admin">Admin</option><option value="member">Member</option></select></td><td className="py-3 text-right">{canManage && member.accessLevel !== "owner" ? <button type="button" onClick={() => void removeMember(member.userId)} className="rounded-lg p-1.5 text-white/25 hover:bg-red-300/10 hover:text-red-200" aria-label={`Remove ${member.email}`}><Trash2 className="size-3.5" aria-hidden /></button> : null}</td></tr>)}</tbody></table></div><div className="mt-4 space-y-3 md:hidden">{state.members.map((member) => <div key={member.userId} className="rounded-xl border border-white/8 bg-black/15 p-4"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="truncate text-sm font-medium text-white/85">{member.displayName}{member.userId === state.members.find((item) => item.accessLevel === "owner")?.userId ? " (Owner)" : ""}</p><p className="mt-0.5 truncate text-[11px] text-white/35">{member.email}</p></div>{canManage && member.accessLevel !== "owner" ? <button type="button" onClick={() => void removeMember(member.userId)} className="shrink-0 rounded-lg p-1.5 text-white/25 hover:bg-red-300/10 hover:text-red-200" aria-label={`Remove ${member.email}`}><Trash2 className="size-3.5" aria-hidden /></button> : null}</div><div className="mt-3 grid gap-2.5"><div><label className="text-[10px] uppercase tracking-[0.12em] text-white/30">Job role</label><select value={member.jobRole} disabled={!canManage || member.accessLevel === "owner"} onChange={(event) => void updateMember(member.userId, { jobRole: event.target.value })} className="mt-1 h-9 w-full rounded-lg border border-white/8 bg-[#07100d] px-2 text-xs text-white/70 disabled:opacity-55">{jobRoleOptions.map((role) => <option key={role} value={role}>{role}</option>)}</select></div><div><label className="text-[10px] uppercase tracking-[0.12em] text-white/30">Access</label><select value={member.accessLevel} disabled={!canManage || member.accessLevel === "owner"} onChange={(event) => void updateMember(member.userId, { accessLevel: event.target.value })} className="mt-1 h-9 w-full rounded-lg border border-white/8 bg-[#07100d] px-2 text-xs text-white/70 disabled:opacity-55"><option value="owner">Owner</option><option value="admin">Admin</option><option value="member">Member</option></select></div></div></div>)}</div>{canManage ? <div className="mt-5 rounded-xl border border-white/8 bg-black/15 p-4"><div className="flex items-center gap-2"><UserPlus className="size-4 text-[#9ff06b]" aria-hidden /><p className="text-xs font-medium text-white/75">Add a teammate</p></div><div className="mt-3 grid gap-2.5 md:grid-cols-2 xl:grid-cols-5"><input value={inviteName} onChange={(event) => setInviteName(event.target.value)} placeholder="Name" className={field} /><input value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} placeholder="Email" type="email" className={field} /><select value={inviteRole} onChange={(event) => setInviteRole(event.target.value)} className={field}>{jobRoleOptions.map((role) => <option key={role} value={role}>{role}</option>)}</select><select value={inviteAccess} onChange={(event) => setInviteAccess(event.target.value as "admin" | "member")} className={field}><option value="member">Member</option><option value="admin">Admin</option></select><button type="button" onClick={() => void addTeammate()} disabled={busy || !inviteEmail || !inviteName} className="inline-flex h-10 items-center justify-center rounded-xl bg-[#9ff06b] px-4 text-sm font-semibold text-[#07100d] disabled:opacity-45">Add</button></div>{inviteResult ? <div className="mt-3 rounded-xl border border-amber-300/20 bg-amber-300/[0.06] p-3 text-xs leading-5 text-amber-50"><strong>Share these once:</strong> {inviteResult.email} · temporary password <code className="font-mono text-white">{inviteResult.temporaryPassword}</code>. They can sign in at /login and change it in Settings.</div> : null}</div> : null}</section>
      {canManage && session.accessLevel === "owner" && state.mode === "supabase" ? <section className="rounded-2xl border border-red-400/20 bg-red-400/[0.04] p-5"><h2 className="text-sm font-semibold text-red-100">Danger zone</h2><p className="mt-1 text-xs leading-5 text-red-100/60">Delete this workspace and all of its Watchr data: events, incidents, approvals, audit trail, connectors, team access, safe list, and connected apps. This cannot be undone. You will be signed out.</p><div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"><div className="flex-1"><label htmlFor="settings-delete-confirm" className="text-xs text-red-100/70">Type <span className="font-mono text-white">{state.org.name}</span> to confirm</label><input id="settings-delete-confirm" value={deleteConfirm} onChange={(event) => setDeleteConfirm(event.target.value)} placeholder={state.org.name} className={`${field} mt-1`} /></div><button type="button" onClick={() => void deleteWorkspace()} disabled={deleting || deleteConfirm !== state.org.name} className="inline-flex h-10 items-center justify-center rounded-xl border border-red-300/25 bg-red-300/10 px-4 text-sm font-semibold text-red-100 transition hover:bg-red-300/20 disabled:cursor-not-allowed disabled:opacity-40">{deleting ? "Deleting workspace…" : "Delete workspace"}</button></div></section> : null}
    </div>
  );
}

export function ControlRoom({
  section,
  initialState,
  session,
  configuredProviders,
}: {
  section: Section;
  initialState: WatchrState;
  session: ControlRoomSession;
  configuredProviders: ProviderId[];
}) {
  const { state, refresh } = useLiveState(initialState);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const canManage = ["owner", "admin"].includes(session.accessLevel);

  async function decide(actionId: string, decision: "approve" | "stop") {
    setBusyAction(`${actionId}:${decision}`);
    setError(null);
    try {
      const response = await fetch(`/api/actions/${actionId}/decision`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ decision }) });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Decision failed");
      await refresh();
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Decision failed"); } finally { setBusyAction(null); }
  }

  const pendingActions = state.actions.filter((action) => action.status === "pending");
  const recentEvents = state.events.slice(0, 9);
  const recentIncidents = state.incidents.slice(0, 3);
  const connectedCount = state.connectors.filter((item) => item.status === "connected").length;
  const eventsByType = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const event of state.events) counts[event.eventType] = (counts[event.eventType] ?? 0) + 1;
    return counts;
  }, [state.events]);
  const [eventFilter, setEventFilter] = useState<"all" | EventType>("all");
  const [eventSearch, setEventSearch] = useState("");
  const [incidentSearch, setIncidentSearch] = useState("");
  const [incidentRisk, setIncidentRisk] = useState<"all" | "high" | "suspicious">("all");
  const [auditSearch, setAuditSearch] = useState("");
  const filteredEvents = state.events.filter((event) => {
    if (eventFilter !== "all" && event.eventType !== eventFilter) return false;
    if (!eventSearch.trim()) return true;
    const haystack = [event.actor, event.ip, event.target, event.message, event.source, event.connector].filter(Boolean).join(" ").toLowerCase();
    return haystack.includes(eventSearch.trim().toLowerCase());
  });
  const filteredIncidents = state.incidents.filter((incident) => {
    if (incidentRisk !== "all" && incident.riskLevel !== incidentRisk) return false;
    if (!incidentSearch.trim()) return true;
    return [incident.title, incident.summary, incident.detectionRule, incident.agentProvider, ...incident.evidence]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(incidentSearch.trim().toLowerCase());
  });
  const filteredAudit = state.auditLogs.filter((log) => {
    if (!auditSearch.trim()) return true;
    return [log.actor, log.eventType, log.message].filter(Boolean).join(" ").toLowerCase().includes(auditSearch.trim().toLowerCase());
  });

  return (
    <div className="min-h-screen bg-[#050a08] text-[#e8f0ec]">
      <div className="flex min-h-screen flex-col lg:flex-row">
        <Sidebar section={section} orgName={state.org.name} session={session} />
        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 hidden h-16 items-center justify-between gap-4 border-b border-white/7 bg-[#050a08]/88 px-6 backdrop-blur-xl lg:flex">
            <div className="flex items-center gap-2 text-xs text-white/35"><span>{state.org.name}</span><ChevronRight className="size-3.5" aria-hidden /><span className="text-white/65">{navItems.find((item) => item.id === section)?.label}</span></div>
            <div className="flex items-center gap-2.5"><span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] ${state.mode === "supabase" ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-200" : "border-amber-300/25 bg-amber-300/10 text-amber-100"}`}><span className={`size-1.5 rounded-full ${state.mode === "supabase" ? "bg-emerald-300" : "bg-amber-200"}`} />{state.mode === "supabase" ? "Live" : "Demo"}</span><span className="max-w-48 truncate text-xs text-white/40">{session.email}</span><form action={signOutAction}><button type="submit" className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-white/55 hover:text-white">Sign out</button></form></div>
          </header>
          <main className="mx-auto max-w-[1380px] space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            {error ? <div role="alert" className="flex items-center justify-between gap-4 rounded-2xl border border-red-300/25 bg-red-300/[0.07] px-4 py-3 text-sm text-red-100"><span className="flex items-center gap-2"><XCircle className="size-4" aria-hidden />{error}</span><button type="button" onClick={() => setError(null)} aria-label="Dismiss error"><X className="size-4" aria-hidden /></button></div> : null}

            {section === "overview" ? (
              <>
                <PageHeading title={`Good to see you, ${session.displayName.split(" ")[0]}.`} action={<Link href="/admin/connectors" className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#9ff06b] px-4 text-sm font-semibold text-[#07100d] hover:bg-[#b8ff88]"><Server className="size-4" aria-hidden />Manage connectors</Link>} />
                <section className="grid grid-cols-2 gap-3 xl:grid-cols-4"><StatCard label="Events watched" value={state.stats.totalEvents} icon={Activity} tone="text-sky-300" /><StatCard label="Open incidents" value={state.stats.openIncidents} icon={ShieldAlert} tone="text-red-300" /><StatCard label="Auto-contained" value={state.stats.autoActions} icon={Zap} tone="text-emerald-300" /><StatCard label="Awaiting admin" value={state.stats.pendingApprovals} icon={UserCheck} tone={state.stats.pendingApprovals > 0 ? "text-amber-200" : "text-white/35"} /></section>
                {!state.connectors.length ? <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-[#9ff06b]/20 bg-[#9ff06b]/[0.045] p-5 sm:flex-row sm:items-center"><div><p className="text-sm font-semibold text-white">Connect your first source</p><p className="mt-1 text-sm leading-6 text-white/45">Add an app or server so Watchr can start watching.</p></div><Link href="/admin/connectors" className="group inline-flex h-9 shrink-0 items-center gap-2 rounded-lg bg-[#9ff06b] px-3.5 text-xs font-semibold text-[#07100d]">Add source<ArrowRight className="size-3.5 shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden /></Link></div> : null}
                <section className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(320px,0.85fr)]">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3"><div><h2 className="text-base font-semibold text-white">Needs your attention</h2><p className="mt-0.5 text-xs text-white/38">Actions waiting for your decision.</p></div><Link href="/admin/approvals" className="text-xs text-[#b8ff88] hover:underline">Open Approvals</Link></div>
                    {pendingActions.length ? <div className="space-y-3">{pendingActions.slice(0, 3).map((action) => <ActionCard key={action.id} action={action} onDecide={decide} busy={busyAction} />)}</div> : <div className="rounded-2xl border border-dashed border-white/10 bg-[#08110e]/55 p-7 text-center text-sm text-white/35">Nothing is waiting for you. Pending actions will show up here.</div>}
                    <div className="flex items-center justify-between gap-3 pt-2"><div><h2 className="text-base font-semibold text-white">Recent incidents</h2><p className="mt-0.5 text-xs text-white/38">What Watchr is flagging.</p></div><Link href="/admin/incidents" className="text-xs text-[#b8ff88] hover:underline">All incidents</Link></div>
                    {recentIncidents.length ? <div className="space-y-4">{recentIncidents.map((incident) => <IncidentCard key={incident.id} incident={incident} actions={state.actions.filter((action) => action.incidentId === incident.id)} />)}</div> : <div className="rounded-2xl border border-dashed border-white/10 bg-[#08110e]/55 p-7 text-center text-sm text-white/35">No incidents yet. Connect a source and Watchr will start watching.</div>}
                  </div>
                  <aside className="space-y-4">
                    <div className="rounded-2xl border border-white/8 bg-[#0a1410]/80"><div className="flex items-center justify-between border-b border-white/7 px-4 py-3.5"><div className="flex items-center gap-2"><Activity className="size-4 text-[#9ff06b]" aria-hidden /><h2 className="text-sm font-semibold text-white">Live event feed</h2></div><Link href="/admin/events" className="text-[11px] text-[#b8ff88]">View all</Link></div><EventRows events={recentEvents} /></div>
                    <div className="rounded-2xl border border-white/8 bg-[#0a1410]/80 p-4"><div className="flex items-center justify-between"><h2 className="text-sm font-semibold text-white">Company setup</h2><span className="font-mono text-[10px] uppercase tracking-[0.12em] text-white/30">{connectedCount}/{state.connectors.length} connected</span></div><dl className="mt-3 space-y-2 text-xs"><div className="flex justify-between gap-4"><dt className="text-white/35">Industry</dt><dd className="text-right text-white/65">{state.org.industry}</dd></div><div className="flex justify-between gap-4"><dt className="text-white/35">Your role</dt><dd className="text-right text-white/65">{session.jobRole}</dd></div><div className="flex justify-between gap-4"><dt className="text-white/35">Safe targets</dt><dd className="text-right text-white/65">{state.trustedTargets.length}</dd></div><div className="flex justify-between gap-4"><dt className="text-white/35">Events by type</dt><dd className="text-right text-white/65">{Object.entries(eventsByType).map(([type, count]) => `${count} ${type.replace(/_/g, " ")}`).join(", ") || "None yet"}</dd></div></dl></div>
                  </aside>
                </section>
              </>
            ) : null}

            {section === "events" ? (
              <><PageHeading title="Live Events" /><div className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/8 bg-[#0a1410]/80 p-4"><input value={eventSearch} onChange={(event) => setEventSearch(event.target.value)} placeholder="Search events, users, IPs, files…" className="h-10 min-w-56 flex-1 rounded-xl border border-white/10 bg-[#07100d] px-3 text-sm text-white outline-none focus:border-[#9ff06b]/60" /><select value={eventFilter} onChange={(event) => setEventFilter(event.target.value as "all" | EventType)} className="h-10 rounded-xl border border-white/10 bg-[#07100d] px-3 text-sm text-white"><option value="all">All event types</option>{Object.keys(allWatchPreferences(true)).map((type) => <option key={type} value={type}>{humanize(type)}</option>)}</select><span className="font-mono text-[10px] text-white/30">{filteredEvents.length} shown</span><button type="button" onClick={() => downloadCsv("watchr-events.csv", ["Time", "Type", "Actor", "IP", "Target", "Source", "Severity", "Message"], filteredEvents.map((event) => [event.occurredAt, event.eventType, event.actor, event.ip, event.target, event.source, event.severity, event.message]))} disabled={!filteredEvents.length} className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 text-xs text-white/65 hover:text-white disabled:opacity-40"><Download className="size-3.5" aria-hidden />Export CSV</button></div><div className="overflow-hidden rounded-2xl border border-white/8 bg-[#0a1410]/80"><EventRows events={filteredEvents.slice(0, 150)} /></div></>
            ) : null}

            {section === "incidents" ? (
              <><PageHeading title="Incidents" /><div className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/8 bg-[#0a1410]/80 p-4"><input value={incidentSearch} onChange={(event) => setIncidentSearch(event.target.value)} placeholder="Search incidents, rules, evidence…" className="h-10 min-w-56 flex-1 rounded-xl border border-white/10 bg-[#07100d] px-3 text-sm text-white outline-none focus:border-[#9ff06b]/60" /><select value={incidentRisk} onChange={(event) => setIncidentRisk(event.target.value as "all" | "high" | "suspicious")} className="h-10 rounded-xl border border-white/10 bg-[#07100d] px-3 text-sm text-white"><option value="all">All risk levels</option><option value="high">High risk</option><option value="suspicious">Suspicious</option></select><span className="font-mono text-[10px] text-white/30">{filteredIncidents.length} shown</span><button type="button" onClick={() => downloadCsv("watchr-incidents.csv", ["Created", "Title", "Risk", "Confidence", "Status", "Rule", "Agent", "Summary", "Evidence"], filteredIncidents.map((incident) => [incident.createdAt, incident.title, incident.riskLevel, incident.confidence, incident.status, incident.detectionRule, incident.agentProvider, incident.summary, incident.evidence.join(" | ")]))} disabled={!filteredIncidents.length} className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 text-xs text-white/65 hover:text-white disabled:opacity-40"><Download className="size-3.5" aria-hidden />Export CSV</button></div><div className="space-y-4">{filteredIncidents.length ? filteredIncidents.map((incident) => <IncidentCard key={incident.id} incident={incident} actions={state.actions.filter((action) => action.incidentId === incident.id)} />) : <div className="rounded-2xl border border-dashed border-white/10 p-10 text-center text-sm text-white/35">No incidents match this search.</div>}</div></>
            ) : null}

            {section === "approvals" ? (
              <><PageHeading title="Approvals" /><div className="space-y-4">{pendingActions.length ? pendingActions.map((action) => { const incident = state.incidents.find((item) => item.id === action.incidentId); return <div key={action.id} className="space-y-2"><p className="px-1 text-xs text-white/38">From: <span className="text-white/65">{incident?.title ?? "Incident"}</span></p><ActionCard action={action} onDecide={decide} busy={busyAction} /></div>; }) : <div className="rounded-2xl border border-dashed border-white/10 bg-[#08110e]/55 p-10 text-center"><CheckCircle2 className="mx-auto size-6 text-emerald-300" aria-hidden /><p className="mt-3 text-sm font-medium text-white/75">Nothing waiting for you</p><p className="mt-1 text-xs text-white/35">Actions that need your approval will show up here.</p></div>}</div></>
            ) : null}

            {section === "audit" ? (
              <><PageHeading title="Audit Trail" /><div className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/8 bg-[#0a1410]/80 p-4"><input value={auditSearch} onChange={(event) => setAuditSearch(event.target.value)} placeholder="Search actors, actions, decisions…" className="h-10 min-w-56 flex-1 rounded-xl border border-white/10 bg-[#07100d] px-3 text-sm text-white outline-none focus:border-[#9ff06b]/60" /><span className="font-mono text-[10px] text-white/30">{filteredAudit.length} shown</span><button type="button" onClick={() => downloadCsv("watchr-audit-trail.csv", ["Time", "Actor", "Event", "Message", "Incident", "Action"], filteredAudit.map((log) => [log.createdAt, log.actor, log.eventType, log.message, log.incidentId, log.actionId]))} disabled={!filteredAudit.length} className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 text-xs text-white/65 hover:text-white disabled:opacity-40"><Download className="size-3.5" aria-hidden />Export CSV</button></div><div className="overflow-hidden rounded-2xl border border-white/8 bg-[#0a1410]/80"><AuditRows logs={filteredAudit.slice(0, 150)} /></div></>
            ) : null}

            {section === "connectors" ? <ConnectorsView state={state} refresh={refresh} canManage={canManage} configuredProviders={configuredProviders} /> : null}
            {section === "safe-list" ? <SafeListView state={state} refresh={refresh} canManage={canManage} /> : null}
            {section === "settings" ? <SettingsView state={state} session={session} refresh={refresh} canManage={canManage} /> : null}

            <footer className="flex items-center justify-between gap-2 border-t border-white/6 pt-5 text-xs text-white/28"><p>Watchr AI</p><p className="font-mono text-[10px] uppercase tracking-[0.12em]">Security control room</p></footer>
          </main>
        </div>
      </div>
    </div>
  );
}

export function DemoLab({ initialState }: { initialState: WatchrState }) {
  const { state, refresh } = useLiveState(initialState, "/api/demo-state");
  const [busyScenario, setBusyScenario] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(scenario: "normal" | "attack" | "phishing" | "injection" | "spray" | "web_attack" | "admin_change" | "reset") {
    setBusyScenario(scenario); setError(null);
    try { const response = await fetch("/api/demo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ scenario }) }); const data = (await response.json()) as { error?: string }; if (!response.ok) throw new Error(data.error ?? "Scenario failed"); await refresh(); } catch (caught) { setError(caught instanceof Error ? caught.message : "Scenario failed"); } finally { setBusyScenario(null); }
  }
  async function decide(actionId: string, decision: "approve" | "stop") {
    setBusyAction(`${actionId}:${decision}`); setError(null);
    try { const response = await fetch(`/api/demo/actions/${actionId}/decision`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ decision }) }); const data = (await response.json()) as { error?: string }; if (!response.ok) throw new Error(data.error ?? "Decision failed"); await refresh(); } catch (caught) { setError(caught instanceof Error ? caught.message : "Decision failed"); } finally { setBusyAction(null); }
  }

  return (
    <div className="min-h-screen bg-[#050a08] text-[#e8f0ec]">
      <div className="mx-auto max-w-[1300px] px-4 py-6 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div><div><Link href="/admin" className="inline-flex items-center gap-1.5 text-xs text-white/40 hover:text-white"><ArrowLeft className="size-3.5" aria-hidden />Back to my control room</Link></div><div className="mt-3 flex"><span className="inline-flex items-center gap-2 rounded-full border border-amber-300/25 bg-amber-300/10 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-amber-100"><Play className="size-3" aria-hidden />Sandbox · demo data only</span></div><h1 className="mt-3 text-3xl font-semibold tracking-[-0.04em]">Demo Lab</h1></div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap"><button type="button" onClick={() => void run("normal")} disabled={Boolean(busyScenario)} className="inline-flex h-9 items-center rounded-lg border border-white/10 bg-white/[0.03] px-3 text-xs text-white/65 disabled:opacity-45">Normal traffic</button><button type="button" onClick={() => void run("attack")} disabled={Boolean(busyScenario)} className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#9ff06b] px-3.5 text-xs font-semibold text-[#07100d] disabled:opacity-45">{busyScenario === "attack" ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Play className="size-3.5" aria-hidden />}Run attack replay</button><button type="button" onClick={() => void run("phishing")} disabled={Boolean(busyScenario)} className="inline-flex h-9 items-center rounded-lg border border-white/10 bg-white/[0.03] px-3 text-xs text-white/65 disabled:opacity-45">Test phishing link</button><button type="button" onClick={() => void run("injection")} disabled={Boolean(busyScenario)} className="inline-flex h-9 items-center rounded-lg border border-amber-300/20 bg-amber-300/[0.06] px-3 text-xs text-amber-100/80 disabled:opacity-45">Try prompt injection</button><button type="button" onClick={() => void run("spray")} disabled={Boolean(busyScenario)} className="inline-flex h-9 items-center rounded-lg border border-white/10 bg-white/[0.03] px-3 text-xs text-white/65 disabled:opacity-45">Test password spray</button><button type="button" onClick={() => void run("web_attack")} disabled={Boolean(busyScenario)} className="inline-flex h-9 items-center rounded-lg border border-white/10 bg-white/[0.03] px-3 text-xs text-white/65 disabled:opacity-45">Test SQL injection</button><button type="button" onClick={() => void run("admin_change")} disabled={Boolean(busyScenario)} className="inline-flex h-9 items-center rounded-lg border border-white/10 bg-white/[0.03] px-3 text-xs text-white/65 disabled:opacity-45">Test admin change</button><button type="button" onClick={() => void run("reset")} disabled={Boolean(busyScenario)} aria-label="Reset demo" className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs text-white/35 hover:text-white/70 disabled:opacity-45">{busyScenario === "reset" ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <RotateCcw className="size-3.5" aria-hidden />}Reset</button></div>
        </div>
        {error ? <div role="alert" className="mt-5 rounded-2xl border border-red-300/25 bg-red-300/[0.07] px-4 py-3 text-sm text-red-100">{error}</div> : null}
        <section className="mt-6 grid grid-cols-2 gap-3 xl:grid-cols-4"><StatCard label="Events watched" value={state.stats.totalEvents} icon={Activity} tone="text-sky-300" /><StatCard label="Open incidents" value={state.stats.openIncidents} icon={ShieldAlert} tone="text-red-300" /><StatCard label="Auto-contained" value={state.stats.autoActions} icon={Zap} tone="text-emerald-300" /><StatCard label="Awaiting admin" value={state.stats.pendingApprovals} icon={UserCheck} tone={state.stats.pendingApprovals > 0 ? "text-amber-200" : "text-white/35"} /></section>
          <section className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(300px,0.8fr)]"><div className="space-y-4">{state.incidents.length ? state.incidents.map((incident) => <IncidentCard key={incident.id} incident={incident} actions={state.actions.filter((action) => action.incidentId === incident.id)} onDecide={decide} busy={busyAction} />) : <div className="rounded-2xl border border-dashed border-white/10 p-10 text-center text-sm text-white/35">Run a scenario above to see the guard in action.</div>}</div><aside className="rounded-2xl border border-white/8 bg-[#0a1410]/80"><div className="border-b border-white/7 px-4 py-3.5"><h2 className="text-sm font-semibold text-white">Sandbox live feed</h2></div><EventRows events={state.events.slice(0, 12)} emptyMessage="No events yet. Run a scenario to see activity." /></aside></section>
      </div>
    </div>
  );
}
