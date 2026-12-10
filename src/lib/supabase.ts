import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Splitzy's Supabase project, read from environment variables (see .env.example).
 * The publishable key is meant to ship in the browser: it only allows what the
 * database's row-level security rules allow. Never use the service role key here.
 */
export const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL ?? '';
export const SUPABASE_KEY: string = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '';

/** False when the environment variables are missing, e.g. a build without them. */
export const supabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY);

let client: Promise<SupabaseClient> | null = null;

/**
 * The client library is loaded on first use, in its own file, so it never
 * delays the first paint of the app.
 */
export function getSupabase(): Promise<SupabaseClient> {
  if (!supabaseConfigured) return Promise.reject(new Error('Supabase is not configured'));
  client ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(SUPABASE_URL, SUPABASE_KEY, {
      // The app uses #/ routes, so sign-in links come back with ?code=… instead of a #token.
      auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true },
    }),
  );
  return client;
}
