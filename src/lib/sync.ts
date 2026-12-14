import { useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { getSupabase, SUPABASE_KEY, SUPABASE_URL, supabaseConfigured } from './supabase';
import type { AppState, SplitEvent } from './types';

export type SyncStatus = 'idle' | 'syncing' | 'saved' | 'error';

/** Group id → the group as JSON, as last saved to the cloud. */
export type Snapshot = Map<string, string>;

export function snapshotOf(events: SplitEvent[]): Snapshot {
  return new Map(events.map((e) => [e.id, JSON.stringify(e)]));
}

/**
 * Combine this browser's groups with the ones in the account. The account's
 * copy wins for groups in both; groups only in this browser are kept and
 * returned in `toUpload` so nothing made before signing in is lost.
 */
export function mergeGroups(local: SplitEvent[], remote: SplitEvent[]) {
  const remoteIds = new Set(remote.map((e) => e.id));
  const toUpload = local.filter((e) => !remoteIds.has(e.id));
  const merged = [...remote, ...toUpload].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return { merged, toUpload };
}

/** What changed since the last save: groups to write and group ids to delete. */
export function diffGroups(saved: Snapshot, events: SplitEvent[]) {
  const upserts = events.filter((e) => saved.get(e.id) !== JSON.stringify(e));
  const ids = new Set(events.map((e) => e.id));
  const deletes = [...saved.keys()].filter((id) => !ids.has(id));
  return { upserts, deletes };
}

const PROJECT_REF = supabaseConfigured ? new URL(SUPABASE_URL).hostname.split('.')[0] : '';

/** Only load Supabase on startup if someone is signed in or coming back from a sign-in link. */
function mightHaveSession(): boolean {
  if (!supabaseConfigured) return false;
  try {
    return (
      new URLSearchParams(window.location.search).has('code') ||
      localStorage.getItem(`sb-${PROJECT_REF}-auth-token`) !== null
    );
  } catch {
    return false;
  }
}

/** The signed-in session, or null. `ready` turns true once that's known. */
export function useAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(() => !mightHaveSession());

  useEffect(() => {
    if (!mightHaveSession()) return;
    let unsubscribe: (() => void) | undefined;
    let cancelled = false;
    getSupabase().then(async (supabase) => {
      const { data } = await supabase.auth.getSession();
      if (cancelled) return;
      setSession(data.session);
      setReady(true);
      unsubscribe = watch(supabase);
      // Tidy the address bar after a sign-in link: drop ?code=… but keep the #/ route.
      if (window.location.search) {
        history.replaceState(null, '', window.location.pathname + window.location.hash);
      }
    });
    function watch(supabase: Awaited<ReturnType<typeof getSupabase>>) {
      const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
      return () => data.subscription.unsubscribe();
    }
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  return { session, ready, setSession };
}

/** Email a one-time sign-in link that brings the person back to this page. */
export async function sendSignInLink(email: string): Promise<void> {
  const supabase = await getSupabase();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: window.location.origin + window.location.pathname },
  });
  if (error) throw error;
}

/**
 * Sign in with Google. The page leaves for Google and comes back here with
 * ?code=…, which useAuth turns into a session like an email link.
 */
export async function signInWithGoogle(): Promise<void> {
  // Check Google is switched on in Supabase first; otherwise the redirect lands on a bare error page.
  const settings = await fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_KEY } })
    .then((r) => r.json() as Promise<{ external?: { google?: boolean } }>)
    .catch(() => null);
  if (settings && !settings.external?.google) throw new Error('google-not-enabled');
  const supabase = await getSupabase();
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin + window.location.pathname,
      // Always show Google's account chooser, so after signing out you can pick a different account.
      queryParams: { prompt: 'select_account' },
    },
  });
  if (error) throw error;
}

export async function signOut(): Promise<void> {
  const supabase = await getSupabase();
  await supabase.auth.signOut();
}

const SAVE_DELAY = 600;

/**
 * While signed in, keep the account's groups in step with the app: merge once
 * after signing in, then save every change shortly after it's made.
 */
export function useCloudSync(
  userId: string | null,
  state: AppState,
  setState: (update: (state: AppState) => AppState) => void,
) {
  const [status, setStatus] = useState<SyncStatus>('idle');
  // Bumped by retry(): one re-runs the first load, the other re-runs the last save.
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saveAttempt, setSaveAttempt] = useState(0);
  const saved = useRef<Snapshot | null>(null);
  const latest = useRef(state);
  latest.current = state;

  // First load after signing in: pull the account's groups and merge.
  useEffect(() => {
    saved.current = null;
    if (!userId) {
      setStatus('idle');
      return;
    }
    let cancelled = false;
    setStatus('syncing');
    (async () => {
      const supabase = await getSupabase();
      // Filter by owner: the open admin page lets anyone read every group, but only your own belong in the app.
      const { data, error } = await supabase.from('groups').select('data').eq('owner_id', userId);
      if (cancelled) return;
      if (error) {
        setStatus('error');
        return;
      }
      const remote = (data ?? []).map((row) => row.data as SplitEvent);
      const { merged, toUpload } = mergeGroups(latest.current.events, remote);
      if (toUpload.length > 0) {
        const { error: upErr } = await supabase.from('groups').upsert(toUpload.map((e) => rowFor(userId, e)), UPSERT);
        if (cancelled) return;
        if (upErr) {
          setStatus('error');
          return;
        }
      }
      saved.current = snapshotOf(merged);
      setState((s) => ({ ...s, events: merged }));
      setStatus('saved');
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, setState, loadAttempt]);

  // After that: save changes, a moment after they happen.
  useEffect(() => {
    if (!userId || !saved.current) return;
    const { upserts, deletes } = diffGroups(saved.current, state.events);
    if (upserts.length === 0 && deletes.length === 0) return;
    const timer = window.setTimeout(async () => {
      setStatus('syncing');
      const supabase = await getSupabase();
      const results = await Promise.all([
        upserts.length > 0 ? supabase.from('groups').upsert(upserts.map((e) => rowFor(userId, e)), UPSERT) : null,
        deletes.length > 0 ? supabase.from('groups').delete().eq('owner_id', userId).in('id', deletes) : null,
      ]);
      if (results.some((r) => r?.error)) {
        setStatus('error');
        return;
      }
      const next = new Map(saved.current);
      for (const e of upserts) next.set(e.id, JSON.stringify(e));
      for (const id of deletes) next.delete(id);
      saved.current = next;
      setStatus('saved');
    }, SAVE_DELAY);
    return () => window.clearTimeout(timer);
  }, [userId, state, saveAttempt]);

  /** Try again after a failed load or save. */
  const retry = () => (saved.current ? setSaveAttempt : setLoadAttempt)((n) => n + 1);
  return { status, retry };
}

/** A group is identified by its owner plus its id. */
const UPSERT = { onConflict: 'owner_id,id' };

function rowFor(userId: string, event: SplitEvent) {
  return { owner_id: userId, id: event.id, data: event, updated_at: new Date().toISOString() };
}
