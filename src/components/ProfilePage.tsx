import { useEffect, useId, useRef, useState, type DragEvent, type FormEvent } from 'react';
import type { Profile } from '../lib/profile';
import { navigate, routes } from '../lib/router';
import {
  deleteAvatar,
  mergeProfile,
  NAME_MAX,
  prepareAvatar,
  saveProfileRow,
  uploadAvatar,
  validateAvatarFile,
  validateDisplayName,
  type ProfileRow,
} from '../lib/userProfile';
import { UserAvatar } from './UserAvatar';

interface Props {
  ready: boolean;
  userId: string | null;
  /** What Google (or the email account) provides, before any edits. */
  base: Profile | null;
  /** undefined while loading. */
  row: ProfileRow | null | undefined;
  onSaved: (row: ProfileRow) => void;
  onNotify: (message: string) => void;
}

export function ProfilePage({ ready, userId, base, row, onSaved, onNotify }: Props) {
  return (
    <div className="account-page">
      <header className="page-header">
        <p className="hero__eyebrow">Profile</p>
        <h1 id="page-title" tabIndex={-1}>
          Your profile
        </h1>
        <p className="page-header__meta">Choose the name and photo people see for you in Splitzy.</p>
      </header>

      {!ready || (userId && row === undefined) ? (
        <section className="card account-card" aria-busy="true">
          <p className="muted">
            <span className="spinner" aria-hidden="true" /> Loading your profile…
          </p>
        </section>
      ) : !userId || !base ? (
        <section className="card account-card">
          <p className="muted">Sign in to set your name and photo.</p>
          <div>
            <a className="btn btn--primary" href={routes.account}>
              Sign in
            </a>
          </div>
        </section>
      ) : (
        <ProfileForm userId={userId} base={base} row={row ?? null} onSaved={onSaved} onNotify={onNotify} />
      )}
    </div>
  );
}

type Photo = { kind: 'keep' } | { kind: 'remove' } | { kind: 'new'; blob: Blob; preview: string };

function ProfileForm({
  userId,
  base,
  row,
  onSaved,
  onNotify,
}: {
  userId: string;
  base: Profile;
  row: ProfileRow | null;
  onSaved: (row: ProfileRow) => void;
  onNotify: (message: string) => void;
}) {
  const savedName = row?.display_name ?? '';
  const [name, setName] = useState(savedName);
  const [nameError, setNameError] = useState('');
  const [photo, setPhoto] = useState<Photo>({ kind: 'keep' });
  const [photoError, setPhotoError] = useState('');
  const [preparing, setPreparing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const ids = useId();

  // Free the preview image when it's replaced or the page closes.
  const preview = photo.kind === 'new' ? photo.preview : null;
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  const hasSavedPhoto = Boolean(row?.avatar_path);
  const showsCustomPhoto = photo.kind === 'new' || (photo.kind === 'keep' && hasSavedPhoto);
  const shown: Profile = {
    ...base,
    name: name.trim() || base.name,
    avatarUrl:
      photo.kind === 'new'
        ? photo.preview
        : photo.kind === 'remove'
          ? base.avatarUrl
          : (mergeProfile(base, row)?.avatarUrl ?? null),
  };
  const dirty = name.trim() !== savedName.trim() || photo.kind !== 'keep';

  async function pick(file: File | undefined) {
    if (!file) return;
    const problem = validateAvatarFile(file);
    if (problem) {
      setPhotoError(problem);
      return;
    }
    setPhotoError('');
    setPreparing(true);
    try {
      const blob = await prepareAvatar(file);
      setPhoto({ kind: 'new', blob, preview: URL.createObjectURL(blob) });
    } catch (err) {
      console.error('Photo not read', err);
      setPhotoError('Couldn’t read that photo. Try a JPG or PNG.');
    } finally {
      setPreparing(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    pick(e.dataTransfer.files[0]);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const problem = validateDisplayName(name);
    if (problem) {
      setNameError(problem);
      nameRef.current?.focus();
      return;
    }
    setSaving(true);
    setSaveError('');
    const oldPath = row?.avatar_path ?? null;
    let uploaded: string | null = null;
    try {
      if (photo.kind === 'new') uploaded = await uploadAvatar(userId, photo.blob);
      const avatar_path = photo.kind === 'new' ? uploaded : photo.kind === 'remove' ? null : oldPath;
      const saved = await saveProfileRow(userId, { display_name: name.trim() || null, avatar_path });
      if (oldPath && oldPath !== saved.avatar_path) void deleteAvatar(oldPath);
      onSaved(saved);
      onNotify('Profile saved');
      navigate(routes.account);
    } catch (err) {
      console.error('Profile not saved', err);
      if (uploaded) void deleteAvatar(uploaded);
      setSaveError('Couldn’t save your profile. Check your connection and try again.');
      setSaving(false);
    }
  }

  return (
    <form className="card account-card profile-form" onSubmit={handleSubmit} noValidate aria-busy={saving}>
      <div
        className={`profile-photo${dragging ? ' profile-photo--drag' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        <button
          type="button"
          className="profile-photo__pick"
          onClick={() => fileRef.current?.click()}
          disabled={saving || preparing}
          aria-label={showsCustomPhoto ? 'Change photo' : 'Upload a photo'}
        >
          <UserAvatar profile={shown} size="xl" />
          <span className="profile-photo__badge" aria-hidden="true">
            {preparing ? (
              <span className="spinner" />
            ) : (
              <svg viewBox="0 0 20 20" width="16" height="16">
                <path
                  fill="currentColor"
                  d="M7.4 3.5a1 1 0 0 0-.86.5L5.8 5.2H4A2 2 0 0 0 2 7.2v7.3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.2a2 2 0 0 0-2-2h-1.8l-.74-1.2a1 1 0 0 0-.86-.5H7.4ZM10 7.5a3.3 3.3 0 1 1 0 6.6 3.3 3.3 0 0 1 0-6.6Z"
                />
              </svg>
            )}
          </span>
        </button>
        <div className="profile-photo__text">
          <p className="profile-photo__title">Profile photo</p>
          <p className="muted profile-photo__hint" id={`${ids}-photo-hint`}>
            {photo.kind === 'new'
              ? 'New photo ready. Save to use it.'
              : photo.kind === 'remove'
                ? base.avatarUrl
                  ? 'Your Google picture will be used instead.'
                  : 'Your initials will be shown instead.'
                : 'Drop a photo here or choose one. It’s cropped to a square.'}
          </p>
          <div className="profile-photo__actions">
            <button
              type="button"
              className="btn btn--outline btn--sm"
              onClick={() => fileRef.current?.click()}
              disabled={saving || preparing}
              aria-describedby={`${ids}-photo-hint`}
            >
              {preparing ? 'Preparing…' : showsCustomPhoto ? 'Change photo' : 'Upload a photo'}
            </button>
            {photo.kind === 'new' && (
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => setPhoto({ kind: 'keep' })} disabled={saving}>
                Undo
              </button>
            )}
            {photo.kind === 'keep' && hasSavedPhoto && (
              <button
                type="button"
                className="btn btn--ghost btn--sm admin-actions__delete"
                onClick={() => setPhoto({ kind: 'remove' })}
                disabled={saving}
              >
                Remove photo
              </button>
            )}
            {photo.kind === 'remove' && (
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => setPhoto({ kind: 'keep' })} disabled={saving}>
                Undo
              </button>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="visually-hidden"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => pick(e.target.files?.[0])}
          />
          {photoError && (
            <p className="field-error" role="alert">
              {photoError}
            </p>
          )}
        </div>
      </div>

      <div className="field">
        <label htmlFor="profile-name">Display name</label>
        <input
          ref={nameRef}
          id="profile-name"
          type="text"
          autoComplete="name"
          maxLength={NAME_MAX + 10}
          placeholder={base.name ?? 'Your name'}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (nameError) setNameError('');
          }}
          aria-invalid={nameError ? true : undefined}
          aria-describedby={`profile-name-hint${nameError ? ' profile-name-error' : ''}`}
        />
        {nameError ? (
          <p id="profile-name-error" className="field-error">
            {nameError}
          </p>
        ) : null}
        <p id="profile-name-hint" className="muted profile-form__hint">
          {base.name ? `Leave empty to use your Google name, ${base.name}.` : 'Shown in the top bar and to admins.'}
        </p>
      </div>

      <div className="field">
        <label htmlFor="profile-email">Email</label>
        <input id="profile-email" type="email" value={base.email ?? ''} readOnly aria-describedby="profile-email-hint" />
        <p id="profile-email-hint" className="muted profile-form__hint">
          This is how you sign in, so it can’t be changed here.
        </p>
      </div>

      {saveError && (
        <p className="form-alert" role="alert">
          {saveError}
        </p>
      )}

      <div className="account-card__actions">
        <button type="submit" className="btn btn--primary" disabled={!dirty || saving || preparing}>
          {saving && <span className="spinner" aria-hidden="true" />}
          {saving ? 'Saving…' : 'Save changes'}
        </button>
        <a className="btn btn--outline" href={routes.account}>
          Cancel
        </a>
      </div>
    </form>
  );
}
