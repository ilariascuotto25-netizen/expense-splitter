/**
 * Feedback is sent to Formspree (https://formspree.io), a free form service, so
 * the app needs no server of its own. Paste your form's endpoint here; it looks
 * like https://formspree.io/f/abcdwxyz. Until it is set, the form explains that
 * feedback isn't connected yet instead of failing silently.
 */
export const FEEDBACK_ENDPOINT = '';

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

export async function sendFeedback(input: FeedbackInput, endpoint = FEEDBACK_ENDPOINT): Promise<void> {
  if (!endpoint) throw new Error('not-configured');
  const rating = RATINGS.find((r) => r.value === input.rating);
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      name: input.name.trim() || 'Anonymous',
      email: input.email.trim() || undefined,
      rating: rating ? `${input.rating}/5 ${rating.label}` : undefined,
      topic: input.topic,
      message: input.message.trim(),
      _subject: `Splitzy feedback: ${input.topic}`,
    }),
  });
  if (!res.ok) throw new Error(`status-${res.status}`);
}
