import { useCallback, useEffect, useState } from 'react';
import type { Profile } from './profile';
import { getSupabase, SUPABASE_URL } from './supabase';

/** What someone has edited on their profile page. Empty fields fall back to Google's. */
export interface ProfileRow {
  display_name: string | null;
  /** Path of their uploaded photo in the avatars bucket. */
  avatar_path: string | null;
}

export const NAME_MAX = 50;
/** Photos are cropped to a square and shrunk to this size before uploading. */
export const AVATAR_SIZE = 256;
/** Largest file people can pick; it's shrunk to a few kB before uploading anyway. */
export const AVATAR_PICK_MAX = 15 * 1024 * 1024;
const BUCKET = 'avatars';

export function avatarUrlFor(path: string): string {
  return `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${path.split('/').map(encodeURIComponent).join('/')}`;
}

/** The edited name and photo win over what Google provides. */
export function mergeProfile(base: Profile | null, row: ProfileRow | null): Profile | null {
  if (!base) return null;
  if (!row) return base;
  return {
    ...base,
    name: row.display_name?.trim() || base.name,
    avatarUrl: row.avatar_path ? avatarUrlFor(row.avatar_path) : base.avatarUrl,
  };
}

export function validateDisplayName(value: string): string | null {
  const name = value.trim();
  if (name.length > NAME_MAX) return `Keep it under ${NAME_MAX} characters`;
  return null;
}

export function validateAvatarFile(file: Pick<File, 'type' | 'size'>): string | null {
  if (!/^image\/(png|jpe?g|webp|gif|heic|heif|avif)$/.test(file.type)) return 'Choose a photo (JPG, PNG, WebP or GIF)';
  if (file.size > AVATAR_PICK_MAX) return 'That photo is too big. Choose one under 15 MB';
  return null;
}

/** The centred square of a width×height image, for cropping a photo to a circle-friendly square. */
export function coverCrop(width: number, height: number) {
  const side = Math.min(width, height);
  return { sx: Math.round((width - side) / 2), sy: Math.round((height - side) / 2), side };
}

/** Crop to a centred square and shrink to AVATAR_SIZE, as WebP (or JPEG where WebP isn't supported). */
export async function prepareAvatar(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const { sx, sy, side } = coverCrop(bitmap.width, bitmap.height);
  const size = Math.min(AVATAR_SIZE, side);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas not available');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, size, size);
  bitmap.close();
  const toBlob = (type: string) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.86));
  const webp = await toBlob('image/webp');
  const blob = webp?.type === 'image/webp' ? webp : await toBlob('image/jpeg');
  if (!blob) throw new Error('Photo could not be prepared');
  return blob;
}

export async function uploadAvatar(userId: string, photo: Blob): Promise<string> {
  const ext = photo.type === 'image/webp' ? 'webp' : 'jpg';
  // A new name each time, so browsers never show a cached older photo.
  const path = `${userId}/${Date.now()}.${ext}`;
  const { error } = await (await getSupabase()).storage
    .from(BUCKET)
    .upload(path, photo, { contentType: photo.type, cacheControl: '31536000', upsert: false });
  if (error) throw new Error(error.message);
  return path;
}

/** Best effort: a leftover old photo is harmless, so failures are only logged. */
export async function deleteAvatar(path: string): Promise<void> {
  const { error } = await (await getSupabase()).storage.from(BUCKET).remove([path]);
  if (error) console.warn('Old photo not removed', error.message);
}

export async function saveProfileRow(userId: string, row: ProfileRow): Promise<ProfileRow> {
  const { data, error } = await (await getSupabase())
    .from('profiles')
    .upsert({ id: userId, ...row, updated_at: new Date().toISOString() })
    .select('display_name, avatar_path')
    .single();
  if (error) throw new Error(error.message);
  return data as ProfileRow;
}

/** The signed-in person's edited profile: undefined while loading, null if they haven't edited it. */
export function useProfileRow(userId: string | null) {
  const [row, setRow] = useState<ProfileRow | null | undefined>(undefined);
  useEffect(() => {
    if (!userId) {
      setRow(undefined);
      return;
    }
    let cancelled = false;
    getSupabase()
      .then((supabase) =>
        supabase.from('profiles').select('display_name, avatar_path').eq('id', userId).maybeSingle(),
      )
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) console.warn('Profile not loaded', error.message);
        setRow((data as ProfileRow | null) ?? null);
      })
      .catch(() => !cancelled && setRow(null));
    return () => {
      cancelled = true;
    };
  }, [userId]);
  const update = useCallback((next: ProfileRow) => setRow(next), []);
  return [row, update] as const;
}
