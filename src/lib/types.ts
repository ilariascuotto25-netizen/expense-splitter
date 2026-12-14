export interface Person {
  id: string;
  name: string;
  color: string;
}

export interface Expense {
  id: string;
  description: string;
  /** Amount in cents, always a positive integer. */
  amount: number;
  paidBy: string;
  /** IDs of the people sharing this expense equally. */
  splitAmong: string[];
  /** ISO date string (YYYY-MM-DD). */
  date: string;
  /** 'payment' marks a settle-up transfer rather than a shared cost. */
  kind?: 'expense' | 'payment';
}

export type Currency = 'EUR' | 'USD' | 'GBP';

export type EventType = 'trip' | 'household' | 'night-out' | 'dinner' | 'other';

/** A group of people sharing costs for one occasion: a trip, a flat, a night out. */
export interface SplitEvent {
  id: string;
  name: string;
  type: EventType;
  currency: Currency;
  people: Person[];
  expenses: Expense[];
  /** ISO timestamp. */
  createdAt: string;
}

export interface AppState {
  events: SplitEvent[];
  /** Friends' names saved from crews, to reuse in new groups. */
  friends: string[];
}

export interface Settlement {
  from: string;
  to: string;
  /** Amount in cents. */
  amount: number;
}
