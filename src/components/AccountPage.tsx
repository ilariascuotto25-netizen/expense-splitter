import { useRef, useState, type FormEvent } from 'react';
import { routes } from '../lib/router';
import { sendSignInLink, type SyncStatus } from '../lib/sync';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface Props {
  email: string | null;
  ready: boolean;
  syncStatus: SyncStatus;
  groupCount: number;
  onRetry: () => void;
  onSignOut: () => void;
}

const STATUS_TEXT: Record<SyncStatus, string> = {
  idle: '',
  syncing: 'Saving…',
  saved: 'All changes saved',
  error: 'Couldn’t reach the cloud. Your changes are kept in this browser.',
};

export function AccountPage({ email, ready, syncStatus, groupCount, onRetry, onSignOut }: Props) {
  return (
    <div className="account-page">
      <header className="page-header">
        <p className="hero__eyebrow">Account</p>
        <h1 id="page-title" tabIndex={-1}>
          {email ? 'You’re signed in' : 'Save your groups to the cloud'}
        </h1>
        <p className="page-header__meta">
          {email
            ? 'Your groups are saved to your account. Sign in with the same email on any device to see them.'
            : 'Sign in to keep your groups safe and use them on your phone and laptop. No password: we email you a link.'}
        </p>
      </header>

      {!ready ? (
        <section className="card account-card" aria-busy="true">
          <p className="muted">
            <span className="spinner" aria-hidden="true" /> Checking your account…
          </p>
        </section>
      ) : email ? (
        <section className="card account-card" aria-labelledby="account-email">
          <p className="account-card__label">Signed in as</p>
          <p id="account-email" className="account-card__email">
            {email}
          </p>
          <p className={`sync-status sync-status--${syncStatus}`} role="status">
            <span className="sync-status__dot" aria-hidden="true" />
            {syncStatus === 'saved'
              ? `${STATUS_TEXT.saved} · ${groupCount} ${groupCount === 1 ? 'group' : 'groups'}`
              : STATUS_TEXT[syncStatus]}
          </p>
          <div className="account-card__actions">
            {syncStatus === 'error' && (
              <button type="button" className="btn btn--primary" onClick={onRetry}>
                Try again
              </button>
            )}
            <a className="btn btn--outline" href={routes.home}>
              Back to your groups
            </a>
            <button type="button" className="btn btn--ghost" onClick={onSignOut}>
              Sign out
            </button>
          </div>
        </section>
      ) : (
        <SignInForm />
      )}
    </div>
  );
}

function SignInForm() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle');
  const inputRef = useRef<HTMLInputElement>(null);
  const sentRef = useRef<HTMLHeadingElement>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const value = email.trim();
    if (!EMAIL.test(value)) {
      setError(value ? 'That email doesn’t look right' : 'Enter your email');
      inputRef.current?.focus();
      return;
    }
    setError('');
    setStatus('sending');
    try {
      await sendSignInLink(value);
      setStatus('sent');
      requestAnimationFrame(() => sentRef.current?.focus());
    } catch (err) {
      console.error('Sign-in link not sent', err);
      setStatus('failed');
    }
  }

  if (status === 'sent') {
    return (
      <section className="card account-card account-card--sent" aria-labelledby="sent-heading">
        <span className="account-card__icon" aria-hidden="true">
          ✉️
        </span>
        <h2 id="sent-heading" ref={sentRef} tabIndex={-1}>
          Check your inbox
        </h2>
        <p className="muted">
          We sent a sign-in link to <strong>{email.trim()}</strong>. Open it on this device to finish signing in.
        </p>
        <button type="button" className="btn btn--outline" onClick={() => setStatus('idle')}>
          Use a different email
        </button>
      </section>
    );
  }

  return (
    <form className="card account-card" onSubmit={handleSubmit} noValidate aria-busy={status === 'sending'}>
      <div className="field">
        <label htmlFor="account-email-input">Email</label>
        <input
          ref={inputRef}
          id="account-email-input"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (error) setError('');
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'account-email-error' : undefined}
        />
        {error && (
          <p id="account-email-error" className="field-error">
            {error}
          </p>
        )}
      </div>
      {status === 'failed' && (
        <p className="form-alert" role="alert">
          Couldn’t send the link. Check your connection and try again in a minute.
        </p>
      )}
      <button type="submit" className="btn btn--primary btn--lg" disabled={status === 'sending'}>
        {status === 'sending' && <span className="spinner" aria-hidden="true" />}
        {status === 'sending' ? 'Sending…' : 'Email me a sign-in link'}
      </button>
      <p className="muted account-card__note">Groups you’ve already made in this browser are added to your account.</p>
    </form>
  );
}
