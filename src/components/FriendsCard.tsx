import { useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { FRIEND_NAME_MAX, sortFriends } from '../lib/friends';
import { initials } from '../lib/people';

interface Props {
  friends: string[];
  /** Each returns an error message, or null when it worked. */
  onAdd: (name: string) => string | null;
  onRename: (from: string, to: string) => string | null;
  onRemove: (name: string) => void;
}

/** The saved friends list on the home page: add, rename and remove names. */
export function FriendsCard({ friends, onAdd, onRename, onRemove }: Props) {
  const [newName, setNewName] = useState('');
  const [addError, setAddError] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const sorted = sortFriends(friends);

  function handleAdd(e: FormEvent) {
    e.preventDefault();
    const problem = onAdd(newName);
    if (problem) {
      setAddError(problem);
      return;
    }
    setNewName('');
    setAddError('');
  }

  return (
    <section className="card friends" aria-labelledby="friends-heading">
      <header className="card__header">
        <h2 id="friends-heading">Your friends</h2>
        <span className="pill">{friends.length}</span>
      </header>
      <p className="muted friends__intro">
        People you add to a crew are saved here, so you can pick them in one tap next time.
      </p>

      {sorted.length > 0 ? (
        <ul className="friends__list" aria-label="Saved friends">
          {sorted.map((name) =>
            editing === name ? (
              <li key={name} className="friend friend--editing">
                <RenameForm
                  name={name}
                  onSave={(to) => {
                    const problem = onRename(name, to);
                    if (!problem) setEditing(null);
                    return problem;
                  }}
                  onCancel={() => setEditing(null)}
                />
              </li>
            ) : (
              <li key={name} className="friend">
                <FriendAvatar name={name} />
                <span className="friend__name">{name}</span>
                <span className="friend__actions">
                  <button type="button" className="icon-btn icon-btn--sm" onClick={() => setEditing(name)} aria-label={`Rename ${name}`}>
                    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                      <path
                        d="M10.9 2.6a1.5 1.5 0 0 1 2.1 0l.4.4a1.5 1.5 0 0 1 0 2.1L6.2 12.3l-3.2.8.8-3.2 7.1-7.3Z"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className="icon-btn icon-btn--sm friend__remove"
                    onClick={() => onRemove(name)}
                    aria-label={`Remove ${name} from your friends`}
                  >
                    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                      <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                    </svg>
                  </button>
                </span>
              </li>
            ),
          )}
        </ul>
      ) : (
        <p className="friends__empty">No friends saved yet.</p>
      )}

      <form className="inline-form friends__add" onSubmit={handleAdd} noValidate>
        <label htmlFor="friend-new" className="visually-hidden">
          Add a friend
        </label>
        <input
          id="friend-new"
          type="text"
          autoComplete="off"
          maxLength={FRIEND_NAME_MAX + 10}
          placeholder="Add a friend’s name"
          value={newName}
          onChange={(e) => {
            setNewName(e.target.value);
            if (addError) setAddError('');
          }}
          aria-invalid={addError ? true : undefined}
          aria-describedby={addError ? 'friend-new-error' : undefined}
        />
        <button type="submit" className="btn btn--outline">
          Add
        </button>
      </form>
      {addError && (
        <p id="friend-new-error" className="field-error" role="alert">
          {addError}
        </p>
      )}
      <p className="muted friends__note">Renaming or removing a friend here doesn’t change groups you’ve already made.</p>
    </section>
  );
}

function FriendAvatar({ name }: { name: string }) {
  return (
    <span className="avatar avatar--sm" aria-hidden="true">
      {initials(name)}
    </span>
  );
}

function RenameForm({
  name,
  onSave,
  onCancel,
}: {
  name: string;
  onSave: (to: string) => string | null;
  onCancel: () => void;
}) {
  const [value, setValue] = useState(name);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const id = `friend-rename-${name.replace(/\W+/g, '-')}`;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const problem = onSave(value);
    if (problem) {
      setError(problem);
      inputRef.current?.focus();
    }
  }

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Escape') {
      e.preventDefault();
      onCancel();
    }
  }

  return (
    <form className="friend__rename" onSubmit={handleSubmit} noValidate>
      <FriendAvatar name={value || name} />
      <label htmlFor={id} className="visually-hidden">
        New name for {name}
      </label>
      <input
        ref={inputRef}
        id={id}
        type="text"
        autoComplete="off"
        autoFocus
        maxLength={FRIEND_NAME_MAX + 10}
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          if (error) setError('');
        }}
        onKeyDown={onKey}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      <button type="submit" className="btn btn--primary btn--sm">
        Save
      </button>
      <button type="button" className="btn btn--ghost btn--sm" onClick={onCancel}>
        Cancel
      </button>
      {error && (
        <p id={`${id}-error`} className="field-error friend__error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
