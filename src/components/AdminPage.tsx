import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import {
  ALL_FEEDBACK,
  ALL_GROUPS,
  ALL_USERS,
  createFeedback,
  createGroup,
  deleteFeedback,
  deleteGroup,
  filterFeedback,
  filterGroups,
  filterUsers,
  groupsPerUser,
  loadUsers,
  setUserRole,
  groupSpent,
  isFiltering,
  loadAdminData,
  parsePeople,
  summarize,
  updateFeedback,
  updateGroup,
  type AdminData,
  type FeedbackFilter,
  type FeedbackRow,
  type GroupFilter,
  type GroupInput,
  type GroupRow,
  type UserFilter,
  type UserRow,
} from '../lib/admin';
import { EVENT_TYPES, eventTypeLabel } from '../lib/events';
import { MESSAGE_MAX, RATINGS, TOPICS, validateFeedback, type FeedbackErrors, type FeedbackInput } from '../lib/feedback';
import { CURRENCIES } from '../lib/format';
import { routes } from '../lib/router';
import { Dialog } from './Dialog';
import { Money } from './Money';
import { TypeEmoji } from './TypeEmoji';
import { avatarUrlFor } from '../lib/userProfile';
import { UserAvatar } from './UserAvatar';

interface Props {
  onNotify: (message: string) => void;
  signedIn: boolean;
  /** null while checking. */
  isAdmin: boolean | null;
  currentUserId: string | null;
}

const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const when = (iso: string | null) => (iso ? dateTime.format(new Date(iso)) : '—');

/** Which dialog is open: adding or editing feedback or a group. */
type Editing =
  | { kind: 'feedback'; row: FeedbackRow | null }
  | { kind: 'group'; row: GroupRow | null }
  | null;

export function AdminPage({ onNotify, signedIn, isAdmin, currentUserId }: Props) {
  // Anyone can look; only admins can add, edit or delete (the database enforces this too).
  const canEdit = isAdmin === true;
  const [data, setData] = useState<AdminData | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Editing>(null);
  const [feedbackFilter, setFeedbackFilter] = useState<FeedbackFilter>(ALL_FEEDBACK);
  const [groupFilter, setGroupFilter] = useState<GroupFilter>(ALL_GROUPS);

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
  const feedback = useMemo(() => filterFeedback(data?.feedback ?? [], feedbackFilter), [data, feedbackFilter]);
  const groups = useMemo(() => filterGroups(data?.groups ?? [], groupFilter), [data, groupFilter]);
  // Topics in the filter: the form's topics plus any older ones found in the data.
  const topics = useMemo(
    () => [...new Set<string>([...TOPICS, ...(data?.feedback.map((f) => f.topic) ?? [])])],
    [data],
  );

  /** Run a change, then reload so the tables show what's really in the database. */
  async function run(action: () => Promise<void>, done: string) {
    try {
      await action();
      onNotify(done);
      await load();
    } catch (err) {
      console.error('Admin change failed', err);
      setError('That change didn’t go through. Check your connection and try again.');
    }
  }

  function removeFeedback(row: FeedbackRow) {
    if (!window.confirm(`Delete this feedback from ${row.name ?? 'Anonymous'}? This can’t be undone.`)) return;
    run(() => deleteFeedback(row.id), 'Feedback deleted');
  }

  function removeGroup(row: GroupRow) {
    if (!window.confirm(`Delete the group “${row.data.name}” and all its expenses? This can’t be undone.`)) return;
    run(() => deleteGroup(row), `Deleted “${row.data.name}”`);
  }

  return (
    <div className="admin-page">
      <header className="page-header admin-header">
        <div>
          <p className="hero__eyebrow">Admin</p>
          <h1 id="page-title" tabIndex={-1}>
            Everything in the database
          </h1>
          <p className="page-header__meta">
            {canEdit
              ? 'Add, edit and delete the feedback and groups saved to Supabase.'
              : 'The feedback and groups saved to Supabase. Anyone with the link can look; only admins can make changes.'}
          </p>
        </div>
        <button type="button" className="btn btn--outline" onClick={load} disabled={loading}>
          {loading && <span className="spinner" aria-hidden="true" />}
          {loading ? 'Loading…' : 'Refresh'}
        </button>
      </header>

      {isAdmin === false && (
        <p className="admin-readonly" role="note">
          <span aria-hidden="true">👀</span>
          <span>
            <strong>View only.</strong>{' '}
            {signedIn ? (
              'Your account isn’t an admin, so you can look but not change anything.'
            ) : (
              <>
                <a href={routes.account}>Sign in</a> with an admin account to add, edit or delete.
              </>
            )}
          </span>
        </p>
      )}

      {error && (
        <p className="form-alert" role="alert">
          {error}
        </p>
      )}

      {stats && (
        <dl className="admin-stats">
          <Stat label="Users" value={stats.users ?? '—'} />
          <Stat label="Groups" value={stats.groups} />
          <Stat label="Expenses" value={stats.expenses} />
          <Stat label="Feedback" value={stats.feedback} />
          <Stat label="Average rating" value={stats.averageRating === null ? '—' : `${stats.averageRating}/5`} />
        </dl>
      )}

      {data && (
        <>
          <AdminSection
            title="Feedback"
            total={data.feedback.length}
            shown={feedback.length}
            empty="No feedback yet."
            filtering={isFiltering(feedbackFilter, ALL_FEEDBACK)}
            onClear={() => setFeedbackFilter(ALL_FEEDBACK)}
            filters={
              <>
                <SearchField
                  id="feedback-search"
                  label="Search feedback"
                  placeholder="Search messages, names, emails…"
                  value={feedbackFilter.query}
                  onChange={(query) => setFeedbackFilter((f) => ({ ...f, query }))}
                />
                <FilterSelect
                  id="feedback-rating"
                  label="Rating"
                  value={String(feedbackFilter.rating)}
                  onChange={(v) => setFeedbackFilter((f) => ({ ...f, rating: v === 'all' ? 'all' : Number(v) }))}
                  options={[
                    { value: 'all', label: 'All ratings' },
                    ...[...RATINGS].reverse().map((r) => ({ value: String(r.value), label: `${r.emoji} ${r.value}/5 ${r.label}` })),
                  ]}
                />
                <FilterSelect
                  id="feedback-topic"
                  label="Topic"
                  value={feedbackFilter.topic}
                  onChange={(topic) => setFeedbackFilter((f) => ({ ...f, topic }))}
                  options={[{ value: 'all', label: 'All topics' }, ...topics.map((t) => ({ value: t, label: t }))]}
                />
              </>
            }
            action={
              canEdit && (
                <button type="button" className="btn btn--primary btn--sm" onClick={() => setEditing({ kind: 'feedback', row: null })}>
                  Add feedback
                </button>
              )
            }
          >
            <thead>
              <tr>
                <th scope="col">Sent</th>
                <th scope="col">Rating</th>
                <th scope="col">Topic</th>
                <th scope="col">Message</th>
                <th scope="col">From</th>
                {canEdit && (
                  <th scope="col">
                    <span className="visually-hidden">Actions</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {feedback.map((f) => {
                const rating = RATINGS.find((r) => r.value === f.rating);
                const who = f.name ?? 'Anonymous';
                return (
                  <tr key={f.id}>
                    <td className="admin-table__nowrap" data-label="Sent">{when(f.created_at)}</td>
                    <td className="admin-table__nowrap admin-table__lead" data-label="Rating">
                      <span aria-hidden="true">{rating?.emoji} </span>
                      {f.rating}/5 {rating?.label}
                    </td>
                    <td className="admin-table__nowrap" data-label="Topic">{f.topic}</td>
                    <td className="admin-table__message admin-table__wide" data-label="Message">{f.message}</td>
                    <td data-label="From">
                      {f.name ?? <span className="muted">Anonymous</span>}
                      {f.email && (
                        <>
                          <br />
                          <a href={`mailto:${f.email}`}>{f.email}</a>
                        </>
                      )}
                    </td>
                    {canEdit && (
                      <td className="admin-table__row-actions">
                        <RowActions
                          label={`feedback from ${who}, ${when(f.created_at)}`}
                          onEdit={() => setEditing({ kind: 'feedback', row: f })}
                          onDelete={() => removeFeedback(f)}
                        />
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </AdminSection>

          <AdminSection
            title="Groups"
            total={data.groups.length}
            shown={groups.length}
            empty="No groups saved yet."
            filtering={isFiltering(groupFilter, ALL_GROUPS)}
            onClear={() => setGroupFilter(ALL_GROUPS)}
            filters={
              <>
                <SearchField
                  id="group-search"
                  label="Search groups"
                  placeholder="Search names, people, expenses…"
                  value={groupFilter.query}
                  onChange={(query) => setGroupFilter((f) => ({ ...f, query }))}
                />
                <FilterSelect
                  id="group-type"
                  label="Type"
                  value={groupFilter.type}
                  onChange={(v) => setGroupFilter((f) => ({ ...f, type: v as GroupFilter['type'] }))}
                  options={[
                    { value: 'all', label: 'All types' },
                    ...EVENT_TYPES.map((t) => ({ value: t.value, label: `${t.emoji} ${t.label}` })),
                  ]}
                />
                <FilterSelect
                  id="group-currency"
                  label="Currency"
                  value={groupFilter.currency}
                  onChange={(v) => setGroupFilter((f) => ({ ...f, currency: v as GroupFilter['currency'] }))}
                  options={[
                    { value: 'all', label: 'All currencies' },
                    ...CURRENCIES.map((c) => ({ value: c.code, label: `${c.symbol} ${c.code}` })),
                  ]}
                />
                <FilterSelect
                  id="group-saved-by"
                  label="Saved by"
                  value={groupFilter.savedBy}
                  onChange={(v) => setGroupFilter((f) => ({ ...f, savedBy: v as GroupFilter['savedBy'] }))}
                  options={[
                    { value: 'all', label: 'Saved by anyone' },
                    { value: 'user', label: 'A signed-in user' },
                    { value: 'admin', label: 'Admin page' },
                  ]}
                />
              </>
            }
            action={
              canEdit && (
                <button type="button" className="btn btn--primary btn--sm" onClick={() => setEditing({ kind: 'group', row: null })}>
                  New group
                </button>
              )
            }
          >
            <thead>
              <tr>
                <th scope="col">Group</th>
                <th scope="col">Saved by</th>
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
                {canEdit && (
                  <th scope="col">
                    <span className="visually-hidden">Actions</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => (
                <tr key={g.row_id}>
                  <td className="admin-table__lead" data-label="Group">
                    <span className="admin-table__group">
                      <TypeEmoji type={g.data.type} />
                      <span>
                        {g.data.name}
                        <span className="admin-table__sub">{eventTypeLabel(g.data.type)}</span>
                      </span>
                    </span>
                  </td>
                  <td className="admin-table__nowrap" data-label="Saved by">
                    {g.owner_id ? 'A signed-in user' : <span className="muted">Admin page</span>}
                  </td>
                  <td className="admin-table__num" data-label="People">{g.data.people.length}</td>
                  <td className="admin-table__num" data-label="Expenses">{g.data.expenses.filter((e) => e.kind !== 'payment').length}</td>
                  <td className="admin-table__num admin-table__nowrap" data-label="Spent">
                    <Money cents={groupSpent(g.data)} currency={g.data.currency} />
                  </td>
                  <td className="admin-table__nowrap" data-label="Last change">{when(g.updated_at)}</td>
                  {canEdit && (
                    <td className="admin-table__row-actions">
                      <RowActions
                        label={`group ${g.data.name}`}
                        onEdit={() => setEditing({ kind: 'group', row: g })}
                        onDelete={() => removeGroup(g)}
                      />
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </AdminSection>

          <UsersSection
            isAdmin={isAdmin}
            signedIn={signedIn}
            currentUserId={currentUserId}
            groups={data.groups}
            reloadKey={data}
            onNotify={onNotify}
          />
        </>
      )}

      <Dialog
        open={editing?.kind === 'feedback'}
        onClose={() => setEditing(null)}
        title={editing?.kind === 'feedback' && editing.row ? 'Edit feedback' : 'Add feedback'}
      >
        {editing?.kind === 'feedback' && (
          <FeedbackForm
            row={editing.row}
            onSave={async (input) => {
              const row = editing.row;
              if (row) await updateFeedback(row.id, input);
              else await createFeedback(input);
              setEditing(null);
              onNotify(row ? 'Feedback updated' : 'Feedback added');
              await load();
            }}
          />
        )}
      </Dialog>

      <Dialog
        open={editing?.kind === 'group'}
        onClose={() => setEditing(null)}
        title={editing?.kind === 'group' && editing.row ? 'Edit group' : 'New group'}
        description={
          editing?.kind === 'group' && editing.row ? 'People and expenses are edited inside the group in the app.' : undefined
        }
      >
        {editing?.kind === 'group' && (
          <GroupForm
            row={editing.row}
            onSave={async (input, people) => {
              const row = editing.row;
              if (row) await updateGroup(row, input);
              else await createGroup(input, people);
              setEditing(null);
              onNotify(row ? `Updated “${input.name.trim()}”` : `Created “${input.name.trim()}”`);
              await load();
            }}
          />
        )}
      </Dialog>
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

function RowActions({ label, onEdit, onDelete }: { label: string; onEdit: () => void; onDelete: () => void }) {
  return (
    <div className="admin-actions">
      <button type="button" className="btn btn--ghost btn--sm" onClick={onEdit} aria-label={`Edit ${label}`}>
        Edit
      </button>
      <button type="button" className="btn btn--ghost btn--sm admin-actions__delete" onClick={onDelete} aria-label={`Delete ${label}`}>
        Delete
      </button>
    </div>
  );
}

function AdminSection({
  title,
  total,
  shown,
  empty,
  filtering,
  onClear,
  filters,
  action,
  children,
}: {
  title: string;
  total: number;
  shown: number;
  empty: string;
  filtering: boolean;
  onClear: () => void;
  filters: ReactNode;
  action: ReactNode;
  children: ReactNode;
}) {
  const id = `admin-${title.toLowerCase()}`;
  return (
    <section className="card admin-section" aria-labelledby={id}>
      <div className="admin-section__head">
        <h2 id={id} className="admin-section__title">
          {title} <span className="pill">{filtering ? `${shown} of ${total}` : total}</span>
        </h2>
        {action}
      </div>
      {total === 0 ? (
        <p className="muted">{empty}</p>
      ) : (
        <>
          <div className="admin-filters" role="search" aria-label={`Search and filter ${title.toLowerCase()}`}>
            {filters}
            {filtering && shown > 0 && (
              <button type="button" className="btn btn--ghost btn--sm admin-filters__clear" onClick={onClear}>
                Clear filters
              </button>
            )}
          </div>
          <p className="visually-hidden" role="status">
            {filtering ? `Showing ${shown} of ${total} ${title.toLowerCase()}` : ''}
          </p>
          {shown === 0 ? (
            <div className="admin-no-matches">
              <p className="muted">Nothing matches these filters.</p>
              <button type="button" className="btn btn--outline btn--sm" onClick={onClear}>
                Clear filters
              </button>
            </div>
          ) : (
            // Focusable so keyboard users can scroll wide tables sideways.
            <div className="admin-table-wrap" role="region" aria-label={`${title} table`} tabIndex={0}>
              <table className="admin-table">{children}</table>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function SearchField({
  id,
  label,
  placeholder,
  value,
  onChange,
}: {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="admin-filters__search">
      <label htmlFor={id} className="visually-hidden">
        {label}
      </label>
      <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
        <circle cx="7" cy="7" r="4.75" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <path d="M10.5 10.5l3 3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      <input
        id={id}
        type="search"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && value) {
            e.preventDefault();
            onChange('');
          }
        }}
      />
    </div>
  );
}

function FilterSelect({
  id,
  label,
  value,
  onChange,
  options,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div className="admin-filters__select">
      <label htmlFor={id} className="visually-hidden">
        {label}
      </label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={value === 'all' ? '' : 'is-active'}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

const PROVIDER_LABEL: Record<string, string> = { google: 'Google', email: 'Email link' };

/** Everyone who has signed in. Only admins see it; the database enforces that too. */
function UsersSection({
  isAdmin,
  signedIn,
  currentUserId,
  groups,
  reloadKey,
  onNotify,
}: {
  isAdmin: boolean | null;
  signedIn: boolean;
  currentUserId: string | null;
  groups: GroupRow[];
  onNotify: (message: string) => void;
  /** Changes when the page's Refresh runs, so the list reloads with everything else. */
  reloadKey: unknown;
}) {
  const [users, setUsers] = useState<UserRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<UserFilter>(ALL_USERS);
  const [changing, setChanging] = useState<string | null>(null);
  const [roleError, setRoleError] = useState('');
  const [version, setVersion] = useState(0);
  const counts = useMemo(() => groupsPerUser(groups), [groups]);
  const shown = useMemo(() => filterUsers(users ?? [], filter), [users, filter]);

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    setFailed(false);
    loadUsers()
      .then((rows) => !cancelled && setUsers(rows))
      .catch((err) => {
        console.error('Users not loaded', err);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [isAdmin, reloadKey, version]);

  async function changeRole(user: UserRow, makeAdmin: boolean) {
    const who = user.name ?? user.email ?? 'this user';
    const question = makeAdmin
      ? `Make ${who} an admin? They’ll be able to see this users list and make or remove other admins.`
      : `Remove admin from ${who}? They’ll no longer see the users list.`;
    if (!window.confirm(question)) return;
    setChanging(user.id);
    setRoleError('');
    try {
      await setUserRole(user.id, makeAdmin);
      onNotify(makeAdmin ? `${who} is now an admin` : `${who} is no longer an admin`);
      setVersion((v) => v + 1);
    } catch (err) {
      console.error('Role not changed', err);
      setRoleError('Couldn’t change that role. Try again.');
    } finally {
      setChanging(null);
    }
  }

  if (!isAdmin) {
    return (
      <section className="card admin-section admin-locked" aria-labelledby="admin-users">
        <div className="admin-section__head">
          <h2 id="admin-users" className="admin-section__title">
            Users <span className="pill">Admins only</span>
          </h2>
        </div>
        <p className="muted">
          {isAdmin === null
            ? 'Checking your access…'
            : signedIn
              ? 'Your account isn’t an admin, so the list of people who have signed in stays hidden.'
              : 'The list of people who have signed in is only shown to admins.'}
        </p>
        {isAdmin === false && !signedIn && (
          <div>
            <a className="btn btn--outline btn--sm" href={routes.account}>
              Sign in as admin
            </a>
          </div>
        )}
      </section>
    );
  }

  if (failed) {
    return (
      <section className="card admin-section" aria-labelledby="admin-users">
        <h2 id="admin-users" className="admin-section__title">
          Users
        </h2>
        <p className="form-alert" role="alert">
          Couldn’t load the users. Try Refresh.
        </p>
      </section>
    );
  }

  if (!users) {
    return (
      <section className="card admin-section" aria-labelledby="admin-users" aria-busy="true">
        <h2 id="admin-users" className="admin-section__title">
          Users
        </h2>
        <p className="muted">Loading…</p>
      </section>
    );
  }

  return (
    <AdminSection
      title="Users"
      total={users.length}
      shown={shown.length}
      empty="Nobody has signed in yet."
      filtering={isFiltering(filter, ALL_USERS)}
      onClear={() => setFilter(ALL_USERS)}
      action={<span className="pill pill--admin">Admins only</span>}
      filters={
        <>
          <SearchField
            id="user-search"
            label="Search users"
            placeholder="Search names and emails…"
            value={filter.query}
            onChange={(query) => setFilter((f) => ({ ...f, query }))}
          />
          <FilterSelect
            id="user-provider"
            label="Signs in with"
            value={filter.provider}
            onChange={(v) => setFilter((f) => ({ ...f, provider: v as UserFilter['provider'] }))}
            options={[
              { value: 'all', label: 'Any sign-in' },
              { value: 'google', label: 'Google' },
              { value: 'email', label: 'Email link' },
            ]}
          />
          {roleError && (
            <p className="form-alert admin-filters__alert" role="alert">
              {roleError}
            </p>
          )}
        </>
      }
    >
      <thead>
        <tr>
          <th scope="col">User</th>
          <th scope="col">Signs in with</th>
          <th scope="col">Joined</th>
          <th scope="col">Last sign-in</th>
          <th scope="col" className="admin-table__num">
            Groups
          </th>
          <th scope="col">
            <span className="visually-hidden">Role</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {shown.map((u) => (
          <tr key={u.id}>
            <td className="admin-table__lead" data-label="User">
              <span className="admin-table__group">
                <UserAvatar profile={{ name: u.name, email: u.email, avatarUrl: u.avatar_path ? avatarUrlFor(u.avatar_path) : u.avatar_url }} size="sm" />
                <span>
                  {u.name ?? u.email ?? '—'}
                  {u.is_admin && <span className="pill pill--admin admin-table__badge">Admin</span>}
                  {u.name && u.email && <span className="admin-table__sub">{u.email}</span>}
                </span>
              </span>
            </td>
            <td className="admin-table__nowrap" data-label="Signs in with">{u.providers.map((p) => PROVIDER_LABEL[p] ?? p).join(' · ') || '—'}</td>
            <td className="admin-table__nowrap" data-label="Joined">{when(u.created_at)}</td>
            <td className="admin-table__nowrap" data-label="Last sign-in">{when(u.last_sign_in_at)}</td>
            <td className="admin-table__num" data-label="Groups">{counts.get(u.id) ?? 0}</td>
            <td className="admin-table__row-actions">
              <div className="admin-actions">
                {u.id === currentUserId ? (
                  <span className="muted admin-actions__note">You</span>
                ) : (
                  <button
                    type="button"
                    className={`btn btn--sm ${u.is_admin ? 'btn--ghost admin-actions__delete' : 'btn--outline'}`}
                    onClick={() => changeRole(u, !u.is_admin)}
                    disabled={changing !== null}
                    aria-label={`${u.is_admin ? 'Remove admin from' : 'Make admin:'} ${u.name ?? u.email ?? 'user'}`}
                  >
                    {changing === u.id && <span className="spinner" aria-hidden="true" />}
                    {u.is_admin ? 'Remove admin' : 'Make admin'}
                  </button>
                )}
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </AdminSection>
  );
}

/** Shared by both forms: shows a save error and a busy button. */
function useSave() {
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  async function save(action: () => Promise<void>) {
    setSaving(true);
    setFailed(false);
    try {
      await action();
    } catch (err) {
      console.error('Admin save failed', err);
      setFailed(true);
      setSaving(false);
    }
  }
  return { saving, failed, save };
}

function SaveFooter({ saving, failed, label }: { saving: boolean; failed: boolean; label: string }) {
  return (
    <>
      {failed && (
        <p className="form-alert field--wide" role="alert">
          Couldn’t save. Check your connection and try again.
        </p>
      )}
      <div className="expense-form__footer field--wide admin-form__footer">
        <button type="submit" className="btn btn--primary btn--lg" disabled={saving}>
          {saving && <span className="spinner" aria-hidden="true" />}
          {saving ? 'Saving…' : label}
        </button>
      </div>
    </>
  );
}

function FeedbackForm({ row, onSave }: { row: FeedbackRow | null; onSave: (input: FeedbackInput) => Promise<void> }) {
  const [input, setInput] = useState<FeedbackInput>(
    row
      ? { name: row.name ?? '', email: row.email ?? '', rating: row.rating, topic: row.topic, message: row.message }
      : { name: '', email: '', rating: 5, topic: TOPICS[0], message: '' },
  );
  const [errors, setErrors] = useState<FeedbackErrors>({});
  const { saving, failed, save } = useSave();
  const topics: string[] = (TOPICS as readonly string[]).includes(input.topic) ? [...TOPICS] : [...TOPICS, input.topic];

  function update<K extends keyof FeedbackInput>(key: K, value: FeedbackInput[K]) {
    setInput((prev) => ({ ...prev, [key]: value }));
    if (key in errors) setErrors((prev) => ({ ...prev, [key]: undefined }));
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const found = validateFeedback(input);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      const form = e.currentTarget;
      requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    save(() => onSave(input));
  }

  return (
    <form className="expense-form" onSubmit={handleSubmit} noValidate>
      <div className="field">
        <label htmlFor="admin-fb-rating">Rating</label>
        <select
          id="admin-fb-rating"
          data-autofocus
          value={input.rating ?? ''}
          onChange={(e) => update('rating', Number(e.target.value))}
        >
          {RATINGS.map((r) => (
            <option key={r.value} value={r.value}>
              {r.emoji} {r.value}/5 {r.label}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor="admin-fb-topic">Topic</label>
        <select id="admin-fb-topic" value={input.topic} onChange={(e) => update('topic', e.target.value)}>
          {topics.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>
      <div className="field field--wide">
        <label htmlFor="admin-fb-message">Message</label>
        <textarea
          id="admin-fb-message"
          rows={4}
          maxLength={MESSAGE_MAX}
          value={input.message}
          onChange={(e) => update('message', e.target.value)}
          aria-invalid={errors.message ? true : undefined}
          aria-describedby={errors.message ? 'admin-fb-message-error' : undefined}
        />
        {errors.message && (
          <p id="admin-fb-message-error" className="field-error">
            {errors.message}
          </p>
        )}
      </div>
      <div className="field">
        <label htmlFor="admin-fb-name">
          Name <span className="optional">optional</span>
        </label>
        <input id="admin-fb-name" type="text" maxLength={60} value={input.name} onChange={(e) => update('name', e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="admin-fb-email">
          Email <span className="optional">optional</span>
        </label>
        <input
          id="admin-fb-email"
          type="email"
          maxLength={120}
          value={input.email}
          onChange={(e) => update('email', e.target.value)}
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={errors.email ? 'admin-fb-email-error' : undefined}
        />
        {errors.email && (
          <p id="admin-fb-email-error" className="field-error">
            {errors.email}
          </p>
        )}
      </div>
      <SaveFooter saving={saving} failed={failed} label={row ? 'Save changes' : 'Add feedback'} />
    </form>
  );
}

function GroupForm({ row, onSave }: { row: GroupRow | null; onSave: (input: GroupInput, people: string[]) => Promise<void> }) {
  const [input, setInput] = useState<GroupInput>(
    row ? { name: row.data.name, type: row.data.type, currency: row.data.currency } : { name: '', type: 'trip', currency: 'EUR' },
  );
  const [people, setPeople] = useState('');
  const [nameError, setNameError] = useState('');
  const { saving, failed, save } = useSave();

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!input.name.trim()) {
      setNameError('Give the group a name');
      const form = e.currentTarget;
      requestAnimationFrame(() => form.querySelector<HTMLElement>('#admin-group-name')?.focus());
      return;
    }
    save(() => onSave(input, parsePeople(people)));
  }

  return (
    <form className="expense-form" onSubmit={handleSubmit} noValidate>
      <div className="field field--wide">
        <label htmlFor="admin-group-name">Name</label>
        <input
          id="admin-group-name"
          type="text"
          data-autofocus
          maxLength={60}
          placeholder="e.g. Lisbon trip"
          value={input.name}
          onChange={(e) => {
            setInput((prev) => ({ ...prev, name: e.target.value }));
            if (nameError) setNameError('');
          }}
          aria-invalid={nameError ? true : undefined}
          aria-describedby={nameError ? 'admin-group-name-error' : undefined}
        />
        {nameError && (
          <p id="admin-group-name-error" className="field-error">
            {nameError}
          </p>
        )}
      </div>
      <div className="field">
        <label htmlFor="admin-group-type">Type</label>
        <select
          id="admin-group-type"
          value={input.type}
          onChange={(e) => setInput((prev) => ({ ...prev, type: e.target.value as GroupInput['type'] }))}
        >
          {EVENT_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.emoji} {t.label}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor="admin-group-currency">Currency</label>
        <select
          id="admin-group-currency"
          value={input.currency}
          onChange={(e) => setInput((prev) => ({ ...prev, currency: e.target.value as GroupInput['currency'] }))}
        >
          {CURRENCIES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.symbol} {c.name}
            </option>
          ))}
        </select>
      </div>
      {!row && (
        <div className="field field--wide">
          <label htmlFor="admin-group-people">
            People <span className="optional">optional, separated by commas</span>
          </label>
          <input
            id="admin-group-people"
            type="text"
            placeholder="Ana, Ben, Cleo"
            value={people}
            onChange={(e) => setPeople(e.target.value)}
          />
        </div>
      )}
      <SaveFooter saving={saving} failed={failed} label={row ? 'Save changes' : 'Create group'} />
    </form>
  );
}
