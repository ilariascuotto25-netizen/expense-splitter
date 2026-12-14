import { describe, expect, it, vi } from 'vitest';

vi.mock('./supabase', () => ({ SUPABASE_URL: 'https://x.supabase.co', getSupabase: vi.fn() }));

const { avatarUrlFor, coverCrop, mergeProfile, validateAvatarFile, validateDisplayName } = await import('./userProfile');

const google = { name: 'Sam Lee', email: 'sam@example.com', avatarUrl: 'https://google/pic' };

describe('mergeProfile', () => {
  it('uses the edited name and photo over Google’s', () => {
    expect(mergeProfile(google, { display_name: 'Sammy', avatar_path: 'u1/1.webp' })).toEqual({
      name: 'Sammy',
      email: 'sam@example.com',
      avatarUrl: 'https://x.supabase.co/storage/v1/object/public/avatars/u1/1.webp',
    });
  });

  it('falls back to Google when a field is empty', () => {
    expect(mergeProfile(google, { display_name: '  ', avatar_path: null })).toEqual(google);
    expect(mergeProfile(google, null)).toEqual(google);
    expect(mergeProfile(null, { display_name: 'x', avatar_path: null })).toBeNull();
  });
});

describe('validation', () => {
  it('limits the name length', () => {
    expect(validateDisplayName('Sam')).toBeNull();
    expect(validateDisplayName('')).toBeNull();
    expect(validateDisplayName('x'.repeat(51))).toMatch(/50/);
  });

  it('accepts photos only, up to 15 MB', () => {
    expect(validateAvatarFile({ type: 'image/jpeg', size: 1000 })).toBeNull();
    expect(validateAvatarFile({ type: 'application/pdf', size: 1000 })).toMatch(/photo/);
    expect(validateAvatarFile({ type: 'image/png', size: 16 * 1024 * 1024 })).toMatch(/too big/);
  });
});

it('crops to the centred square', () => {
  expect(coverCrop(400, 300)).toEqual({ sx: 50, sy: 0, side: 300 });
  expect(coverCrop(300, 500)).toEqual({ sx: 0, sy: 100, side: 300 });
});

it('encodes the photo path in the URL', () => {
  expect(avatarUrlFor('u 1/a b.webp')).toBe('https://x.supabase.co/storage/v1/object/public/avatars/u%201/a%20b.webp');
});
