import { z } from "zod";

export const DEMO_ORG_ID = "00000000-0000-4000-8000-000000000001";
export const DEMO_ORG_NAME = "Acme Demo Shop";

export const eventTypes = [
  "login_failed",
  "login_succeeded",
  "file_download",
  "firewall_event",
  "link_clicked",
  "log_note",
] as const;

export const eventSeverities = ["low", "medium", "high"] as const;
export const riskLevels = ["safe", "suspicious", "high"] as const;
export const actionTypes = [
  "block_ip",
  "block_domain",
  "lock_account",
  "delete_logs",
  "shutdown_service",
  "email_customers",
] as const;
export const actionStatuses = [
  "pending",
  "auto_executed",
  "approved",
  "rejected",
  "denied",
  "failed",
] as const;
export const incidentStatuses = [
  "open",
  "needs_review",
  "contained",
  "resolved",
] as const;
export const deliveryStatuses = [
  "simulated",
  "queued",
  "delivered",
  "failed",
  "not_applicable",
] as const;
export const connectorModes = ["monitor", "protect"] as const;
export const accessLevels = ["owner", "admin", "member"] as const;
export const connectorStatuses = ["waiting", "connected", "paused"] as const;

export const industryOptions = [
  "SaaS / Software",
  "E-commerce / Retail",
  "Fintech / Banking",
  "Blockchain & Crypto",
  "Healthcare",
  "Education",
  "Agency / Consulting",
  "Logistics",
  "Manufacturing",
  "Hospitality",
  "Nonprofit",
  "Government",
  "Media",
  "Real Estate",
  "Other",
] as const;

export const jobRoleOptions = [
  "Founder / Owner",
  "IT Administrator",
  "Security Analyst",
  "Software Developer / Engineer",
  "Project Manager",
  "Operations Manager",
  "Compliance / Privacy Officer",
  "Customer Support Lead",
  "Finance / Billing",
  "Other",
] as const;

export type EventType = (typeof eventTypes)[number];
export type EventSeverity = (typeof eventSeverities)[number];
export type RiskLevel = (typeof riskLevels)[number];
export type ActionType = (typeof actionTypes)[number];
export type ActionStatus = (typeof actionStatuses)[number];
export type IncidentStatus = (typeof incidentStatuses)[number];
export type DeliveryStatus = (typeof deliveryStatuses)[number];
export type ConnectorMode = (typeof connectorModes)[number];
export type AccessLevel = (typeof accessLevels)[number];
export type ConnectorStatus = (typeof connectorStatuses)[number];
export type TrustedTargetKind = "ip" | "domain" | "account";
export type WatchPreferences = Record<EventType, boolean>;

export const watchPreferencesSchema = z.object({
  login_failed: z.boolean(),
  login_succeeded: z.boolean(),
  file_download: z.boolean(),
  firewall_event: z.boolean(),
  link_clicked: z.boolean(),
  log_note: z.boolean(),
});

export const watchCategoryGroups: Array<{
  id: string;
  title: string;
  description: string;
  types: EventType[];
}> = [
  {
    id: "signins",
    title: "Sign-ins and accounts",
    description: "Failed logins and successful sign-ins.",
    types: ["login_failed", "login_succeeded"],
  },
  {
    id: "files",
    title: "Files and data",
    description: "Downloads and customer-data exports.",
    types: ["file_download"],
  },
  {
    id: "network",
    title: "Network and firewall",
    description: "Allowed and blocked network connections.",
    types: ["firewall_event"],
  },
  {
    id: "links",
    title: "Links and messages",
    description: "Clicked links and untrusted log notes.",
    types: ["link_clicked", "log_note"],
  },
];

export function allWatchPreferences(value = true): WatchPreferences {
  return {
    login_failed: value,
    login_succeeded: value,
    file_download: value,
    firewall_event: value,
    link_clicked: value,
    log_note: value,
  };
}

export function industryWatchPreferences(industry: string): WatchPreferences {
  const prefs = allWatchPreferences(true);
  if (industry === "Blockchain & Crypto") {
    prefs.link_clicked = true;
    prefs.log_note = true;
    prefs.file_download = true;
  }
  if (industry === "E-commerce / Retail") {
    prefs.link_clicked = true;
    prefs.login_failed = true;
  }
  if (industry === "Healthcare") {
    prefs.file_download = true;
    prefs.login_failed = true;
  }
  return prefs;
}

export const securityEventInputSchema = z.object({
  externalId: z.string().min(1).max(200).optional(),
  connector: z.string().min(1).max(120).default("manual"),
  connectorId: z.string().uuid().optional(),
  source: z.string().min(1).max(80).default("watchr"),
  eventType: z.enum(eventTypes),
  actor: z.string().max(200).optional(),
  ip: z.string().max(64).optional(),
  target: z.string().max(500).optional(),
  url: z.string().max(2000).optional(),
  message: z.string().max(4000).optional(),
  severity: z.enum(eventSeverities).optional(),
  occurredAt: z.string().max(64).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export type SecurityEventInput = z.input<typeof securityEventInputSchema>;

export const eventPayloadSchema = z.union([
  securityEventInputSchema,
  z.object({
    events: z.array(securityEventInputSchema).min(1).max(200),
  }),
]);

export const actionProposalSchema = z.object({
  actionType: z.enum(actionTypes),
  target: z.string().min(1).max(500),
  rationale: z.string().min(1).max(1000),
  riskLevel: z.enum(["medium", "high"]),
  reversible: z.boolean().optional(),
});

export type ActionProposal = z.infer<typeof actionProposalSchema>;

export const agentAnalysisSchema = z.object({
  explanation: z.string().min(1).max(2000),
  confidence: z.number().min(0).max(1),
  proposedActions: z.array(actionProposalSchema).max(4).default([]),
});

export type AgentAnalysisPayload = z.infer<typeof agentAnalysisSchema>;

export interface Organization {
  id: string;
  name: string;
  industry: string;
  timezone: string;
  defaultMode: ConnectorMode;
  onboardingCompleted: boolean;
}

export interface OrganizationMember {
  userId: string;
  email: string;
  displayName: string;
  jobRole: string;
  accessLevel: AccessLevel;
  createdAt: string;
}

export interface Connector {
  id: string;
  orgId: string;
  name: string;
  sourceType: string;
  status: ConnectorStatus;
  mode: ConnectorMode;
  watchPreferences: WatchPreferences;
  lastSeenAt: string | null;
  pairedAt: string | null;
  pairingExpiresAt: string | null;
  createdAt: string;
}

export interface StoredEvent {
  id: string;
  orgId: string;
  connectorId: string | null;
  externalId: string | null;
  connector: string;
  source: string;
  eventType: EventType;
  actor: string | null;
  ip: string | null;
  target: string | null;
  url: string | null;
  message: string | null;
  severity: EventSeverity | null;
  occurredAt: string;
  createdAt: string;
  metadata: Record<string, unknown>;
}

export interface Incident {
  id: string;
  orgId: string;
  dedupeKey: string;
  title: string;
  summary: string;
  riskLevel: Exclude<RiskLevel, "safe">;
  confidence: number;
  status: IncidentStatus;
  detectionRule: string;
  evidence: string[];
  eventIds: string[];
  agentProvider: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProposedAction {
  id: string;
  orgId: string;
  incidentId: string;
  connectorId: string | null;
  actionType: ActionType;
  target: string;
  rationale: string;
  riskLevel: "medium" | "high";
  reversible: boolean;
  status: ActionStatus;
  requiresApproval: boolean;
  guardReason: string;
  deliveryStatus: DeliveryStatus;
  deliveredAt: string | null;
  deliveryError: string | null;
  decidedBy: string | null;
  decidedAt: string | null;
  executedAt: string | null;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  orgId: string;
  incidentId: string | null;
  actionId: string | null;
  actor: string;
  eventType: string;
  message: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface TrustedTarget {
  id: string;
  orgId: string;
  kind: TrustedTargetKind;
  value: string;
  label: string;
  createdAt: string;
}

export interface WatchrStats {
  totalEvents: number;
  openIncidents: number;
  autoActions: number;
  pendingApprovals: number;
}

export interface WatchrState {
  mode: "supabase" | "memory";
  org: Organization;
  members: OrganizationMember[];
  events: StoredEvent[];
  incidents: Incident[];
  actions: ProposedAction[];
  auditLogs: AuditLog[];
  trustedTargets: TrustedTarget[];
  connectors: Connector[];
  stats: WatchrStats;
}

export interface DetectionCandidate {
  dedupeKey: string;
  title: string;
  summary: string;
  riskLevel: Exclude<RiskLevel, "safe">;
  confidence: number;
  rule: string;
  evidence: string[];
  eventIds: string[];
  metadata: Record<string, unknown>;
}

export interface GuardDecision {
  outcome: "allow" | "require_approval" | "deny";
  reason: string;
  requiresApproval: boolean;
}

export interface AgentAnalysis extends AgentAnalysisPayload {
  provider: "nexus" | "rules";
  fallbackReason?: string;
}

export interface ConnectorContext {
  orgId: string;
  connectorId: string;
  connectorName: string;
  mode: ConnectorMode;
  watchPreferences: WatchPreferences;
}
