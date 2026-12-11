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
  const [feedback, groups] = await Promise.all([
    supabase.from('feedback').select('*').order('created_at', { ascending: false }),
    supabase.from('groups').select('row_id, owner_id, id, data, updated_at').order('updated_at', { ascending: false }),
  ]);
  check(feedback);
  check(groups);
  return { feedback: (feedback.data ?? []) as FeedbackRow[], groups: (groups.data ?? []) as GroupRow[] };
}

// ---------- Feedback: create, update, delete ----------

export async function createFeedback(input: FeedbackInput): Promise<void> {
  check(await (await getSupabase()).from('feedback').insert(feedbackRow(input)));
}

export async function updateFeedback(id: number, input: FeedbackInput): Promise<void> {
  check(await (await getSupabase()).from('feedback').update(feedbackRow(input)).eq('id', id));
}

export async function deleteFeedback(id: number): Promise<void> {
  check(await (await getSupabase()).from('feedback').delete().eq('id', id));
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
  check(
    await (await getSupabase())
      .from('groups')
      .update({ data, updated_at: new Date().toISOString() })
      .eq('row_id', row.row_id),
  );
}

export async function deleteGroup(row: GroupRow): Promise<void> {
  check(await (await getSupabase()).from('groups').delete().eq('row_id', row.row_id));
}

// ---------- Summaries ----------

/** Money spent in a group, leaving out settle-up payments. */
export function groupSpent(group: SplitEvent): number {
  return group.expenses.filter((e) => e.kind !== 'payment').reduce((sum, e) => sum + e.amount, 0);
}

/** Headline numbers for the top of the admin page. */
export function summarize({ feedback, groups }: AdminData) {
  const ratings = feedback.map((f) => f.rating);
  return {
    groups: groups.length,
    expenses: groups.reduce((n, g) => n + g.data.expenses.filter((e) => e.kind !== 'payment').length, 0),
    feedback: feedback.length,
    averageRating: ratings.length ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10 : null,
  };
}
