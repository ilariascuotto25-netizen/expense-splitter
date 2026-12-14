import { describe, expect, it } from 'vitest';
import {
  ALL_FEEDBACK,
  ALL_GROUPS,
  applyGroupEdit,
  filterFeedback,
  filterGroups,
  filterUsers,
  groupsPerUser,
  groupSpent,
  isFiltering,
  parsePeople,
  summarize,
  type AdminData,
  type GroupRow,
} from './admin';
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
      users: 3,
    };
    expect(summarize(data)).toEqual({ users: 3, groups: 2, expenses: 4, feedback: 2, averageRating: 4.5 });
    expect(summarize({ groups: [], feedback: [], users: null })).toMatchObject({ users: null, averageRating: null });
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

describe('search and filters', () => {
  const fb = [
    { id: 1, created_at: '', rating: 5, topic: 'Design', message: 'Love the café colours', name: 'Sam', email: 'sam@example.com' },
    { id: 2, created_at: '', rating: 2, topic: 'Something’s broken', message: 'Settle up button froze', name: null, email: null },
    { id: 3, created_at: '', rating: 5, topic: 'Idea for a feature', message: 'Split by percentage please', name: 'Alex', email: null },
  ];

  it('finds feedback by any word, ignoring case and accents', () => {
    expect(filterFeedback(fb, { ...ALL_FEEDBACK, query: 'CAFE' }).map((r) => r.id)).toEqual([1]);
    expect(filterFeedback(fb, { ...ALL_FEEDBACK, query: 'sam love' }).map((r) => r.id)).toEqual([1]);
    expect(filterFeedback(fb, { ...ALL_FEEDBACK, query: 'example.com' }).map((r) => r.id)).toEqual([1]);
    expect(filterFeedback(fb, ALL_FEEDBACK)).toHaveLength(3);
  });

  it('narrows feedback by rating and topic', () => {
    expect(filterFeedback(fb, { ...ALL_FEEDBACK, rating: 5 }).map((r) => r.id)).toEqual([1, 3]);
    expect(filterFeedback(fb, { ...ALL_FEEDBACK, rating: 5, topic: 'Design' }).map((r) => r.id)).toEqual([1]);
    expect(filterFeedback(fb, { ...ALL_FEEDBACK, rating: 2, query: 'percentage' })).toEqual([]);
  });

  it('finds groups by name, people or expense, and narrows by type, currency and who saved them', () => {
    const groups = [row('g1'), { ...row('g2', null), data: { ...trip, id: 'g2', name: 'Flat', type: 'household' as const, currency: 'GBP' as const } }];
    expect(filterGroups(groups, { ...ALL_GROUPS, query: 'ana' })).toHaveLength(2);
    expect(filterGroups(groups, { ...ALL_GROUPS, query: 'cabin' })).toHaveLength(2);
    expect(filterGroups(groups, { ...ALL_GROUPS, query: 'flat' }).map((g) => g.id)).toEqual(['g2']);
    expect(filterGroups(groups, { ...ALL_GROUPS, type: 'trip' }).map((g) => g.id)).toEqual(['g1']);
    expect(filterGroups(groups, { ...ALL_GROUPS, currency: 'GBP' }).map((g) => g.id)).toEqual(['g2']);
    expect(filterGroups(groups, { ...ALL_GROUPS, savedBy: 'admin' }).map((g) => g.id)).toEqual(['g2']);
    expect(filterGroups(groups, { ...ALL_GROUPS, savedBy: 'user' }).map((g) => g.id)).toEqual(['g1']);
  });

  it('knows when a filter is active', () => {
    expect(isFiltering(ALL_GROUPS, ALL_GROUPS)).toBe(false);
    expect(isFiltering({ ...ALL_GROUPS, type: 'trip' }, ALL_GROUPS)).toBe(true);
  });
});

describe('users', () => {
  const users = [
    { id: 'u1', email: 'sam@gmail.com', name: 'Sam Lee', avatar_url: null, providers: ['email', 'google'], is_admin: true, created_at: '', last_sign_in_at: null },
    { id: 'u2', email: 'alex@example.com', name: null, avatar_url: null, providers: ['email'], is_admin: false, created_at: '', last_sign_in_at: null },
  ];

  it('searches names and emails and filters by sign-in method', () => {
    expect(filterUsers(users, { query: 'lee', provider: 'all' }).map((u) => u.id)).toEqual(['u1']);
    expect(filterUsers(users, { query: 'example', provider: 'all' }).map((u) => u.id)).toEqual(['u2']);
    expect(filterUsers(users, { query: '', provider: 'google' }).map((u) => u.id)).toEqual(['u1']);
    expect(filterUsers(users, { query: '', provider: 'email' })).toHaveLength(2);
  });

  it('counts saved groups per user, ignoring groups made on the admin page', () => {
    const counts = groupsPerUser([row('a', 'u1'), row('b', 'u1'), row('c', null)]);
    expect(counts.get('u1')).toBe(2);
    expect(counts.size).toBe(1);
  });
});
