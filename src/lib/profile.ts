import type { User } from '@supabase/supabase-js';

/** Who's signed in, as shown in the top bar and on the Account page. */
export interface Profile {
  name: string | null;
  email: string | null;
  avatarUrl: string | null;
}

function text(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

/**
 * Google sign-in fills in the person's name and picture (as full_name/name and
 * avatar_url/picture). Email-link accounts have neither, so those stay null.
 */
export function profileOf(user: Pick<User, 'email' | 'user_metadata'> | null): Profile | null {
  if (!user) return null;
  const meta = user.user_metadata ?? {};
  return {
    name: text(meta.full_name) ?? text(meta.name),
    email: user.email ?? null,
    avatarUrl: text(meta.avatar_url) ?? text(meta.picture),
  };
}

/** "Sam Lee" → "Sam". Null for email-link accounts, which have no name. */
export function firstName(profile: Profile): string | null {
  return profile.name?.split(/\s+/)[0] ?? null;
}
