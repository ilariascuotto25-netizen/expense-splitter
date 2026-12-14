import { useState, type FormEvent, type KeyboardEvent } from 'react';
import { EVENT_TYPES } from '../lib/events';
import { CURRENCIES } from '../lib/format';
import { routes } from '../lib/router';
import { hasFriend } from '../lib/friends';
import type { Currency, EventType } from '../lib/types';
import { FriendChoices } from './FriendChoices';

const PLACEHOLDERS: Record<EventType, string> = {
  trip: 'Lisbon in May',
  household: 'Flat on Via Roma',
  'night-out': "Sam's birthday",
  dinner: 'Friday dinner club',
  other: 'Office gift',
};

interface Props {
  /** Saved friends, offered as one-tap picks. */
  friends: string[];
  onCreate: (input: { name: string; type: EventType; currency: Currency; people: string[] }) => void;
}

type Errors = Partial<Record<'name' | 'people' | 'person', string>>;

export function NewEventPage({ friends, onCreate }: Props) {
  const [name, setName] = useState('');
  const [type, setType] = useState<EventType>('trip');
  const [currency, setCurrency] = useState<Currency>('EUR');
  const [people, setPeople] = useState<string[]>([]);
  const [personName, setPersonName] = useState('');
  const [errors, setErrors] = useState<Errors>({});

  function addPerson() {
    const trimmed = personName.trim();
    if (!trimmed) return;
    if (people.some((p) => p.toLowerCase() === trimmed.toLowerCase())) {
      setErrors((e) => ({ ...e, person: `${trimmed} is already on the list` }));
      return;
    }
    setPeople((list) => [...list, trimmed]);
    setPersonName('');
    setErrors((e) => ({ ...e, person: undefined, people: undefined }));
  }

  function toggleFriend(name: string) {
    setPeople((list) =>
      hasFriend(list, name) ? list.filter((p) => p.toLowerCase() !== name.toLowerCase()) : [...list, name],
    );
    setErrors((e) => ({ ...e, person: undefined, people: undefined }));
  }

  function onPersonKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      e.preventDefault();
      addPerson();
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    // A name still in the box counts: people often type it and hit Create.
    const pendingName = personName.trim();
    const all =
      pendingName && !people.some((p) => p.toLowerCase() === pendingName.toLowerCase())
        ? [...people, pendingName]
        : people;
    const next: Errors = {};
    if (!name.trim()) next.name = 'Give the group a name';
    if (all.length < 2) next.people = 'Add at least two people';
    setErrors(next);
    if (Object.keys(next).length > 0) {
      setPeople(all);
      setPersonName('');
      return;
    }
    onCreate({ name, type, currency, people: all });
  }

  return (
    <>
      <a className="back-link" href={routes.home}>
        <span aria-hidden="true">←</span> All groups
      </a>
      <header className="page-header">
        <p className="hero__eyebrow">New group</p>
        <h1 id="page-title" tabIndex={-1}>
          What are you splitting?
        </h1>
      </header>

      <form className="card new-event" onSubmit={handleSubmit} noValidate>
        <fieldset className="field new-event__section">
          <legend>
            <span className="card__step" aria-hidden="true">01</span> Type
          </legend>
          <div className="type-options">
            {EVENT_TYPES.map((t) => (
              <label key={t.value} className={`type-option${type === t.value ? ' type-option--on' : ''}`}>
                <input
                  type="radio"
                  name="event-type"
                  value={t.value}
                  checked={type === t.value}
                  onChange={() => setType(t.value)}
                />
                <span className="type-option__emoji" aria-hidden="true">
                  {t.emoji}
                </span>
                <span>{t.label}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="new-event__section new-event__row">
          <div className="field">
            <label htmlFor="event-name">
              <span className="card__step" aria-hidden="true">02</span> Name
            </label>
            <input
              id="event-name"
              type="text"
              maxLength={40}
              placeholder={`e.g. ${PLACEHOLDERS[type]}`}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errors.name) setErrors((x) => ({ ...x, name: undefined }));
              }}
              aria-invalid={errors.name ? true : undefined}
              aria-describedby={errors.name ? 'event-name-error' : undefined}
            />
            {errors.name && (
              <p id="event-name-error" className="field-error">
                {errors.name}
              </p>
            )}
          </div>
          <div className="field field--narrow">
            <label htmlFor="event-currency">Currency</label>
            <select id="event-currency" value={currency} onChange={(e) => setCurrency(e.target.value as Currency)}>
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.symbol} {c.code}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field new-event__section">
          <label htmlFor="event-person">
            <span className="card__step" aria-hidden="true">03</span> Who's in?
          </label>
          <div className="inline-form">
            <input
              id="event-person"
              type="text"
              maxLength={30}
              autoComplete="off"
              placeholder="Add a name and press Enter"
              value={personName}
              onChange={(e) => {
                setPersonName(e.target.value);
                if (errors.person) setErrors((x) => ({ ...x, person: undefined }));
              }}
              onKeyDown={onPersonKey}
              aria-invalid={errors.person || errors.people ? true : undefined}
              aria-describedby={errors.person ? 'person-error' : errors.people ? 'people-error' : undefined}
            />
            <button type="button" className="btn btn--outline" onClick={addPerson}>
              Add
            </button>
          </div>
          {errors.person && (
            <p id="person-error" className="field-error">
              {errors.person}
            </p>
          )}
          {errors.people && (
            <p id="people-error" className="field-error">
              {errors.people}
            </p>
          )}
          <FriendChoices id="new-group-friends" friends={friends} chosen={people} mode="toggle" onPick={toggleFriend} />
          {people.length > 0 && (
            <ul className="chips" aria-label="People in this group">
              {people.map((p) => (
                <li key={p} className="chip">
                  <span className="avatar avatar--sm" aria-hidden="true">
                    {p.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="chip__name">{p}</span>
                  <button
                    type="button"
                    className="chip__remove"
                    onClick={() => setPeople((list) => list.filter((x) => x !== p))}
                    aria-label={`Remove ${p}`}
                  >
                    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                      <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    </svg>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="new-event__footer">
          <a className="btn btn--ghost" href={routes.home}>
            Cancel
          </a>
          <button type="submit" className="btn btn--primary btn--lg">
            Create group
          </button>
        </div>
      </form>
    </>
  );
}
