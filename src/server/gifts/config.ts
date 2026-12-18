export function getStorageMode(): "local" | "supabase" {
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
  if (mode !== "local" && mode !== "supabase") throw new Error("GIFTPAGE_REPOSITORY must be either local or supabase");
  if (mode === "supabase" && (!hasSupabaseUrl || !hasSupabaseKey)) throw new Error("Supabase URL and server secret must both be configured");
  return mode;
}
