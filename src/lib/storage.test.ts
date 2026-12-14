import { describe, expect, it } from 'vitest';
import { migrate } from './storage';

describe('migrate', () => {
  it('reads current data as-is', () => {
    const events = [{ id: 'e1', name: 'Trip', type: 'trip', currency: 'EUR', people: [], expenses: [], createdAt: 'x' }];
    expect(migrate(JSON.stringify({ events }), null)).toEqual({ events, friends: [] });
    expect(migrate(JSON.stringify({ events, friends: ['Ana'] }), null)).toEqual({ events, friends: ['Ana'] });
  });

  it('turns a legacy single group into one event', () => {
    const legacy = {
      currency: 'GBP',
      people: [{ id: 'a', name: 'A', color: '#000' }],
      expenses: [{ id: 'x', description: 'Tea', amount: 100, paidBy: 'a', splitAmong: ['a'], date: '2026-01-01' }],
    };
    const { events } = migrate(null, JSON.stringify(legacy));
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ name: 'My group', currency: 'GBP', people: legacy.people, expenses: legacy.expenses });
  });

  it('ignores empty legacy data and broken JSON', () => {
    expect(migrate(null, JSON.stringify({ people: [], expenses: [] }))).toEqual({ events: [], friends: [] });
    expect(migrate('{oops', '{oops')).toEqual({ events: [], friends: [] });
  });
});
