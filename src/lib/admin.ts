import { useEffect, useState } from 'react';
import { getSupabase } from './supabase';
import type { SplitEvent } from './types';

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
  owner_id: string;
  id: string;
  data: SplitEvent;
  updated_at: string;
}

export interface AccountRow {
  id: string;
  email: string | null;
  created_at: string;
  last_sign_in_at: string | null;
}

export interface AdminData {
  feedback: FeedbackRow[];
  groups: GroupRow[];
  accounts: AccountRow[];
}

/** Whether the signed-in person is an admin (null while checking). */
export function useIsAdmin(userId: string | null): boolean | null {
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  useEffect(() => {
    if (!userId) {
      setIsAdmin(false);
      return;
    }
    let cancelled = false;
    setIsAdmin(null);
    getSupabase()
      .then((supabase) => supabase.rpc('is_admin'))
      .then(({ data, error }) => {
        if (!cancelled) setIsAdmin(!error && data === true);
      })
      .catch(() => !cancelled && setIsAdmin(false));
    return () => {
      cancelled = true;
    };
  }, [userId]);
  return isAdmin;
}

/** Everything in the database, as an admin is allowed to see it. */
export async function loadAdminData(): Promise<AdminData> {
  const supabase = await getSupabase();
  const [feedback, groups, accounts] = await Promise.all([
    supabase.from('feedback').select('*').order('created_at', { ascending: false }),
    supabase.from('groups').select('owner_id, id, data, updated_at').order('updated_at', { ascending: false }),
    supabase.rpc('admin_accounts'),
  ]);
  const error = feedback.error ?? groups.error ?? accounts.error;
  if (error) throw new Error(error.message);
  return {
    feedback: (feedback.data ?? []) as FeedbackRow[],
    groups: (groups.data ?? []) as GroupRow[],
    accounts: (accounts.data ?? []) as AccountRow[],
  };
}

/** Money spent in a group, leaving out settle-up payments. */
export function groupSpent(group: SplitEvent): number {
  return group.expenses.filter((e) => e.kind !== 'payment').reduce((sum, e) => sum + e.amount, 0);
}

/** Headline numbers for the top of the admin page. */
export function summarize({ feedback, groups, accounts }: AdminData) {
  const ratings = feedback.map((f) => f.rating);
  return {
    accounts: accounts.length,
    groups: groups.length,
    expenses: groups.reduce((n, g) => n + g.data.expenses.filter((e) => e.kind !== 'payment').length, 0),
    feedback: feedback.length,
    averageRating: ratings.length ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10 : null,
  };
}

/** Number of groups each account has, keyed by account id. */
export function groupsPerAccount(groups: GroupRow[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const g of groups) counts.set(g.owner_id, (counts.get(g.owner_id) ?? 0) + 1);
  return counts;
}
