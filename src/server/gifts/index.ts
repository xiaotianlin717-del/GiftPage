import type { GiftRepository } from "./repository";
import { LocalDevelopmentRepository } from "./local-repository";
import { SupabaseGiftRepository } from "./supabase-repository";

let repository: GiftRepository | undefined;

export function getGiftRepository(): GiftRepository {
  if (repository) return repository;
  const hasSupabaseUrl = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL,
  );
  const hasSupabaseKey = Boolean(
    process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY,
  );
  const configuredMode = process.env.GIFTPAGE_REPOSITORY;
  const mode = configuredMode ?? (hasSupabaseUrl && hasSupabaseKey ? "supabase" : "local");
  if (!configuredMode && (hasSupabaseUrl !== hasSupabaseKey)) {
    throw new Error(
      "Supabase URL and server secret must both be configured; refusing a partial configuration.",
    );
  }
  if (mode === "local") {
    repository = new LocalDevelopmentRepository();
    return repository;
  }
  if (mode === "supabase") {
    repository = new SupabaseGiftRepository();
    return repository;
  }
  throw new Error("GIFTPAGE_REPOSITORY must be either local or supabase");
}

export function resetGiftRepositoryForTests() {
  repository = undefined;
}
