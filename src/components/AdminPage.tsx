import { useCallback, useEffect, useMemo, useState } from 'react';
import { RATINGS } from '../lib/feedback';
import { eventTypeLabel } from '../lib/events';
import { groupSpent, groupsPerAccount, loadAdminData, summarize, type AdminData } from '../lib/admin';
import { routes } from '../lib/router';
import { Money } from './Money';
import { TypeEmoji } from './TypeEmoji';

interface Props {
  signedIn: boolean;
  isAdmin: boolean | null;
}

const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const when = (iso: string | null) => (iso ? dateTime.format(new Date(iso)) : '—');

export function AdminPage({ signedIn, isAdmin }: Props) {
  if (isAdmin === null) {
    return (
      <div className="admin-page">
        <h1 id="page-title" tabIndex={-1} className="visually-hidden">
          Admin
        </h1>
        <p className="muted admin-loading">
          <span className="spinner" aria-hidden="true" /> Checking access…
        </p>
      </div>
    );
  }
  if (!signedIn || isAdmin === false) {
    return (
      <div className="admin-page">
        <section className="card empty">
          <h1 id="page-title" tabIndex={-1} className="empty__title">
            Admins only
          </h1>
          <p className="muted">
            {signedIn
              ? 'Your account doesn’t have access to the admin page.'
              : 'Sign in with an admin account to see the data collected by Splitzy.'}
          </p>
          <div className="empty__actions">
            <a className="btn btn--primary" href={signedIn ? routes.home : routes.account}>
              {signedIn ? 'Back to your groups' : 'Sign in'}
            </a>
          </div>
        </section>
      </div>
    );
  }
  return <AdminDashboard />;
}

function AdminDashboard() {
  const [data, setData] = useState<AdminData | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await loadAdminData());
    } catch (err) {
      console.error('Admin data not loaded', err);
      setError('Couldn’t load the data. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const stats = useMemo(() => (data ? summarize(data) : null), [data]);
  const emailById = useMemo(() => new Map(data?.accounts.map((a) => [a.id, a.email ?? '—'])), [data]);
  const groupCounts = useMemo(() => groupsPerAccount(data?.groups ?? []), [data]);

  return (
    <div className="admin-page">
      <header className="page-header admin-header">
        <div>
          <p className="hero__eyebrow">Admin</p>
          <h1 id="page-title" tabIndex={-1}>
            Everything in the database
          </h1>
          <p className="page-header__meta">Feedback, accounts and groups saved to Supabase. Read only.</p>
        </div>
        <button type="button" className="btn btn--outline" onClick={load} disabled={loading}>
          {loading && <span className="spinner" aria-hidden="true" />}
          {loading ? 'Loading…' : 'Refresh'}
        </button>
      </header>

      {error && (
        <p className="form-alert" role="alert">
          {error}
        </p>
      )}

      {stats && (
        <dl className="admin-stats">
          <Stat label="Accounts" value={stats.accounts} />
          <Stat label="Groups" value={stats.groups} />
          <Stat label="Expenses" value={stats.expenses} />
          <Stat label="Feedback" value={stats.feedback} />
          <Stat label="Average rating" value={stats.averageRating === null ? '—' : `${stats.averageRating}/5`} />
        </dl>
      )}

      {data && (
        <>
          <AdminTable title="Feedback" count={data.feedback.length} empty="No feedback yet.">
            <thead>
              <tr>
                <th scope="col">Sent</th>
                <th scope="col">Rating</th>
                <th scope="col">Topic</th>
                <th scope="col">Message</th>
                <th scope="col">From</th>
              </tr>
            </thead>
            <tbody>
              {data.feedback.map((f) => {
                const rating = RATINGS.find((r) => r.value === f.rating);
                return (
                  <tr key={f.id}>
                    <td className="admin-table__nowrap">{when(f.created_at)}</td>
                    <td className="admin-table__nowrap">
                      <span aria-hidden="true">{rating?.emoji} </span>
                      {f.rating}/5 {rating?.label}
                    </td>
                    <td className="admin-table__nowrap">{f.topic}</td>
                    <td className="admin-table__message">{f.message}</td>
                    <td>
                      {f.name ?? <span className="muted">Anonymous</span>}
                      {f.email && (
                        <>
                          <br />
                          <a href={`mailto:${f.email}`}>{f.email}</a>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </AdminTable>

          <AdminTable title="Accounts" count={data.accounts.length} empty="No accounts yet.">
            <thead>
              <tr>
                <th scope="col">Email</th>
                <th scope="col">Joined</th>
                <th scope="col">Last sign-in</th>
                <th scope="col" className="admin-table__num">
                  Groups
                </th>
              </tr>
            </thead>
            <tbody>
              {data.accounts.map((a) => (
                <tr key={a.id}>
                  <td>{a.email ?? '—'}</td>
                  <td className="admin-table__nowrap">{when(a.created_at)}</td>
                  <td className="admin-table__nowrap">{when(a.last_sign_in_at)}</td>
                  <td className="admin-table__num">{groupCounts.get(a.id) ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </AdminTable>

          <AdminTable title="Groups" count={data.groups.length} empty="No groups saved yet.">
            <thead>
              <tr>
                <th scope="col">Group</th>
                <th scope="col">Owner</th>
                <th scope="col" className="admin-table__num">
                  People
                </th>
                <th scope="col" className="admin-table__num">
                  Expenses
                </th>
                <th scope="col" className="admin-table__num">
                  Spent
                </th>
                <th scope="col">Last change</th>
              </tr>
            </thead>
            <tbody>
              {data.groups.map((g) => (
                <tr key={`${g.owner_id}:${g.id}`}>
                  <td>
                    <span className="admin-table__group">
                      <TypeEmoji type={g.data.type} />
                      <span>
                        {g.data.name}
                        <span className="admin-table__sub">{eventTypeLabel(g.data.type)}</span>
                      </span>
                    </span>
                  </td>
                  <td>{emailById.get(g.owner_id) ?? '—'}</td>
                  <td className="admin-table__num">{g.data.people.length}</td>
                  <td className="admin-table__num">{g.data.expenses.filter((e) => e.kind !== 'payment').length}</td>
                  <td className="admin-table__num admin-table__nowrap">
                    <Money cents={groupSpent(g.data)} currency={g.data.currency} />
                  </td>
                  <td className="admin-table__nowrap">{when(g.updated_at)}</td>
                </tr>
              ))}
            </tbody>
          </AdminTable>
        </>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="card admin-stat">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function AdminTable({
  title,
  count,
  empty,
  children,
}: {
  title: string;
  count: number;
  empty: string;
  children: React.ReactNode;
}) {
  const id = `admin-${title.toLowerCase()}`;
  return (
    <section className="card admin-section" aria-labelledby={id}>
      <h2 id={id} className="admin-section__title">
        {title} <span className="pill">{count}</span>
      </h2>
      {count === 0 ? (
        <p className="muted">{empty}</p>
      ) : (
        // Focusable so keyboard users can scroll wide tables sideways.
        <div className="admin-table-wrap" role="region" aria-label={`${title} table, scrolls sideways`} tabIndex={0}>
          <table className="admin-table">{children}</table>
        </div>
      )}
    </section>
  );
}
