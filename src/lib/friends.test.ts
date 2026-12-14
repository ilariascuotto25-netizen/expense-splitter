import { describe, expect, it, vi } from 'vitest';

vi.mock('./supabase', () => ({ getSupabase: vi.fn() }));

const { addFriends, friendNameProblem, friendsFromEvents, removeFriend, renameFriend, sortFriends } =
  await import('./friends');

describe('friends list', () => {
  it('adds new names once, ignoring case and extra spaces', () => {
    expect(addFriends(['Ana'], ['ana', ' Ben  Lee ', 'Ben lee', ''])).toEqual(['Ana', 'Ben Lee']);
  });

  it('returns the same list when nothing is new', () => {
    const list = ['Ana'];
    expect(addFriends(list, ['ANA'])).toBe(list);
  });

  it('explains why a name can’t be saved', () => {
    expect(friendNameProblem(['Ana'], '  ')).toBe('Type a name first');
    expect(friendNameProblem(['Ana'], 'ana')).toBe('ana is already saved');
    expect(friendNameProblem(['Ana'], 'x'.repeat(31))).toMatch(/30/);
    expect(friendNameProblem(['Ana'], 'Ben')).toBeNull();
    // Renaming Ana to ANA is fine; renaming Ben to Ana isn't.
    expect(friendNameProblem(['Ana', 'Ben'], 'ANA', 'Ana')).toBeNull();
    expect(friendNameProblem(['Ana', 'Ben'], 'Ana', 'Ben')).toMatch(/already/);
  });

  it('renames and removes', () => {
    expect(renameFriend(['Ana', 'Ben'], 'Ben', ' Benny ')).toEqual(['Ana', 'Benny']);
    expect(removeFriend(['Ana', 'Ben'], 'Ana')).toEqual(['Ben']);
  });

  it('starts from everyone in existing crews', () => {
    const events = [
      { people: [{ name: 'Ana' }, { name: 'Ben' }] },
      { people: [{ name: 'ana' }, { name: 'Cleo' }] },
    ] as never;
    expect(friendsFromEvents(events)).toEqual(['Ana', 'Ben', 'Cleo']);
  });

  it('sorts alphabetically, ignoring case', () => {
    expect(sortFriends(['cleo', 'Ben', 'ana'])).toEqual(['ana', 'Ben', 'cleo']);
  });
});
