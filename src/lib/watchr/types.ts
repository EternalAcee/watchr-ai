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

export type EventType = (typeof eventTypes)[number];
export type EventSeverity = (typeof eventSeverities)[number];
export type RiskLevel = (typeof riskLevels)[number];
export type ActionType = (typeof actionTypes)[number];
export type ActionStatus = (typeof actionStatuses)[number];
export type IncidentStatus = (typeof incidentStatuses)[number];
export type TrustedTargetKind = "ip" | "domain" | "account";

export const securityEventInputSchema = z.object({
  externalId: z.string().min(1).max(200).optional(),
  connector: z.string().min(1).max(80).default("manual"),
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

export type SecurityEventInput = z.infer<typeof securityEventInputSchema>;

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
  proposedActions: z.array(actionProposalSchema).max(4),
});

export type AgentAnalysisPayload = z.infer<typeof agentAnalysisSchema>;

export interface Organization {
  id: string;
  name: string;
}

export interface Connector {
  id: string;
  orgId: string;
  name: string;
  sourceType: string;
  status: "connected" | "paused";
  lastSeenAt: string | null;
  createdAt: string;
}

export interface StoredEvent {
  id: string;
  orgId: string;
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
  actionType: ActionType;
  target: string;
  rationale: string;
  riskLevel: "medium" | "high";
  reversible: boolean;
  status: ActionStatus;
  requiresApproval: boolean;
  guardReason: string;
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
  provider: "nexus" | "gemini" | "rules";
}
