import { describe, expect, it } from 'vitest';
import { diffGroups, mergeGroups, snapshotOf } from './sync';
import type { SplitEvent } from './types';

function group(id: string, name = id, createdAt = '2026-01-01T00:00:00.000Z'): SplitEvent {
  return { id, name, type: 'trip', currency: 'EUR', people: [], expenses: [], createdAt };
}

describe('mergeGroups', () => {
  it('keeps the account’s copy and uploads groups only this browser has', () => {
    const local = [group('a', 'Local A'), group('b', 'Only here', '2026-02-01T00:00:00.000Z')];
    const remote = [group('a', 'Account A')];
    const { merged, toUpload } = mergeGroups(local, remote);
    expect(merged.map((g) => g.name)).toEqual(['Account A', 'Only here']);
    expect(toUpload.map((g) => g.id)).toEqual(['b']);
  });

  it('orders groups by when they were created', () => {
    const { merged } = mergeGroups([group('new', 'new', '2026-03-01T00:00:00.000Z')], [group('old', 'old', '2025-01-01T00:00:00.000Z')]);
    expect(merged.map((g) => g.id)).toEqual(['old', 'new']);
  });
});

describe('diffGroups', () => {
  it('finds new, changed and deleted groups, and ignores unchanged ones', () => {
    const saved = snapshotOf([group('same'), group('edited'), group('gone')]);
    const now = [group('same'), group('edited', 'Renamed'), group('added')];
    const { upserts, deletes } = diffGroups(saved, now);
    expect(upserts.map((g) => g.id)).toEqual(['edited', 'added']);
    expect(deletes).toEqual(['gone']);
  });

  it('reports nothing when nothing changed', () => {
    const events = [group('a'), group('b')];
    expect(diffGroups(snapshotOf(events), events)).toEqual({ upserts: [], deletes: [] });
  });
});
