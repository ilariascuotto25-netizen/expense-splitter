import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Splitzy's Supabase project. The publishable key is meant to ship in the
 * browser: it only allows what the database's row-level security rules allow
 * (anyone may send feedback; signed-in people may touch only their own groups).
 * Override both with VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY.
 */
export const SUPABASE_URL: string =
  import.meta.env.VITE_SUPABASE_URL ?? 'https://ijphkpncbnahyqxhwqma.supabase.co';
export const SUPABASE_KEY: string =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? 'sb_publishable_vLseCZly8Vhka4E2Jz4FFg_4U9irDq8';

let client: Promise<SupabaseClient> | null = null;

/**
 * The client library is loaded on first use, in its own file, so it never
 * delays the first paint of the app.
 */
export function getSupabase(): Promise<SupabaseClient> {
  client ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(SUPABASE_URL, SUPABASE_KEY, {
      // The app uses #/ routes, so sign-in links come back with ?code=… instead of a #token.
      auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true },
    }),
  );
  return client;
}
