import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  getSupabaseSecretKey,
  isForcedDemoMode,
  isSupabaseConfigured,
} from "@/lib/supabase/config";
import { MemoryWatchrRepository } from "./memory-repository";
import { WatchrService } from "./service";
import { SupabaseWatchrRepository } from "./supabase-repository";

const globalForWatchr = globalThis as unknown as {
  __watchrMemoryRepository?: MemoryWatchrRepository;
};

function getMemoryRepository(): MemoryWatchrRepository {
  if (!globalForWatchr.__watchrMemoryRepository) {
    globalForWatchr.__watchrMemoryRepository = new MemoryWatchrRepository();
  }
  return globalForWatchr.__watchrMemoryRepository;
}

export function getWatchrService(): WatchrService {
  if (isForcedDemoMode() || !isSupabaseConfigured()) {
    return new WatchrService(getMemoryRepository());
  }

  if (!getSupabaseSecretKey()) {
    throw new Error(
      "Supabase is configured for the browser, but SUPABASE_SERVICE_ROLE_KEY is missing on the server.",
    );
  }

  return new WatchrService(
    new SupabaseWatchrRepository(createSupabaseAdminClient()),
  );
}
