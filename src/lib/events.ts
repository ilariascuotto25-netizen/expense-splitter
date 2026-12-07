import { createPerson, newId } from './people';
import { computeBalances, computeSettlements } from './settle';
import type { Currency, EventType, Settlement, SplitEvent } from './types';

export const EVENT_TYPES: { value: EventType; label: string }[] = [
  { value: 'trip', label: 'Trip' },
  { value: 'household', label: 'Household' },
  { value: 'night-out', label: 'Night out' },
  { value: 'dinner', label: 'Dinner' },
  { value: 'other', label: 'Other' },
];

export function eventTypeLabel(type: EventType): string {
  return EVENT_TYPES.find((t) => t.value === type)?.label ?? 'Other';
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
