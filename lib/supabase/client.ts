import { createClient, SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

/**
 * Returns the Supabase client, or `null` when Supabase is not configured.
 *
 * Only draft persistence needs Supabase — the generator itself does not — so a
 * missing env var must degrade gracefully instead of throwing at import time
 * and taking the whole write page down with it.
 */
export function getSupabase(): SupabaseClient | null {
  if (client) return client;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) return null;

  client = createClient(supabaseUrl, supabaseAnonKey);
  return client;
}
