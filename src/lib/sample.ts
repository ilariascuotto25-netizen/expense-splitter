import { createPerson, newId } from './people';
import type { SplitEvent } from './types';

/** A small weekend-trip example so first-time visitors can see the app working. */
export function sampleEvent(): SplitEvent {
  const names = ['Alex', 'Sam', 'Priya', 'Jordan'];
  const [a, b, c, d] = names.map(createPerson);
  const all = [a.id, b.id, c.id, d.id];
  const day = (n: number) => `2026-12-0${n}`;
  return {
    id: newId(),
    name: 'Ski weekend',
    type: 'trip',
    currency: 'EUR',
    createdAt: new Date().toISOString(),
    people: [a, b, c, d],
    expenses: [
      { id: newId(), description: 'Cabin rental', amount: 48000, paidBy: a.id, splitAmong: all, date: day(1) },
      { id: newId(), description: 'Groceries', amount: 8640, paidBy: b.id, splitAmong: all, date: day(1) },
      { id: newId(), description: 'Fuel', amount: 6200, paidBy: c.id, splitAmong: [a.id, c.id, d.id], date: day(2) },
      { id: newId(), description: 'Pizza night', amount: 5450, paidBy: d.id, splitAmong: all, date: day(2) },
      { id: newId(), description: 'Ski passes', amount: 15600, paidBy: b.id, splitAmong: [b.id, c.id], date: day(3) },
    ],
  };
}
