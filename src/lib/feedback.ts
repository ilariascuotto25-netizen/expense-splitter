import { getSupabase } from './supabase';

export const RATINGS = [
  { value: 1, emoji: '😞', label: 'Frustrating' },
  { value: 2, emoji: '😕', label: 'Meh' },
  { value: 3, emoji: '😐', label: 'Okay' },
  { value: 4, emoji: '🙂', label: 'Good' },
  { value: 5, emoji: '😍', label: 'Love it' },
] as const;

export const TOPICS = ['Something’s broken', 'Idea for a feature', 'Design', 'Other'] as const;

export const MESSAGE_MIN = 10;
export const MESSAGE_MAX = 1000;

export interface FeedbackInput {
  name: string;
  email: string;
  rating: number | null;
  topic: string;
  message: string;
}

export type FeedbackErrors = Partial<Record<'email' | 'rating' | 'message', string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Name and email are optional; a rating and a message of some substance are required. */
export function validateFeedback(input: FeedbackInput): FeedbackErrors {
  const errors: FeedbackErrors = {};
  const email = input.email.trim();
  const message = input.message.trim();
  if (email && !EMAIL.test(email)) errors.email = 'That email doesn’t look right';
  if (input.rating === null) errors.rating = 'Pick how it’s going';
  if (!message) errors.message = 'Write a message';
  else if (message.length < MESSAGE_MIN) errors.message = `A little more, please: at least ${MESSAGE_MIN} characters`;
  else if (message.length > MESSAGE_MAX) errors.message = `Keep it under ${MESSAGE_MAX} characters`;
  return errors;
}

/** The row saved in the Supabase `feedback` table. */
export function feedbackRow(input: FeedbackInput) {
  return {
    rating: input.rating,
    topic: input.topic,
    message: input.message.trim(),
    name: input.name.trim() || null,
    email: input.email.trim() || null,
  };
}

/** Saves the feedback to Supabase; read it in the dashboard's Table Editor. */
export async function sendFeedback(input: FeedbackInput): Promise<void> {
  const supabase = await getSupabase();
  const { error } = await supabase.from('feedback').insert(feedbackRow(input));
  if (error) throw new Error(error.message);
}
