import type {
  AccessLevel,
  AuditLog,
  Connector,
  ConnectorContext,
  ConnectorMode,
  DeliveryStatus,
  Incident,
  Organization,
  OrganizationMember,
  ProposedAction,
  StoredEvent,
  TrustedTarget,
  WatchPreferences,
} from "./types";

export type CreateEventInput = Omit<StoredEvent, "id" | "orgId" | "createdAt">;
export type CreateIncidentInput = Omit<
  Incident,
  "id" | "orgId" | "createdAt" | "updatedAt"
>;
export type CreateActionInput = Omit<ProposedAction, "id" | "orgId" | "createdAt">;
export type CreateAuditInput = Omit<AuditLog, "id" | "orgId" | "createdAt">;
export type CreateMemberInput = OrganizationMember;

export interface CreateConnectorInput {
  name: string;
  sourceType: string;
  status?: Connector["status"];
  mode?: ConnectorMode;
  watchPreferences?: WatchPreferences;
  pairingCodeHash?: string | null;
  pairingExpiresAt?: string | null;
}

export interface UpdateConnectorPatch {
  name?: string;
  sourceType?: string;
  status?: Connector["status"];
  mode?: ConnectorMode;
  watchPreferences?: WatchPreferences;
  lastSeenAt?: string | null;
  pairedAt?: string | null;
  tokenHash?: string | null;
  pairingCodeHash?: string | null;
  pairingExpiresAt?: string | null;
}

export interface PairingConnector {
  id: string;
  orgId: string;
  name: string;
  mode: ConnectorMode;
  watchPreferences: WatchPreferences;
  pairingExpiresAt: string | null;
}

export interface OrganizationPatch {
  name?: string;
  industry?: string;
  timezone?: string;
  defaultMode?: ConnectorMode;
  onboardingCompleted?: boolean;
}

export interface MemberPatch {
  jobRole?: string;
  accessLevel?: AccessLevel;
  displayName?: string;
}

export interface ActionPatch {
  status?: ProposedAction["status"];
  decidedBy?: string | null;
  decidedAt?: string | null;
  executedAt?: string | null;
  guardReason?: string;
  deliveryStatus?: DeliveryStatus;
  deliveredAt?: string | null;
  deliveryError?: string | null;
}

export interface WatchrRepository {
  readonly mode: "supabase" | "memory";
  readonly orgId: string;
  getOrganization(): Promise<Organization>;
  updateOrganization(patch: OrganizationPatch): Promise<Organization>;
  deleteOrganization(): Promise<void>;
  listMembers(): Promise<OrganizationMember[]>;
  addMember(input: CreateMemberInput): Promise<OrganizationMember>;
  updateMember(userId: string, patch: MemberPatch): Promise<OrganizationMember>;
  removeMember(userId: string): Promise<void>;
  listConnectors(): Promise<Connector[]>;
  createConnector(input: CreateConnectorInput): Promise<Connector>;
  updateConnector(id: string, patch: UpdateConnectorPatch): Promise<Connector>;
  deleteConnector(id: string): Promise<void>;
  findConnectorByTokenHash(tokenHash: string): Promise<ConnectorContext | null>;
  findConnectorByPairingHash(codeHash: string): Promise<PairingConnector | null>;
  listTrustedTargets(): Promise<TrustedTarget[]>;
  addTrustedTarget(input: Omit<TrustedTarget, "id" | "orgId" | "createdAt">): Promise<TrustedTarget>;
  removeTrustedTarget(id: string): Promise<void>;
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
  updateAction(id: string, patch: ActionPatch): Promise<ProposedAction>;
  insertAudit(input: CreateAuditInput): Promise<AuditLog>;
  touchConnector(id: string): Promise<Connector>;
  resetDemo(): Promise<void>;
}
