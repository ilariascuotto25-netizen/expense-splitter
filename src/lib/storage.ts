import { useEffect, useState } from 'react';
import type { AppState } from './types';

const KEY = 'splitzy:v1';

const EMPTY: AppState = { people: [], expenses: [], currency: 'EUR' };

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    return {
      people: Array.isArray(parsed.people) ? parsed.people : [],
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
      currency: parsed.currency ?? 'EUR',
    };
  } catch {
    return EMPTY;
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
