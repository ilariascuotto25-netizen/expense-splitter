import { useState, type FormEvent } from 'react';
import type { Person } from '../lib/types';
import { Avatar } from './Avatar';
import { Dialog } from './Dialog';
import { FriendChoices } from './FriendChoices';

interface Props {
  people: Person[];
  /** Returns an error message, or null when the person was added. */
  onAdd: (name: string) => string | null;
  onRemove: (person: Person) => void;
  /** Number of payments still needed to settle the group. */
  pendingPayments: number;
  onSettleUp: () => void;
  friends: string[];
}

export function PeoplePanel({ people, onAdd, onRemove, pendingPayments, onSettleUp, friends }: Props) {
  const [adding, setAdding] = useState(false);

  return (
    <section className="card card--people" aria-labelledby="people-heading">
      <header className="card__header">
        <h2 id="people-heading">The crew</h2>
        <span className="pill">
          {people.length} {people.length === 1 ? 'person' : 'people'}
        </span>
      </header>

      <ul className="chips chips--crew" aria-label="People in this group">
        {people.map((p) => (
          <li key={p.id} className="chip">
            <Avatar person={p} size="sm" />
            <span className="chip__name">{p.name}</span>
            <button
              type="button"
              className="chip__remove"
              onClick={() => onRemove(p)}
              aria-label={`Remove ${p.name}`}
            >
              <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          </li>
        ))}
        <li>
          <button type="button" className="chip chip--add" onClick={() => setAdding(true)}>
            <span className="chip--add__icon" aria-hidden="true">
              <svg viewBox="0 0 16 16" width="14" height="14">
                <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </span>
            Add
          </button>
        </li>
      </ul>
      {people.length < 2 && <p className="card__hint card__hint--start">Add at least two people to start splitting.</p>}

      <div className="card__footer">
        <button type="button" className="btn btn--primary btn--lg btn--block" onClick={onSettleUp}>
          Settle up
          {pendingPayments > 0 && (
            <span className="btn__badge">
              {pendingPayments}
              <span className="visually-hidden"> payment{pendingPayments === 1 ? '' : 's'} to settle</span>
            </span>
          )}
        </button>
      </div>

      <Dialog open={adding} onClose={() => setAdding(false)} title="Add to the crew" size="sm">
        <AddPersonForm
          friends={friends}
          taken={people.map((p) => p.name)}
          onAdd={(name) => {
            const problem = onAdd(name);
            if (!problem) setAdding(false);
            return problem;
          }}
        />
      </Dialog>
    </section>
  );
}

function AddPersonForm({
  onAdd,
  friends,
  taken,
}: {
  onAdd: (name: string) => string | null;
  friends: string[];
  taken: string[];
}) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(onAdd(name));
  }

  return (
    <form className="dialog-form" onSubmit={handleSubmit} noValidate>
      <div className="field">
        <label htmlFor="person-name">Name</label>
        <input
          id="person-name"
          type="text"
          autoComplete="off"
          maxLength={30}
          placeholder="e.g. Alex"
          data-autofocus
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (error) setError(null);
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'person-error' : undefined}
        />
        {error && (
          <p id="person-error" className="field-error" role="alert">
            {error}
          </p>
        )}
      </div>
      <button type="submit" className="btn btn--primary btn--lg btn--block">
        Add
      </button>
      <FriendChoices id="crew-friends" friends={friends} chosen={taken} mode="add" onPick={(f) => setError(onAdd(f))} />
    </form>
  );
}
