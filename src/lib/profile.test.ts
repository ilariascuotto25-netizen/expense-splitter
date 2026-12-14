import { describe, expect, it } from 'vitest';
import { firstName, profileOf } from './profile';

describe('profileOf', () => {
  it('reads name and picture from a Google sign-in', () => {
    const p = profileOf({
      email: 'sam@example.com',
      user_metadata: { full_name: 'Sam Lee', avatar_url: 'https://example.com/a.png', picture: 'https://example.com/b.png' },
    });
    expect(p).toEqual({ name: 'Sam Lee', email: 'sam@example.com', avatarUrl: 'https://example.com/a.png' });
    expect(firstName(p!)).toBe('Sam');
  });

  it('falls back to the other Google field names', () => {
    expect(profileOf({ email: 'a@b.co', user_metadata: { name: 'Alex', picture: 'https://x/p.png' } })).toMatchObject({
      name: 'Alex',
      avatarUrl: 'https://x/p.png',
    });
  });

  it('has no name or picture for an email-link account', () => {
    const p = profileOf({ email: 'alex@example.com', user_metadata: {} });
    expect(p).toEqual({ name: null, email: 'alex@example.com', avatarUrl: null });
    expect(firstName(p!)).toBeNull();
    expect(profileOf(null)).toBeNull();
  });
});
