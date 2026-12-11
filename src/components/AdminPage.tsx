import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import {
  createFeedback,
  createGroup,
  deleteFeedback,
  deleteGroup,
  groupSpent,
  loadAdminData,
  parsePeople,
  summarize,
  updateFeedback,
  updateGroup,
  type AdminData,
  type FeedbackRow,
  type GroupInput,
  type GroupRow,
} from '../lib/admin';
import { EVENT_TYPES, eventTypeLabel } from '../lib/events';
import { MESSAGE_MAX, RATINGS, TOPICS, validateFeedback, type FeedbackErrors, type FeedbackInput } from '../lib/feedback';
import { CURRENCIES } from '../lib/format';
import { Dialog } from './Dialog';
import { Money } from './Money';
import { TypeEmoji } from './TypeEmoji';

interface Props {
  onNotify: (message: string) => void;
}

const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const when = (iso: string | null) => (iso ? dateTime.format(new Date(iso)) : '—');

/** Which dialog is open: adding or editing feedback or a group. */
type Editing =
  | { kind: 'feedback'; row: FeedbackRow | null }
  | { kind: 'group'; row: GroupRow | null }
  | null;

export function AdminPage({ onNotify }: Props) {
  const [data, setData] = useState<AdminData | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Editing>(null);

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
            Add, edit and delete the feedback and groups saved to Supabase. Open to anyone with the link, for the
            course demo.
          </p>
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
            count={data.feedback.length}
            empty="No feedback yet."
            action={
              <button type="button" className="btn btn--primary btn--sm" onClick={() => setEditing({ kind: 'feedback', row: null })}>
                Add feedback
              </button>
            }
          >
            <thead>
              <tr>
                <th scope="col">Sent</th>
                <th scope="col">Rating</th>
                <th scope="col">Topic</th>
                <th scope="col">Message</th>
                <th scope="col">From</th>
                <th scope="col">
                  <span className="visually-hidden">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.feedback.map((f) => {
                const rating = RATINGS.find((r) => r.value === f.rating);
                const who = f.name ?? 'Anonymous';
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
                    <td>
                      <RowActions
                        label={`feedback from ${who}, ${when(f.created_at)}`}
                        onEdit={() => setEditing({ kind: 'feedback', row: f })}
                        onDelete={() => removeFeedback(f)}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </AdminSection>

          <AdminSection
            title="Groups"
            count={data.groups.length}
            empty="No groups saved yet."
            action={
              <button type="button" className="btn btn--primary btn--sm" onClick={() => setEditing({ kind: 'group', row: null })}>
                New group
              </button>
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
                <th scope="col">
                  <span className="visually-hidden">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.groups.map((g) => (
                <tr key={g.row_id}>
                  <td>
                    <span className="admin-table__group">
                      <TypeEmoji type={g.data.type} />
                      <span>
                        {g.data.name}
                        <span className="admin-table__sub">{eventTypeLabel(g.data.type)}</span>
                      </span>
                    </span>
                  </td>
                  <td className="admin-table__nowrap">
                    {g.owner_id ? 'A signed-in user' : <span className="muted">Admin page</span>}
                  </td>
                  <td className="admin-table__num">{g.data.people.length}</td>
                  <td className="admin-table__num">{g.data.expenses.filter((e) => e.kind !== 'payment').length}</td>
                  <td className="admin-table__num admin-table__nowrap">
                    <Money cents={groupSpent(g.data)} currency={g.data.currency} />
                  </td>
                  <td className="admin-table__nowrap">{when(g.updated_at)}</td>
                  <td>
                    <RowActions
                      label={`group ${g.data.name}`}
                      onEdit={() => setEditing({ kind: 'group', row: g })}
                      onDelete={() => removeGroup(g)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </AdminSection>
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
  count,
  empty,
  action,
  children,
}: {
  title: string;
  count: number;
  empty: string;
  action: ReactNode;
  children: ReactNode;
}) {
  const id = `admin-${title.toLowerCase()}`;
  return (
    <section className="card admin-section" aria-labelledby={id}>
      <div className="admin-section__head">
        <h2 id={id} className="admin-section__title">
          {title} <span className="pill">{count}</span>
        </h2>
        {action}
      </div>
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
