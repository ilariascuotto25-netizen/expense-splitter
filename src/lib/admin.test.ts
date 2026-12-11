import { describe, expect, it } from 'vitest';
import { applyGroupEdit, groupSpent, parsePeople, summarize, type AdminData, type GroupRow } from './admin';
import type { SplitEvent } from './types';

const trip: SplitEvent = {
  id: 'g1',
  name: 'Trip',
  type: 'trip',
  currency: 'EUR',
  people: [{ id: 'a', name: 'Ana', color: '#000' }],
  createdAt: '2026-01-01T00:00:00.000Z',
  expenses: [
    { id: 'e1', description: 'Cabin', amount: 10000, paidBy: 'a', splitAmong: ['a', 'b'], date: '2026-01-01' },
    { id: 'e2', description: 'Food', amount: 2550, paidBy: 'b', splitAmong: ['a', 'b'], date: '2026-01-02' },
    { id: 'p1', description: 'Payment', amount: 3725, paidBy: 'a', splitAmong: ['b'], date: '2026-01-03', kind: 'payment' },
  ],
};

const row = (id: string, owner: string | null = 'u1'): GroupRow => ({
  row_id: `r-${id}`,
  owner_id: owner,
  id,
  data: { ...trip, id },
  updated_at: '',
});

describe('admin helpers', () => {
  it('counts money spent without settle-up payments', () => {
    expect(groupSpent(trip)).toBe(12550);
  });

  it('summarizes the database', () => {
    const data: AdminData = {
      groups: [row('g1'), row('g2', null)],
      feedback: [
        { id: 1, created_at: '', rating: 5, topic: 'Design', message: 'Lovely app', name: null, email: null },
        { id: 2, created_at: '', rating: 4, topic: 'Other', message: 'Pretty good', name: null, email: null },
      ],
    };
    expect(summarize(data)).toEqual({ groups: 2, expenses: 4, feedback: 2, averageRating: 4.5 });
    expect(summarize({ groups: [], feedback: [] }).averageRating).toBeNull();
  });

  it('reads a comma-separated list of people', () => {
    expect(parsePeople(' Ana, Ben,,  Cleo ,')).toEqual(['Ana', 'Ben', 'Cleo']);
    expect(parsePeople('   ')).toEqual([]);
  });

  it('edits name, type and currency but keeps people and expenses', () => {
    const edited = applyGroupEdit(trip, { name: '  Lisbon ', type: 'dinner', currency: 'GBP' });
    expect(edited).toMatchObject({ name: 'Lisbon', type: 'dinner', currency: 'GBP', id: 'g1' });
    expect(edited.people).toBe(trip.people);
    expect(edited.expenses).toBe(trip.expenses);
  });
});
