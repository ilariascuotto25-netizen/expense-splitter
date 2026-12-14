import { useEffect, useRef } from 'react';
import { getSupabase } from './supabase';
import type { SplitEvent } from './types';

/** Same limit as a crew member's name. */
export const FRIEND_NAME_MAX = 30;
/** Matches the database's limit. */
export const FRIENDS_MAX = 200;

export function cleanName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

function key(name: string): string {
  return cleanName(name).toLocaleLowerCase();
}

export function hasFriend(list: string[], name: string): boolean {
  const k = key(name);
  return list.some((f) => key(f) === k);
}

/** Add names that aren't saved yet (ignoring case), keeping the list's order. */
export function addFriends(list: string[], names: string[]): string[] {
  const next = [...list];
  for (const raw of names) {
    const name = cleanName(raw);
    if (name && name.length <= FRIEND_NAME_MAX && !hasFriend(next, name) && next.length < FRIENDS_MAX) next.push(name);
  }
  return next.length === list.length ? list : next;
}

/** Why a name can't be saved, or null if it can. `except` is the name being renamed. */
export function friendNameProblem(list: string[], name: string, except?: string): string | null {
  const clean = cleanName(name);
  if (!clean) return 'Type a name first';
  if (clean.length > FRIEND_NAME_MAX) return `Keep it under ${FRIEND_NAME_MAX} characters`;
  if (hasFriend(list, clean) && (except === undefined || key(except) !== key(clean))) return `${clean} is already saved`;
  if (except === undefined && list.length >= FRIENDS_MAX) return `You can save up to ${FRIENDS_MAX} friends`;
  return null;
}

export function renameFriend(list: string[], from: string, to: string): string[] {
  return list.map((f) => (f === from ? cleanName(to) : f));
}

export function removeFriend(list: string[], name: string): string[] {
  return list.filter((f) => f !== name);
}

/** Everyone who's been in a crew so far: the starting friends list. */
export function friendsFromEvents(events: SplitEvent[]): string[] {
  return addFriends(
    [],
    events.flatMap((e) => e.people.map((p) => p.name)),
  );
}

export function sortFriends(list: string[]): string[] {
  return [...list].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
}

const SAVE_DELAY = 800;

/**
 * While signed in, keep the friends list in the account (profiles.friends):
 * merge once after signing in (nobody is lost from either side), then save
 * each change shortly after it's made.
 */
export function useFriendsSync(
  userId: string | null,
  friends: string[],
  setFriends: (next: string[]) => void,
  events: SplitEvent[],
) {
  const saved = useRef<string | null>(null);
  const latest = useRef({ friends, events });
  latest.current = { friends, events };

  useEffect(() => {
    saved.current = null;
    if (!userId) return;
    let cancelled = false;
    (async () => {
      const supabase = await getSupabase();
      const { data, error } = await supabase.from('profiles').select('friends').eq('id', userId).maybeSingle();
      if (cancelled) return;
      if (error) {
        console.warn('Friends not loaded', error.message);
        return;
      }
      const remote: string[] = Array.isArray(data?.friends) ? data.friends : [];
      let merged = addFriends(remote, latest.current.friends);
      // First time on this account and nothing saved anywhere yet: start from the crews.
      if (merged.length === 0) merged = friendsFromEvents(latest.current.events);
      // Mark what the account holds now; the save effect below uploads any difference.
      saved.current = JSON.stringify(remote);
      setFriends(merged);
    })().catch((err) => console.warn('Friends not loaded', err));
    return () => {
      cancelled = true;
    };
  }, [userId, setFriends]);

  useEffect(() => {
    if (!userId || saved.current === null) return;
    const value = JSON.stringify(friends);
    if (value === saved.current) return;
    const timer = window.setTimeout(async () => {
      try {
        const supabase = await getSupabase();
        const { error } = await supabase.from('profiles').upsert({ id: userId, friends, updated_at: new Date().toISOString() });
        if (error) throw new Error(error.message);
        saved.current = value;
      } catch (err) {
        console.warn('Friends not saved', err);
      }
    }, SAVE_DELAY);
    return () => window.clearTimeout(timer);
  }, [userId, friends]);
}
