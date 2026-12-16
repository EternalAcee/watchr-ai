import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  getSupabaseSecretKey,
  isForcedDemoMode,
  isSupabaseConfigured,
} from "@/lib/supabase/config";
import { MemoryWatchrRepository } from "./memory-repository";
import { WatchrService } from "./service";
import { SupabaseWatchrRepository } from "./supabase-repository";
import { DEMO_ORG_ID, DEMO_ORG_NAME } from "./types";

const globalForWatchr = globalThis as unknown as {
  __watchrMemoryRepositories?: Map<string, MemoryWatchrRepository>;
};

function getMemoryRepository(orgId: string): MemoryWatchrRepository {
  if (!globalForWatchr.__watchrMemoryRepositories) {
    globalForWatchr.__watchrMemoryRepositories = new Map();
  }
  let repo = globalForWatchr.__watchrMemoryRepositories.get(orgId);
  if (!repo) {
    repo = new MemoryWatchrRepository(
      orgId,
      orgId === DEMO_ORG_ID ? DEMO_ORG_NAME : "My Company",
    );
    globalForWatchr.__watchrMemoryRepositories.set(orgId, repo);
  }
  return repo;
}

export function getWatchrService(orgId: string = DEMO_ORG_ID): WatchrService {
  if (isForcedDemoMode() || !isSupabaseConfigured()) {
    return new WatchrService(getMemoryRepository(orgId));
  }

  if (!getSupabaseSecretKey()) {
    throw new Error(
      "Supabase is configured for the browser, but SUPABASE_SERVICE_ROLE_KEY is missing on the server.",
    );
  }

  return new WatchrService(
    new SupabaseWatchrRepository(createSupabaseAdminClient(), orgId),
  );
}
