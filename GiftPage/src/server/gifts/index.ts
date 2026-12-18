import { getStorageMode } from "./config";
import type { GiftRepository } from "./repository";
import { LocalDevelopmentRepository } from "./local-repository";
import { SupabaseGiftRepository } from "./supabase-repository";

let repository: GiftRepository | undefined;

export function getGiftRepository(): GiftRepository {
  if (repository) return repository;
  const mode = getStorageMode();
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
