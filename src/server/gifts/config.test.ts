import { afterEach, describe, expect, it, vi } from "vitest";
import { getStorageMode } from "./config";
afterEach(() => vi.unstubAllEnvs());
function env(mode?: string, url?: string, key?: string) {
  vi.stubEnv("GIFTPAGE_REPOSITORY", mode);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", url);
  vi.stubEnv("SUPABASE_URL", undefined);
  vi.stubEnv("SUPABASE_SECRET_KEY", key);
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", undefined);
}
describe("repository and storage selection", () => {
  it("defaults to local with no cloud configuration", () => {env(); expect(getStorageMode()).toBe("local");});
  it("auto-selects cloud when both fields are present", () => {env(undefined,"https://example.test","test-value");expect(getStorageMode()).toBe("supabase");});
  it("rejects partial and unknown settings", () => {env(undefined,"https://example.test");expect(getStorageMode).toThrow();env("supabase");expect(getStorageMode).toThrow();env("unknown");expect(getStorageMode).toThrow();});
  it("honors explicit local mode", () => {env("local","https://example.test","test-value");expect(getStorageMode()).toBe("local");});
});
