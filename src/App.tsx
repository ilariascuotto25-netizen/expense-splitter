import { Suspense, lazy, useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { UserAvatar } from './components/UserAvatar';
import { EventPage } from './components/EventPage';
import { HomePage } from './components/HomePage';
import { NewEventPage } from './components/NewEventPage';
import { SettlePage } from './components/SettlePage';
import { ToastRegion } from './components/ToastRegion';
import { createEvent } from './lib/events';
import { navigate, routes, titleFor, useRoute } from './lib/router';
import { useIsAdmin } from './lib/admin';
import { trackPage } from './lib/analytics';
import { addFriends, friendNameProblem, removeFriend, renameFriend, useFriendsSync } from './lib/friends';
import { profileOf } from './lib/profile';
import { mergeProfile, useProfileRow } from './lib/userProfile';
import { sampleEvent } from './lib/sample';
import { usePersistentState } from './lib/storage';
import { signOut, useAuth, useCloudSync } from './lib/sync';
import { useTheme } from './lib/theme';
import type { AppState, SplitEvent } from './lib/types';

// Pages most visitors never open load in their own files, so the first
// screen only waits for what it shows.
const loadAccount = () => import('./components/AccountPage');
const loadProfile = () => import('./components/ProfilePage');
const loadAdmin = () => import('./components/AdminPage');
const loadFeedback = () => import('./components/FeedbackPage');
const AccountPage = lazy(() => loadAccount().then((m) => ({ default: m.AccountPage })));
const ProfilePage = lazy(() => loadProfile().then((m) => ({ default: m.ProfilePage })));
const AdminPage = lazy(() => loadAdmin().then((m) => ({ default: m.AdminPage })));
const FeedbackPage = lazy(() => loadFeedback().then((m) => ({ default: m.FeedbackPage })));

/** Fetches those pages once the browser is idle, so opening one later is instant. */
function usePrefetchPages() {
  useEffect(() => {
    const prefetch = () => {
      for (const load of [loadAccount, loadFeedback, loadProfile, loadAdmin]) load().catch(() => {});
    };
    // Wait until the first screen has fully loaded, then a moment more.
    let id = 0;
    const later = () => (id = window.setTimeout(prefetch, 2000));
    if (document.readyState === 'complete') later();
    else window.addEventListener('load', later, { once: true });
    return () => {
      window.removeEventListener('load', later);
      window.clearTimeout(id);
    };
  }, []);
}

/** A page that arrives late still gets the focus a page change gives its title. */
function FocusTitle({ navigated }: { navigated: RefObject<boolean> }) {
  useEffect(() => {
    if (navigated.current) document.getElementById('page-title')?.focus({ preventScroll: true });
  }, [navigated]);
  return null;
}

interface Toast {
  message: string;
  undo?: AppState;
}

export default function App() {
  const [state, setState] = usePersistentState();
  const route = useRoute();
  const auth = useAuth();
  const user = auth.session?.user ?? null;
  const baseProfile = profileOf(user);
  const [profileRow, setProfileRow] = useProfileRow(user?.id ?? null);
  const profile = mergeProfile(baseProfile, profileRow ?? null);
  const isAdmin = useIsAdmin(user?.id ?? null, auth.ready);
  const sync = useCloudSync(user?.id ?? null, state, setState);
  const setFriends = useCallback((friends: string[]) => setState((s) => ({ ...s, friends })), [setState]);
  useFriendsSync(user?.id ?? null, state.friends, setFriends, state.events);
  const [theme, toggleTheme] = useTheme();
  const [toast, setToast] = useState<Toast | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const firstRender = useRef(true);
  const navigated = useRef(false);
  usePrefetchPages();

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  // On page change: start at the top and move focus to the new page title for screen readers.
  const routeKey = route.name === 'event' ? `event:${route.id}` : route.name;
  useEffect(() => {
    trackPage(route);
    // Counted once per page change, not on every render of the same page.
  }, [routeKey]);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    navigated.current = true;
    window.scrollTo(0, 0);
    document.getElementById('page-title')?.focus({ preventScroll: true });
  }, [routeKey]);

  function notify(message: string, undo?: AppState) {
    window.clearTimeout(toastTimer.current);
    setToast({ message, undo });
    toastTimer.current = window.setTimeout(() => setToast(null), 6000);
  }

  function updateEvent(id: string) {
    return (fn: (event: SplitEvent) => SplitEvent, message?: string, undoable = false) => {
      const before = state;
      setState((s) => ({ ...s, events: s.events.map((e) => (e.id === id ? fn(e) : e)) }));
      if (message) notify(message, undoable ? before : undefined);
    };
  }

  /** Save the names of people added to a crew, so they can be picked again next time. */
  function rememberFriends(names: string[]) {
    setState((s) => {
      const friends = addFriends(s.friends, names);
      return friends === s.friends ? s : { ...s, friends };
    });
  }

  function addFriend(name: string): string | null {
    const problem = friendNameProblem(state.friends, name);
    if (problem) return problem;
    rememberFriends([name]);
    return null;
  }

  function editFriend(from: string, to: string): string | null {
    const problem = friendNameProblem(state.friends, to, from);
    if (problem) return problem;
    setState((s) => ({ ...s, friends: renameFriend(s.friends, from, to) }));
    return null;
  }

  function deleteFriend(name: string) {
    const before = state;
    setState((s) => ({ ...s, friends: removeFriend(s.friends, name) }));
    notify(`Removed ${name} from your friends`, before);
  }

  function addEvent(event: SplitEvent, message: string) {
    setState((s) => ({ ...s, events: [...s.events, event] }));
    navigate(routes.event(event.id));
    notify(message);
  }

  function deleteEvent(event: SplitEvent) {
    if (!window.confirm(`Delete “${event.name}” and all its expenses? You can undo right after.`)) return;
    const before = state;
    setState((s) => ({ ...s, events: s.events.filter((e) => e.id !== event.id) }));
    navigate(routes.home);
    notify(`Deleted “${event.name}”`, before);
  }

  function undo(snapshot: AppState) {
    setState(snapshot);
    setToast(null);
  }

  async function handleSignOut() {
    if (!window.confirm('Sign out? Your groups stay saved in your account and are removed from this browser.')) return;
    await signOut();
    auth.setSession(null);
    setState({ events: [], friends: [] });
    setToast(null);
    navigate(routes.home);
    notify('Signed out');
  }

  const currentEvent = route.name === 'event' ? state.events.find((e) => e.id === route.id) : undefined;
  const pageTitle = titleFor(route, currentEvent?.name);
  useEffect(() => {
    document.title = pageTitle;
  }, [pageTitle]);

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>

      <header className="topbar">
        <div className="topbar__inner">
          <a className="brand" href={routes.home} aria-label="Splitzy, all groups">
            <span className="brand__mark" aria-hidden="true">
              <svg viewBox="0 0 16 16" width="14" height="14">
                <circle cx="8" cy="3" r="1.6" fill="currentColor" />
                <rect x="2" y="7" width="12" height="2" rx="1" fill="currentColor" />
                <circle cx="8" cy="13" r="1.6" fill="currentColor" />
              </svg>
            </span>
            <span className="brand__name">
              Splitzy<span className="brand__dot" aria-hidden="true">.</span>
            </span>
          </a>
          <div className="topbar__actions">
            {isAdmin && (
              <a
                className={`topbar__link${route.name === 'admin' ? ' topbar__link--active' : ''}`}
                href={routes.admin}
                aria-current={route.name === 'admin' ? 'page' : undefined}
              >
                Admin
              </a>
            )}
            <a
              className={`topbar__link topbar__link--account${route.name === 'account' || route.name === 'profile' ? ' topbar__link--active' : ''}`}
              href={routes.account}
              aria-current={route.name === 'account' ? 'page' : undefined}
            >
              {profile && (
                <span className="topbar__avatar">
                  <UserAvatar profile={profile} size="xs" />
                  <span className={`sync-status--${sync.status} sync-status__dot`} aria-hidden="true" />
                </span>
              )}
              {profile ? 'Account' : 'Sign in'}
            </a>
            <a
              className={`topbar__link${route.name === 'feedback' ? ' topbar__link--active' : ''}`}
              href={routes.feedback}
              aria-current={route.name === 'feedback' ? 'page' : undefined}
            >
              Feedback
            </a>
            <button
              type="button"
              className="icon-btn theme-toggle"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            >
              {theme === 'dark' ? (
                <svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true">
                  <circle cx="10" cy="10" r="3.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
                  <path
                    d="M10 2v2M10 16v2M2 10h2M16 10h2M4.3 4.3l1.4 1.4M14.3 14.3l1.4 1.4M4.3 15.7l1.4-1.4M14.3 5.7l1.4-1.4"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                </svg>
              ) : (
                <svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true">
                  <path
                    d="M16.5 12.2A7 7 0 0 1 7.8 3.5a7 7 0 1 0 8.7 8.7Z"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
            </button>
          </div>
        </div>
      </header>

      <main id="main" className="page">
        {route.name === 'home' && (
          <HomePage
            events={state.events}
            friends={state.friends}
            onTryExample={() => addEvent(sampleEvent(), 'Added an example trip')}
            onAddFriend={addFriend}
            onRenameFriend={editFriend}
            onRemoveFriend={deleteFriend}
          />
        )}
        {route.name === 'settle' && <SettlePage events={state.events} />}
        <Suspense fallback={<div className="page-loading" aria-busy="true" />}>
          {route.name === 'feedback' && <FeedbackPage />}
          {route.name === 'admin' && (
          <AdminPage onNotify={(m) => notify(m)} signedIn={Boolean(user)} isAdmin={isAdmin} currentUserId={user?.id ?? null} />
        )}
        {route.name === 'profile' && (
          <ProfilePage
            ready={auth.ready}
            userId={user?.id ?? null}
            base={baseProfile}
            row={profileRow}
            onSaved={setProfileRow}
            onNotify={(m) => notify(m)}
          />
        )}
        {route.name === 'account' && (
          <AccountPage
            profile={profile}
            isAdmin={isAdmin === true}
            ready={auth.ready}
            syncStatus={sync.status}
            groupCount={state.events.length}
            onRetry={sync.retry}
            onSignOut={handleSignOut}
          />
        )}
          {(route.name === 'feedback' || route.name === 'admin' || route.name === 'profile' || route.name === 'account') && (
            <FocusTitle key={route.name} navigated={navigated} />
          )}
        </Suspense>
        {route.name === 'new' && (
          <NewEventPage
            friends={state.friends}
            onCreate={(input) => {
              rememberFriends(input.people);
              addEvent(createEvent(input), `Created “${input.name.trim()}”`);
            }}
          />
        )}
        {route.name === 'event' &&
          (currentEvent ? (
            <EventPage
              key={currentEvent.id}
              event={currentEvent}
              onUpdate={updateEvent(currentEvent.id)}
              onDelete={() => deleteEvent(currentEvent)}
              onNotify={(m) => notify(m)}
              friends={state.friends}
              onPersonAdded={(name) => rememberFriends([name])}
            />
          ) : (
            <section className="card empty">
              <h1 id="page-title" tabIndex={-1} className="empty__title">
                Group not found
              </h1>
              <p className="muted">It may have been deleted, or it was created in another browser.</p>
              <div className="empty__actions">
                <a className="btn btn--primary" href={routes.home}>
                  Back to all groups
                </a>
              </div>
            </section>
          ))}
      </main>

      <footer className="site-footer">
        <div className="site-footer__inner">
          <p className="site-footer__brand">
            Splitzy<span className="brand__dot" aria-hidden="true">.</span> Split fairly, settle simply.
          </p>
          <nav className="site-footer__links" aria-label="About Splitzy">
            <a href="privacy.html">Privacy</a>
            <a href="terms.html">Terms</a>
            <a href={routes.feedback}>Feedback</a>
          </nav>
        </div>
      </footer>

      <ToastRegion toastKey={toast} message={toast?.message ?? null}>
        {toast && (
          <div className="toast">
            <span>{toast.message}</span>
            {toast.undo && (
              <button type="button" className="toast__undo" onClick={() => undo(toast.undo!)}>
                Undo
              </button>
            )}
          </div>
        )}
      </ToastRegion>
    </>
  );
}
