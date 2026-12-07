import { createPerson, newId } from './people';
import { computeBalances, computeSettlements } from './settle';
import { todayISO } from './format';
import type { Currency, EventType, Expense, Settlement, SplitEvent } from './types';

export const EVENT_TYPES: { value: EventType; label: string; emoji: string }[] = [
  { value: 'trip', label: 'Trip', emoji: '✈️' },
  { value: 'household', label: 'Household', emoji: '🏠' },
  { value: 'night-out', label: 'Night out', emoji: '🍸' },
  { value: 'dinner', label: 'Dinner', emoji: '🍝' },
  { value: 'other', label: 'Other', emoji: '✨' },
];

export function eventTypeLabel(type: EventType): string {
  return EVENT_TYPES.find((t) => t.value === type)?.label ?? 'Other';
}

export function eventTypeEmoji(type: EventType): string {
  return EVENT_TYPES.find((t) => t.value === type)?.emoji ?? '✨';
}

export function createEvent(input: { name: string; type: EventType; currency: Currency; people: string[] }): SplitEvent {
  return {
    id: newId(),
    name: input.name.trim(),
    type: input.type,
    currency: input.currency,
    people: input.people.map((name, i) => createPerson(name, i)),
    expenses: [],
    createdAt: new Date().toISOString(),
  };
}

export function balancesFor(event: SplitEvent): Map<string, number> {
  return computeBalances(
    event.people.map((p) => p.id),
    event.expenses,
  );
}

export function settlementsFor(event: SplitEvent): Settlement[] {
  return computeSettlements(balancesFor(event));
}

/**
 * The expense that records a settle-up payment. The debtor (`from`) pays the
 * creditor (`to`), so `from` is the payer and `to` is the only one "sharing" it.
 */
export function paymentFor(s: Settlement, fromName: string, toName: string, date = todayISO()): Expense {
  return {
    id: newId(),
    description: `${fromName} paid ${toName}`,
    amount: s.amount,
    paidBy: s.from,
    splitAmong: [s.to],
    date,
    kind: 'payment',
  };
}
