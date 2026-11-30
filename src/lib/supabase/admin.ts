import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseEnv } from "./env";
import type { Database } from "./types";

/** Bypasses RLS. Server-only: used for machine-written rows (logs, deliveries) and seeding. */
export function createAdminClient() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error("SUPABASE_SECRET_KEY is not set");
  return createClient<Database>(supabaseEnv.url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
