export interface WatchrEvent {
  eventType:
    | "login_failed"
    | "login_succeeded"
    | "file_download"
    | "firewall_event"
    | "link_clicked"
    | "log_note";
  actor?: string;
  ip?: string;
  target?: string;
  url?: string;
  message?: string;
  severity?: "low" | "medium" | "high";
  source?: string;
  occurredAt?: string;
  metadata?: Record<string, unknown>;
}

export interface WatchrAction {
  id: string;
  actionType: "block_ip" | "block_domain" | "lock_account" | string;
  target: string;
  incidentId?: string;
  rationale?: string;
}

export interface ConnectWatchrOptions {
  baseUrl?: string;
  code?: string;
  token?: string;
  connectorId?: string;
  appName?: string;
  mode?: "monitor" | "protect";
  onAction?: (
    action: WatchrAction,
  ) =>
    | Promise<boolean | { success?: boolean; message?: string } | void>
    | boolean
    | { success?: boolean; message?: string }
    | void;
  autoPoll?: boolean;
  pollIntervalMs?: number;
  blocklistFile?: string;
  lockedAccountsFile?: string;
  fetchImpl?: typeof fetch;
}

export interface WatchrClient {
  connectorId: string;
  connectorName: string;
  mode: "monitor" | "protect";
  token: string;
  baseUrl: string;
  sendEvent(event: WatchrEvent): Promise<{ ok: boolean; accepted?: number; ignored?: number }>;
  sendEvents(events: WatchrEvent[]): Promise<{ ok: boolean; accepted?: number; ignored?: number }>;
  pollOnce(): Promise<Array<{ id: string; outcome: string; error?: string }>>;
  stop(): void;
}

export function pairWatchr(options: {
  code: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
}): Promise<{
  token: string;
  connectorId: string;
  connectorName: string;
  mode: "monitor" | "protect";
}>;

export function connectWatchr(options?: ConnectWatchrOptions): Promise<WatchrClient>;
