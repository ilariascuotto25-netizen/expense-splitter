import { useEffect, useState } from 'react';
import { createEvent } from './events';
import { feedbackRow, type FeedbackInput } from './feedback';
import { getSupabase } from './supabase';
import type { Currency, EventType, SplitEvent } from './types';

/*
 * Data for the admin page. For the course demo the page needs no sign-in, so
 * the database lets anyone run these (see supabase/migrations/*open_admin_crud.sql).
 */

export interface FeedbackRow {
  id: number;
  created_at: string;
  rating: number;
  topic: string;
  message: string;
  name: string | null;
  email: string | null;
}

export interface GroupRow {
  row_id: string;
  /** The account that syncs this group, or null for groups made on the admin page. */
  owner_id: string | null;
  id: string;
  data: SplitEvent;
  updated_at: string;
}

export interface AdminData {
  feedback: FeedbackRow[];
  groups: GroupRow[];
  /** Number of accounts; null if it couldn't be counted. */
  users: number | null;
}

/** The parts of a group the admin page can edit. People and expenses are edited in the app itself. */
export interface GroupInput {
  name: string;
  type: EventType;
  currency: Currency;
}

function check<T extends { error: { message: string } | null }>(result: T): T {
  if (result.error) throw new Error(result.error.message);
  return result;
}

// ---------- Read ----------

export async function loadAdminData(): Promise<AdminData> {
  const supabase = await getSupabase();
  const [feedback, groups, users] = await Promise.all([
    supabase.from('feedback').select('*').order('created_at', { ascending: false }),
    supabase.from('groups').select('row_id, owner_id, id, data, updated_at').order('updated_at', { ascending: false }),
    // Only a number, open to everyone; the list of accounts itself stays admin-only.
    supabase.rpc('user_count'),
  ]);
  check(feedback);
  check(groups);
  if (users.error) console.warn('Users not counted', users.error.message);
  return {
    feedback: (feedback.data ?? []) as FeedbackRow[],
    groups: (groups.data ?? []) as GroupRow[],
    users: users.error || users.data === null ? null : Number(users.data),
  };
}

// ---------- Feedback: create, update, delete ----------

export async function createFeedback(input: FeedbackInput): Promise<void> {
  check(await (await getSupabase()).from('feedback').insert(feedbackRow(input)));
}

/**
 * The database quietly skips rows someone isn't allowed to change, so a change
 * that touched nothing means "not allowed" (or the row is already gone).
 */
function changedSomething(result: { data: unknown[] | null; error: { message: string } | null }) {
  check(result);
  if (!result.data?.length) throw new Error('Not allowed: only admins can change this');
}

export async function updateFeedback(id: number, input: FeedbackInput): Promise<void> {
  changedSomething(await (await getSupabase()).from('feedback').update(feedbackRow(input)).eq('id', id).select('id'));
}

export async function deleteFeedback(id: number): Promise<void> {
  changedSomething(await (await getSupabase()).from('feedback').delete().eq('id', id).select('id'));
}

// ---------- Groups: create, update, delete ----------

/** Split "Ana, Ben,  Cleo" into ["Ana", "Ben", "Cleo"]. */
export function parsePeople(text: string): string[] {
  return text
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean);
}

export async function createGroup(input: GroupInput, people: string[]): Promise<void> {
  const group = createEvent({ ...input, people });
  check(await (await getSupabase()).from('groups').insert({ owner_id: null, id: group.id, data: group }));
}

/** Change a group's name, type or currency, keeping its people and expenses. */
export function applyGroupEdit(group: SplitEvent, input: GroupInput): SplitEvent {
  return { ...group, name: input.name.trim(), type: input.type, currency: input.currency };
}

export async function updateGroup(row: GroupRow, input: GroupInput): Promise<void> {
  const data = applyGroupEdit(row.data, input);
  changedSomething(
    await (await getSupabase())
      .from('groups')
      .update({ data, updated_at: new Date().toISOString() })
      .eq('row_id', row.row_id)
      .select('row_id'),
  );
}

export async function deleteGroup(row: GroupRow): Promise<void> {
  changedSomething(await (await getSupabase()).from('groups').delete().eq('row_id', row.row_id).select('row_id'));
}

// ---------- Summaries ----------

/** Money spent in a group, leaving out settle-up payments. */
export function groupSpent(group: SplitEvent): number {
  return group.expenses.filter((e) => e.kind !== 'payment').reduce((sum, e) => sum + e.amount, 0);
}

/** Headline numbers for the top of the admin page. */
export function summarize({ feedback, groups, users }: AdminData) {
  const ratings = feedback.map((f) => f.rating);
  return {
    users,
    groups: groups.length,
    expenses: groups.reduce((n, g) => n + g.data.expenses.filter((e) => e.kind !== 'payment').length, 0),
    feedback: feedback.length,
    averageRating: ratings.length ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10 : null,
  };
}

// ---------- Search and filters ----------

/** Lower-case and drop accents, so "cafe" finds "Café". */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

/** True when every word of the query appears somewhere in the given fields. */
function matches(query: string, fields: (string | null | undefined)[]): boolean {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = normalize(fields.filter(Boolean).join(' '));
  return words.every((w) => haystack.includes(w));
}

export interface FeedbackFilter {
  query: string;
  rating: number | 'all';
  topic: string;
}

export const ALL_FEEDBACK: FeedbackFilter = { query: '', rating: 'all', topic: 'all' };

/** Search message, name, email and topic; narrow by rating and topic. */
export function filterFeedback(rows: FeedbackRow[], f: FeedbackFilter): FeedbackRow[] {
  return rows.filter(
    (r) =>
      (f.rating === 'all' || r.rating === f.rating) &&
      (f.topic === 'all' || r.topic === f.topic) &&
      matches(f.query, [r.message, r.name, r.email, r.topic]),
  );
}

export interface GroupFilter {
  query: string;
  type: EventType | 'all';
  currency: Currency | 'all';
  savedBy: 'all' | 'user' | 'admin';
}

export const ALL_GROUPS: GroupFilter = { query: '', type: 'all', currency: 'all', savedBy: 'all' };

/** Search group names, people and expense descriptions; narrow by type, currency and who saved it. */
export function filterGroups(rows: GroupRow[], f: GroupFilter): GroupRow[] {
  return rows.filter(
    (r) =>
      (f.type === 'all' || r.data.type === f.type) &&
      (f.currency === 'all' || r.data.currency === f.currency) &&
      (f.savedBy === 'all' || (f.savedBy === 'user') === Boolean(r.owner_id)) &&
      matches(f.query, [r.data.name, ...r.data.people.map((p) => p.name), ...r.data.expenses.map((e) => e.description)]),
  );
}

/** True when a filter differs from showing everything. */
export function isFiltering<T extends object>(filter: T, all: T): boolean {
  return (Object.keys(all) as (keyof T)[]).some((k) => filter[k] !== all[k]);
}

// ---------- Users (admins only) ----------

export interface UserRow {
  id: string;
  email: string | null;
  name: string | null;
  avatar_url: string | null;
  /** Photo uploaded on their profile page, if any; it wins over avatar_url. */
  avatar_path?: string | null;
  /** How they sign in: 'google', 'email' or both. */
  providers: string[];
  is_admin: boolean;
  created_at: string;
  last_sign_in_at: string | null;
}

/**
 * Whether the signed-in person is an admin: null while first checking, false when signed out.
 * Checked again whenever the tab comes back into view, so someone made (or no longer) an
 * admin from another account sees the change without reloading.
 */
export function useIsAdmin(userId: string | null, ready: boolean): boolean | null {
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  useEffect(() => {
    if (!ready) return;
    if (!userId) {
      setIsAdmin(false);
      return;
    }
    let cancelled = false;
    setIsAdmin(null);
    const check = () =>
      getSupabase()
        .then((supabase) => supabase.rpc('is_admin'))
        .then(({ data, error }) => {
          // Keep the last answer if the check itself fails (e.g. offline).
          if (!cancelled && !error) setIsAdmin(data === true);
          else if (!cancelled) setIsAdmin((prev) => prev ?? false);
        })
        .catch(() => !cancelled && setIsAdmin((prev) => prev ?? false));
    const onVisible = () => document.visibilityState === 'visible' && check();
    check();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [userId, ready]);
  return isAdmin;
}

/** Everyone who has signed in. The database refuses anyone who isn't an admin. */
export async function loadUsers(): Promise<UserRow[]> {
  const { data, error } = await (await getSupabase()).rpc('admin_users');
  if (error) throw new Error(error.message);
  return (data ?? []) as UserRow[];
}

export interface UserFilter {
  query: string;
  provider: 'all' | 'google' | 'email';
}

export const ALL_USERS: UserFilter = { query: '', provider: 'all' };

/** Search names and emails; narrow by how people sign in. */
export function filterUsers(rows: UserRow[], f: UserFilter): UserRow[] {
  return rows.filter(
    (u) => (f.provider === 'all' || u.providers.includes(f.provider)) && matches(f.query, [u.name, u.email]),
  );
}

/** Number of groups each account has saved, keyed by account id. */
export function groupsPerUser(groups: GroupRow[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const g of groups) if (g.owner_id) counts.set(g.owner_id, (counts.get(g.owner_id) ?? 0) + 1);
  return counts;
}

/** Make someone an admin, or take it away. The database refuses non-admins and changes to your own role. */
export async function setUserRole(userId: string, makeAdmin: boolean): Promise<void> {
  const { error } = await (await getSupabase()).rpc('admin_set_role', { target: userId, make_admin: makeAdmin });
  if (error) throw new Error(error.message);
}
