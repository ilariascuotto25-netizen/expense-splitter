import { useRef, useState, type FormEvent } from 'react';
import { firstName, type Profile } from '../lib/profile';
import { routes } from '../lib/router';
import { sendSignInLink, signInWithGoogle, type SyncStatus } from '../lib/sync';
import { UserAvatar } from './UserAvatar';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface Props {
  profile: Profile | null;
  isAdmin: boolean;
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

export function AccountPage({ profile, isAdmin, ready, syncStatus, groupCount, onRetry, onSignOut }: Props) {
  return (
    <div className="account-page">
      <header className="page-header">
        <p className="hero__eyebrow">Account</p>
        <h1 id="page-title" tabIndex={-1}>
          {profile ? (firstName(profile) ? `Hi, ${firstName(profile)}` : 'You’re signed in') : 'Save your groups to the cloud'}
        </h1>
        <p className="page-header__meta">
          {profile
            ? 'Your groups are saved to your account. Sign in with the same email on any device to see them.'
            : 'Sign in to keep your groups safe and use them on your phone and laptop. No password needed.'}
        </p>
      </header>

      {!ready ? (
        <section className="card account-card" aria-busy="true">
          <p className="muted">
            <span className="spinner" aria-hidden="true" /> Checking your account…
          </p>
        </section>
      ) : profile ? (
        <section className="card account-card" aria-labelledby="account-who">
          <div className="account-who">
            <UserAvatar profile={profile} size="lg" />
            <div className="account-who__text">
              <p className="account-card__label">
                Signed in as{isAdmin && <span className="pill pill--admin">Admin</span>}
              </p>
              <p id="account-who" className="account-card__email">
                {profile.name ?? profile.email}
              </p>
              {profile.name && profile.email && <p className="account-who__email">{profile.email}</p>}
            </div>
          </div>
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
            <a className="btn btn--outline" href={routes.profile}>
              Edit profile
            </a>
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
  const [google, setGoogle] = useState<'idle' | 'redirecting' | 'failed' | 'not-enabled'>('idle');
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

  async function handleGoogle() {
    setGoogle('redirecting');
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error('Google sign-in failed', err);
      setGoogle(err instanceof Error && err.message === 'google-not-enabled' ? 'not-enabled' : 'failed');
    }
  }

  return (
    <form className="card account-card" onSubmit={handleSubmit} noValidate aria-busy={status === 'sending'}>
      <button
        type="button"
        className="btn btn--outline btn--lg google-btn"
        onClick={handleGoogle}
        disabled={google === 'redirecting'}
      >
        {google === 'redirecting' ? (
          <span className="spinner" aria-hidden="true" />
        ) : (
          <svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true">
            <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62Z" />
            <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.83.86-3.04.86-2.34 0-4.33-1.58-5.04-3.7H.96v2.33A9 9 0 0 0 9 18Z" />
            <path fill="#FBBC05" d="M3.96 10.72A5.4 5.4 0 0 1 3.68 9c0-.6.1-1.18.28-1.72V4.95H.96A9 9 0 0 0 0 9c0 1.45.35 2.83.96 4.05l3-2.33Z" />
            <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58A9 9 0 0 0 .96 4.95l3 2.33C4.67 5.16 6.66 3.58 9 3.58Z" />
          </svg>
        )}
        {google === 'redirecting' ? 'Opening Google…' : 'Continue with Google'}
      </button>
      {google !== 'idle' && google !== 'redirecting' && (
        <p className="form-alert" role="alert">
          {google === 'not-enabled'
            ? 'Google sign-in isn’t switched on yet. Use your email below for now.'
            : 'Couldn’t open Google sign-in. Try again, or use your email below.'}
        </p>
      )}

      <p className="divider-text" aria-hidden="true">
        <span>or</span>
      </p>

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
      <p className="muted account-card__note">
        Groups you’ve already made in this browser are added to your account. By signing in you agree to the{' '}
        <a href="terms.html">terms of service</a> and <a href="privacy.html">privacy policy</a>.
      </p>
    </form>
  );
}
