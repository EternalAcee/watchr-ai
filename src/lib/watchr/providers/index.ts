import { supabaseProvider } from "./supabase";
import type { ProviderAdapter, ProviderId } from "./types";

const adapters: Partial<Record<ProviderId, ProviderAdapter>> = {
  supabase: supabaseProvider,
};

export function getProviderAdapter(provider: ProviderId): ProviderAdapter | null {
  return adapters[provider] ?? null;
}

export function isProviderConfigured(provider: ProviderId): boolean {
  const adapter = getProviderAdapter(provider);
  return Boolean(adapter?.configured());
}

export function configuredProviders(): ProviderId[] {
  return (Object.keys(adapters) as ProviderId[]).filter(isProviderConfigured);
}

export * from "./types";
