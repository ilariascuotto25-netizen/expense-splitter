import { describe, expect, it } from 'vitest';
import { validateFeedback, type FeedbackInput } from './feedback';

const valid: FeedbackInput = { name: '', email: '', rating: 4, topic: 'Design', message: 'Love the new look!' };

describe('validateFeedback', () => {
  it('accepts a rating and a message, with name and email optional', () => {
    expect(validateFeedback(valid)).toEqual({});
    expect(validateFeedback({ ...valid, name: 'Sam', email: 'sam@example.com' })).toEqual({});
  });

  it('requires a rating and a long enough message', () => {
    const errors = validateFeedback({ ...valid, rating: null, message: '  hi ' });
    expect(errors.rating).toBeDefined();
    expect(errors.message).toMatch(/at least/);
    expect(validateFeedback({ ...valid, message: '' }).message).toBe('Write a message');
  });

  it('checks the email only when one is given', () => {
    expect(validateFeedback({ ...valid, email: 'not-an-email' }).email).toBeDefined();
  });
});
