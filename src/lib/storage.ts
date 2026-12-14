import { useEffect, useState } from 'react';
import { friendsFromEvents } from './friends';
import { newId } from './people';
import type { AppState, Currency, Expense, Person, SplitEvent } from './types';

const KEY = 'splitzy:v2';
/** Before events existed, the app stored a single group under this key. */
const LEGACY_KEY = 'splitzy:v1';

const CURRENCIES: Currency[] = ['EUR', 'USD', 'GBP'];

function asCurrency(value: unknown): Currency {
  return CURRENCIES.includes(value as Currency) ? (value as Currency) : 'EUR';
}

/**
 * Build app state from whatever is in storage. Current data wins; otherwise
 * a legacy single-group save becomes one event so nobody loses their data.
 */
export function migrate(currentRaw: string | null, legacyRaw: string | null, now = new Date()): AppState {
  if (currentRaw) {
    try {
      const parsed = JSON.parse(currentRaw) as Partial<AppState>;
      if (Array.isArray(parsed.events)) {
        // Saves from before the friends list start it from everyone in their crews.
        const friends = Array.isArray(parsed.friends)
          ? parsed.friends.filter((f): f is string => typeof f === 'string')
          : friendsFromEvents(parsed.events);
        return { events: parsed.events, friends };
      }
    } catch {
      // Fall through to legacy data or an empty state.
    }
  }
  if (legacyRaw) {
    try {
      const old = JSON.parse(legacyRaw) as { people?: Person[]; expenses?: Expense[]; currency?: unknown };
      const people = Array.isArray(old.people) ? old.people : [];
      const expenses = Array.isArray(old.expenses) ? old.expenses : [];
      if (people.length > 0 || expenses.length > 0) {
        const event: SplitEvent = {
          id: newId(),
          name: 'My group',
          type: 'other',
          currency: asCurrency(old.currency),
          people,
          expenses,
          createdAt: now.toISOString(),
        };
        return { events: [event], friends: friendsFromEvents([event]) };
      }
    } catch {
      // Unreadable legacy data: start fresh.
    }
  }
  return { events: [], friends: [] };
}

function load(): AppState {
  try {
    return migrate(localStorage.getItem(KEY), localStorage.getItem(LEGACY_KEY));
  } catch {
    return { events: [], friends: [] };
  }
}

/** App state that survives page reloads via localStorage. */
export function usePersistentState() {
  const [state, setState] = useState<AppState>(load);
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      // Storage full or disabled: the app still works for this session.
    }
  }, [state]);
  return [state, setState] as const;
}
