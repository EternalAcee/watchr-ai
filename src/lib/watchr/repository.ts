import type {
  AuditLog,
  Connector,
  Incident,
  Organization,
  ProposedAction,
  StoredEvent,
  TrustedTarget,
} from "./types";

export type CreateEventInput = Omit<
  StoredEvent,
  "id" | "orgId" | "createdAt"
>;
export type CreateIncidentInput = Omit<
  Incident,
  "id" | "orgId" | "createdAt" | "updatedAt"
>;
export type CreateActionInput = Omit<
  ProposedAction,
  "id" | "orgId" | "createdAt"
>;
export type CreateAuditInput = Omit<AuditLog, "id" | "orgId" | "createdAt">;

export interface WatchrRepository {
  readonly mode: "supabase" | "memory";
  getOrganization(): Promise<Organization>;
  listConnectors(): Promise<Connector[]>;
  listTrustedTargets(): Promise<TrustedTarget[]>;
  listEvents(): Promise<StoredEvent[]>;
  listIncidents(): Promise<Incident[]>;
  listActions(): Promise<ProposedAction[]>;
  listAuditLogs(): Promise<AuditLog[]>;
  insertEvent(input: CreateEventInput): Promise<StoredEvent>;
  insertIncident(input: CreateIncidentInput): Promise<Incident>;
  updateIncident(
    id: string,
    patch: Partial<
      Pick<Incident, "summary" | "confidence" | "status" | "agentProvider" | "updatedAt">
    >,
  ): Promise<Incident>;
  insertAction(input: CreateActionInput): Promise<ProposedAction>;
  updateAction(
    id: string,
    patch: Partial<
      Pick<
        ProposedAction,
        "status" | "decidedBy" | "decidedAt" | "executedAt" | "guardReason"
      >
    >,
  ): Promise<ProposedAction>;
  insertAudit(input: CreateAuditInput): Promise<AuditLog>;
  touchConnector(name: string, sourceType: string): Promise<Connector>;
  resetDemo(): Promise<void>;
}
