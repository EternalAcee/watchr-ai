import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { providerLogToEvent } from "./provider-events";
import { getProviderAdapter } from "./providers";
import type {
  ProviderAdapter,
  ProviderId,
  ProviderProject,
  ProviderTokens,
} from "./providers/types";
import { getWatchrService } from "./store";
import { decryptToken, encryptToken } from "./token-crypto";
import type { Connector, ConnectorContext } from "./types";
import { allWatchPreferences } from "./types";

export interface ProviderConnectionRow {
  id: string;
  org_id: string;
  connector_id: string;
  provider: ProviderId;
  status: "pending" | "connected" | "error";
  external_account_id: string | null;
  external_account_name: string | null;
  project_id: string | null;
  project_name: string | null;
  access_token_ciphertext: string | null;
  refresh_token_ciphertext: string | null;
  token_expires_at: string | null;
  scopes: string[] | null;
  connected_at: string | null;
  last_polled_at: string | null;
  last_event_at: string | null;
  last_error: string | null;
  created_at: string;
  updated_at: string;
}

export function duplicateProjectMessage(existingOrgId: string, orgId: string): string {
  return existingOrgId === orgId
    ? "This project is already connected in your workspace."
    : "This project is already connected to another Watchr workspace. Ask the workspace owner to invite you as an admin.";
}

function admin() {
  if (!isSupabaseConfigured()) {
    throw new Error("Provider connections require the hosted Supabase app.");
  }
  return createSupabaseAdminClient();
}

export async function getProviderConnection(
  orgId: string,
  connectorId: string,
): Promise<ProviderConnectionRow | null> {
  const { data, error } = await admin()
    .from("provider_connections")
    .select("*")
    .eq("org_id", orgId)
    .eq("connector_id", connectorId)
    .maybeSingle<ProviderConnectionRow>();
  if (error) throw new Error(`Could not read provider connection: ${error.message}`);
  return data;
}

export async function saveOAuthConnection(input: {
  orgId: string;
  connectorId: string;
  provider: ProviderId;
  tokens: ProviderTokens;
}): Promise<ProviderConnectionRow> {
  const client = admin();
  const { data: connector, error: connectorError } = await client
    .from("connectors")
    .select("id")
    .eq("id", input.connectorId)
    .eq("org_id", input.orgId)
    .maybeSingle<{ id: string }>();
  if (connectorError || !connector) {
    throw new Error("Connector not found for this company.");
  }
  const now = new Date().toISOString();
  const { data, error } = await client
    .from("provider_connections")
    .upsert(
      {
        org_id: input.orgId,
        connector_id: input.connectorId,
        provider: input.provider,
        status: "pending",
        external_account_id: input.tokens.accountId ?? null,
        external_account_name: input.tokens.accountName ?? null,
        project_id: null,
        project_name: null,
        access_token_ciphertext: encryptToken(input.tokens.accessToken),
        refresh_token_ciphertext: input.tokens.refreshToken
          ? encryptToken(input.tokens.refreshToken)
          : null,
        token_expires_at: input.tokens.expiresAt ?? null,
        scopes: input.tokens.scopes ?? [],
        connected_at: null,
        last_polled_at: null,
        last_event_at: null,
        last_error: null,
        updated_at: now,
      },
      { onConflict: "connector_id" },
    )
    .select("*")
    .single<ProviderConnectionRow>();
  if (error || !data) {
    throw new Error(`Could not save provider sign-in: ${error?.message ?? "unknown error"}`);
  }
  return data;
}

function tokensFromRow(row: ProviderConnectionRow): ProviderTokens {
  if (!row.access_token_ciphertext) throw new Error("Provider sign-in is incomplete.");
  return {
    accessToken: decryptToken(row.access_token_ciphertext),
    refreshToken: row.refresh_token_ciphertext
      ? decryptToken(row.refresh_token_ciphertext)
      : undefined,
    expiresAt: row.token_expires_at ?? undefined,
    scopes: row.scopes ?? undefined,
    accountId: row.external_account_id ?? undefined,
    accountName: row.external_account_name ?? undefined,
  };
}

async function validTokens(
  row: ProviderConnectionRow,
  adapter: ProviderAdapter,
): Promise<ProviderTokens> {
  const tokens = tokensFromRow(row);
  const expiresAt = tokens.expiresAt ? new Date(tokens.expiresAt).getTime() : 0;
  if (!expiresAt || expiresAt > Date.now() + 60_000) return tokens;
  const refreshed = await adapter.refreshTokens(tokens);
  const { error } = await admin()
    .from("provider_connections")
    .update({
      access_token_ciphertext: encryptToken(refreshed.accessToken),
      refresh_token_ciphertext: refreshed.refreshToken
        ? encryptToken(refreshed.refreshToken)
        : row.refresh_token_ciphertext,
      token_expires_at: refreshed.expiresAt ?? null,
      scopes: refreshed.scopes ?? row.scopes ?? [],
      updated_at: new Date().toISOString(),
    })
    .eq("id", row.id);
  if (error) throw new Error(`Could not refresh provider sign-in: ${error.message}`);
  return refreshed;
}

export async function listProviderProjects(
  orgId: string,
  connectorId: string,
): Promise<{ provider: ProviderId; projects: ProviderProject[] }> {
  const row = await getProviderConnection(orgId, connectorId);
  if (!row) throw new Error("Start the provider sign-in first.");
  const adapter = getProviderAdapter(row.provider);
  if (!adapter) throw new Error("That provider is not connected yet.");
  const tokens = await validTokens(row, adapter);
  const projects = await adapter.listProjects(tokens);
  return { provider: row.provider, projects };
}

export async function connectProviderProject(input: {
  orgId: string;
  connectorId: string;
  projectId: string;
}): Promise<Connector> {
  const client = admin();
  const row = await getProviderConnection(input.orgId, input.connectorId);
  if (!row) throw new Error("Start the provider sign-in first.");
  const adapter = getProviderAdapter(row.provider);
  if (!adapter) throw new Error("That provider is not connected yet.");
  const tokens = await validTokens(row, adapter);
  const projects = await adapter.listProjects(tokens);
  const project = projects.find((item) => item.id === input.projectId);
  if (!project) throw new Error("That project is not available for this sign-in.");

  const { data: existingClaim, error: claimError } = await client
    .from("provider_connections")
    .select("org_id,connector_id")
    .eq("provider", row.provider)
    .eq("project_id", project.id)
    .eq("status", "connected")
    .neq("connector_id", input.connectorId)
    .limit(1)
    .maybeSingle<{ org_id: string; connector_id: string }>();
  if (claimError) throw new Error(`Could not check project ownership: ${claimError.message}`);
  if (existingClaim) throw new Error(duplicateProjectMessage(existingClaim.org_id, input.orgId));

  const now = new Date().toISOString();
  const { error } = await client
    .from("provider_connections")
    .update({
      status: "connected",
      project_id: project.id,
      project_name: project.name,
      connected_at: now,
      last_polled_at: now,
      last_event_at: null,
      last_error: null,
      updated_at: now,
    })
    .eq("id", row.id)
    .eq("org_id", input.orgId);
  if (error) {
    if (error.code === "23505") {
      throw new Error(
        "This project is already connected to another Watchr workspace. Ask the workspace owner to invite you as an admin.",
      );
    }
    throw new Error(`Could not connect project: ${error.message}`);
  }

  const service = getWatchrService(input.orgId);
  const state = await service.getState();
  const connector = state.connectors.find((item) => item.id === input.connectorId);
  if (!connector) throw new Error("Connector not found.");
  const genericName = ["My app", "My app/server", "Watchr Connect"].includes(
    connector.name,
  );
  const connected = await service.markConnectorConnected(
    input.connectorId,
    "Watchr provider connection",
    `${project.name} connected through ${adapter.label}.`,
    { provider: row.provider, projectId: project.id, projectName: project.name },
    {
      name: genericName ? project.name : connector.name,
      sourceType: `provider:${row.provider}`,
    },
  );
  await service.updateOnboardingCompleted();
  return connected;
}

async function pollRows(
  rows: ProviderConnectionRow[],
  force: boolean,
): Promise<{ polled: number; events: number; errors: string[] }> {
  let polled = 0;
  let events = 0;
  const errors: string[] = [];
  for (const row of rows) {
    const adapter = getProviderAdapter(row.provider);
    if (!adapter?.fetchLogs || !row.project_id) continue;
    if (
      !force &&
      row.last_polled_at &&
      Date.now() - new Date(row.last_polled_at).getTime() < 15_000
    ) {
      continue;
    }
    const until = new Date();
    let since = row.last_polled_at
      ? new Date(row.last_polled_at)
      : row.connected_at
        ? new Date(row.connected_at)
        : new Date(until.getTime() - 60_000);
    const earliest = new Date(until.getTime() - 23 * 60 * 60 * 1000);
    if (since < earliest) since = earliest;
    if (since > until) since = new Date(until.getTime() - 60_000);
    try {
      const tokens = await validTokens(row, adapter);
      const logs = await adapter.fetchLogs(
        tokens,
        { id: row.project_id, name: row.project_name ?? row.project_id },
        since,
        until,
      );
      const service = getWatchrService(row.org_id);
      const state = await service.getState();
      const connector = state.connectors.find((item) => item.id === row.connector_id);
      if (!connector) continue;
      const context: ConnectorContext = {
        orgId: row.org_id,
        connectorId: connector.id,
        connectorName: connector.name,
        mode: connector.mode,
        watchPreferences: { ...allWatchPreferences(true), ...connector.watchPreferences },
      };
      const existingExternalIds = new Set(
        state.events.map((item) => item.externalId).filter(Boolean),
      );
      const seen = new Set<string>();
      const mapped = logs
        .filter((log) => {
          if (existingExternalIds.has(log.externalId) || seen.has(log.externalId)) {
            return false;
          }
          seen.add(log.externalId);
          return true;
        })
        .map((log) => providerLogToEvent(row.provider, log))
        .filter((event) => event !== null);
      let accepted = 0;
      let latestEvent: string | null = row.last_event_at;
      if (mapped.length) {
        const result = await service.ingest(mapped, context);
        accepted = result.accepted;
        events += accepted;
        for (const log of logs) {
          if (!latestEvent || new Date(log.occurredAt) > new Date(latestEvent)) {
            latestEvent = log.occurredAt;
          }
        }
      }
      polled += 1;
      const { error } = await admin()
        .from("provider_connections")
        .update({
          last_polled_at: until.toISOString(),
          last_event_at: accepted > 0 ? latestEvent : row.last_event_at,
          last_error: null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", row.id);
      if (error) throw new Error(error.message);
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : String(caught);
      errors.push(`${adapter.label}: ${message}`);
      await admin()
        .from("provider_connections")
        .update({
          last_polled_at: until.toISOString(),
          last_error: message.slice(0, 500),
          updated_at: new Date().toISOString(),
        })
        .eq("id", row.id);
    }
  }
  return { polled, events, errors };
}

export async function pollProviderConnectionsForOrg(
  orgId: string,
  force = false,
): Promise<{ polled: number; events: number; errors: string[] }> {
  if (!isSupabaseConfigured()) return { polled: 0, events: 0, errors: [] };
  const { data, error } = await admin()
    .from("provider_connections")
    .select("*")
    .eq("org_id", orgId)
    .eq("status", "connected")
    .returns<ProviderConnectionRow[]>();
  if (error) return { polled: 0, events: 0, errors: [error.message] };
  return pollRows(data ?? [], force);
}

export async function pollAllProviderConnections(): Promise<{
  polled: number;
  events: number;
  errors: string[];
}> {
  if (!isSupabaseConfigured()) return { polled: 0, events: 0, errors: [] };
  const { data, error } = await admin()
    .from("provider_connections")
    .select("*")
    .eq("status", "connected")
    .limit(50)
    .returns<ProviderConnectionRow[]>();
  if (error) return { polled: 0, events: 0, errors: [error.message] };
  return pollRows(data ?? [], true);
}
