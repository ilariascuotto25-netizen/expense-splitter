import { describe, expect, it } from 'vitest';
import { groupSpent, groupsPerAccount, summarize, type AdminData, type GroupRow } from './admin';
import type { SplitEvent } from './types';

const trip: SplitEvent = {
  id: 'g1',
  name: 'Trip',
  type: 'trip',
  currency: 'EUR',
  people: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  expenses: [
    { id: 'e1', description: 'Cabin', amount: 10000, paidBy: 'a', splitAmong: ['a', 'b'], date: '2026-01-01' },
    { id: 'e2', description: 'Food', amount: 2550, paidBy: 'b', splitAmong: ['a', 'b'], date: '2026-01-02' },
    { id: 'p1', description: 'Payment', amount: 3725, paidBy: 'a', splitAmong: ['b'], date: '2026-01-03', kind: 'payment' },
  ],
};

const row = (owner: string, id: string): GroupRow => ({ owner_id: owner, id, data: { ...trip, id }, updated_at: '' });

describe('admin helpers', () => {
  it('counts money spent without settle-up payments', () => {
    expect(groupSpent(trip)).toBe(12550);
  });

  it('summarizes the database', () => {
    const data: AdminData = {
      accounts: [{ id: 'u1', email: 'a@test.invalid', created_at: '', last_sign_in_at: null }],
      groups: [row('u1', 'g1'), row('u1', 'g2')],
      feedback: [
        { id: 1, created_at: '', rating: 5, topic: 'Design', message: 'Lovely app', name: null, email: null },
        { id: 2, created_at: '', rating: 4, topic: 'Other', message: 'Pretty good', name: null, email: null },
      ],
    };
    expect(summarize(data)).toEqual({ accounts: 1, groups: 2, expenses: 4, feedback: 2, averageRating: 4.5 });
    expect(summarize({ accounts: [], groups: [], feedback: [] }).averageRating).toBeNull();
  });

  it('counts groups per account', () => {
    const counts = groupsPerAccount([row('u1', 'a'), row('u2', 'b'), row('u1', 'c')]);
    expect(counts.get('u1')).toBe(2);
    expect(counts.get('u2')).toBe(1);
  });
});
