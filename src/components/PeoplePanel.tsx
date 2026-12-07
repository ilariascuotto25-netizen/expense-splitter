import { useState, type FormEvent } from 'react';
import type { Person } from '../lib/types';
import { Avatar } from './Avatar';

interface Props {
  people: Person[];
  onAdd: (name: string) => string | null;
  onRemove: (person: Person) => void;
}

export function PeoplePanel({ people, onAdd, onRemove }: Props) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const problem = onAdd(name);
    setError(problem);
    if (!problem) setName('');
  }

  return (
    <section className="card card--people" aria-labelledby="people-heading">
      <header className="card__header">
        <h2 id="people-heading">
          <span className="card__step" aria-hidden="true">01</span> The crew
        </h2>
        <span className="pill">{people.length} {people.length === 1 ? 'person' : 'people'}</span>
      </header>

      <form className="inline-form" onSubmit={handleSubmit} noValidate>
        <label htmlFor="person-name" className="visually-hidden">Name</label>
        <input
          id="person-name"
          type="text"
          placeholder="Add a name…"
          autoComplete="off"
          maxLength={30}
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'person-error' : undefined}
        />
        <button type="submit" className="btn btn--secondary">Add</button>
      </form>
      {error && <p id="person-error" className="field-error" role="alert">{error}</p>}

      {people.length > 0 ? (
        <ul className="chips" aria-label="People in this group">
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
                  <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">Add at least two people to start splitting.</p>
      )}
    </section>
  );
}
