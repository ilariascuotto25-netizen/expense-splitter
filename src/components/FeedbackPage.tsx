import { useRef, useState, type FormEvent } from 'react';
import {
  MESSAGE_MAX,
  RATINGS,
  TOPICS,
  sendFeedback,
  validateFeedback,
  type FeedbackErrors,
  type FeedbackInput,
} from '../lib/feedback';
import { routes } from '../lib/router';

type Status = 'idle' | 'sending' | 'sent' | 'error';

const EMPTY: FeedbackInput = { name: '', email: '', rating: null, topic: TOPICS[0], message: '' };

export function FeedbackPage() {
  const [input, setInput] = useState<FeedbackInput>(EMPTY);
  const [errors, setErrors] = useState<FeedbackErrors>({});
  const [status, setStatus] = useState<Status>('idle');
  const [failure, setFailure] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const formRef = useRef<HTMLFormElement>(null);
  const thanksRef = useRef<HTMLHeadingElement>(null);

  function update<K extends keyof FeedbackInput>(key: K, value: FeedbackInput[K]) {
    setInput((prev) => ({ ...prev, [key]: value }));
    if (key in errors) setErrors((prev) => ({ ...prev, [key]: undefined }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const found = validateFeedback(input);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      // Move focus to the first field that needs attention.
      // Wait a frame so the error marks are on the page before looking for them.
      requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    // Bots fill in the hidden field; pretend it worked and send nothing.
    if (honeypot) {
      setStatus('sent');
      return;
    }
    setStatus('sending');
    try {
      await sendFeedback(input);
      setStatus('sent');
      requestAnimationFrame(() => thanksRef.current?.focus());
    } catch (err) {
      setFailure(
        err instanceof Error && err.message === 'not-configured'
          ? 'Feedback isn’t connected yet, so this message wasn’t sent.'
          : 'Couldn’t send your feedback. Check your connection and try again.',
      );
      setStatus('error');
    }
  }

  function reset() {
    setInput(EMPTY);
    setErrors({});
    setStatus('idle');
  }

  const length = input.message.trim().length;

  return (
    <div className="feedback-page">
      <a className="back-link" href={routes.home}>
        <span aria-hidden="true">←</span> All groups
      </a>

      <header className="page-header">
        <p className="hero__eyebrow">Feedback</p>
        <h1 id="page-title" tabIndex={-1}>
          How’s Splitzy working for you?
        </h1>
        <p className="page-header__meta">Bugs, ideas, or just a thumbs up. Every message is read.</p>
      </header>

      {status === 'sent' ? (
        <section className="card feedback-thanks" aria-labelledby="thanks-heading">
          <svg className="all-square__check" viewBox="0 0 48 48" width="56" height="56" aria-hidden="true">
            <circle cx="24" cy="24" r="22" />
            <path d="M15 24.5l6 6 12-13" />
          </svg>
          <h2 id="thanks-heading" ref={thanksRef} tabIndex={-1}>
            Thanks{input.name.trim() ? `, ${input.name.trim()}` : ''}!
          </h2>
          <p className="muted">
            Your feedback is on its way.
            {input.email.trim() ? ' If it needs a reply, you’ll hear back by email.' : ''}
          </p>
          <div className="feedback-thanks__actions">
            <a className="btn btn--primary btn--lg" href={routes.home}>
              Back to your groups
            </a>
            <button type="button" className="btn btn--outline btn--lg" onClick={reset}>
              Send more feedback
            </button>
          </div>
        </section>
      ) : (
        <form ref={formRef} className="card feedback-form" onSubmit={handleSubmit} noValidate aria-busy={status === 'sending'}>
          <fieldset className="field" aria-describedby={errors.rating ? 'rating-error' : undefined}>
            <legend>
              How’s it going? <span className="required-mark" aria-hidden="true">*</span>
              <span className="visually-hidden"> (required)</span>
            </legend>
            <div className="rating-options">
              {RATINGS.map((r, i) => (
                <label key={r.value} className={`type-option rating-option${input.rating === r.value ? ' type-option--on' : ''}`}>
                  <input
                    type="radio"
                    name="rating"
                    value={r.value}
                    checked={input.rating === r.value}
                    onChange={() => update('rating', r.value)}
                    aria-invalid={i === 0 && errors.rating ? true : undefined}
                  />
                  <span className="type-option__emoji" aria-hidden="true">
                    {r.emoji}
                  </span>
                  {r.label}
                </label>
              ))}
            </div>
            {errors.rating && (
              <p id="rating-error" className="field-error">
                {errors.rating}
              </p>
            )}
          </fieldset>

          <fieldset className="field">
            <legend>What’s it about?</legend>
            <div className="split__options">
              {TOPICS.map((t) => (
                <label key={t} className={`toggle toggle--plain${input.topic === t ? ' toggle--on' : ''}`}>
                  <input type="radio" name="topic" value={t} checked={input.topic === t} onChange={() => update('topic', t)} />
                  {t}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="field">
            <label htmlFor="feedback-message">
              Message <span className="required-mark" aria-hidden="true">*</span>
              <span className="visually-hidden"> (required)</span>
            </label>
            <textarea
              id="feedback-message"
              rows={5}
              maxLength={MESSAGE_MAX}
              placeholder="What worked, what didn’t, what you’d love to see…"
              value={input.message}
              onChange={(e) => update('message', e.target.value)}
              aria-invalid={errors.message ? true : undefined}
              aria-describedby={`message-count${errors.message ? ' message-error' : ''}`}
            />
            <div className="field__foot">
              {errors.message ? (
                <p id="message-error" className="field-error">
                  {errors.message}
                </p>
              ) : (
                <span />
              )}
              <span id="message-count" className="field__count">
                {length}/{MESSAGE_MAX}
              </span>
            </div>
          </div>

          <div className="feedback-form__row">
            <div className="field">
              <label htmlFor="feedback-name">
                Name <span className="optional">optional</span>
              </label>
              <input
                id="feedback-name"
                type="text"
                autoComplete="name"
                maxLength={60}
                value={input.name}
                onChange={(e) => update('name', e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="feedback-email">
                Email <span className="optional">optional, for a reply</span>
              </label>
              <input
                id="feedback-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                maxLength={120}
                value={input.email}
                onChange={(e) => update('email', e.target.value)}
                aria-invalid={errors.email ? true : undefined}
                aria-describedby={errors.email ? 'email-error' : undefined}
              />
              {errors.email && (
                <p id="email-error" className="field-error">
                  {errors.email}
                </p>
              )}
            </div>
          </div>

          {/* Spam trap: hidden from people and screen readers, but bots fill it in. */}
          <div className="honeypot" aria-hidden="true">
            <label htmlFor="feedback-website">Website</label>
            <input
              id="feedback-website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
            />
          </div>

          {status === 'error' && (
            <p className="form-alert" role="alert">
              {failure}
            </p>
          )}

          <div className="feedback-form__footer">
            <p className="muted feedback-form__note">Your groups and expenses are never sent, only this form.</p>
            <button type="submit" className="btn btn--primary btn--lg" disabled={status === 'sending'}>
              {status === 'sending' && <span className="spinner" aria-hidden="true" />}
              {status === 'sending' ? 'Sending…' : 'Send feedback'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
