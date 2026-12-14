-- Each account's editable profile. Name and photo override what Google provides.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (display_name is null or char_length(display_name) between 1 and 50),
  -- Path of the uploaded photo inside the avatars bucket, e.g. '<user id>/1734000000.webp'.
  avatar_path text check (avatar_path is null or char_length(avatar_path) <= 200),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "Read own profile" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "Create own profile" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);
create policy "Edit own profile" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "Admins read all profiles" on public.profiles
  for select to authenticated using ((select public.is_admin()));

-- Profile photos. Public to view (so they can be shown as images), but people can
-- only upload, replace or delete files in their own folder (named after their user id).
-- Files are small: the app crops and shrinks photos to 256x256 before uploading.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 524288, array['image/webp', 'image/jpeg', 'image/png']);

create policy "Avatars: see own files" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Avatars: upload to own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Avatars: replace own files" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Avatars: delete own files" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- The admin Users list now prefers the edited profile name and photo.
drop function public.admin_users();
create function public.admin_users()
returns table (
  id uuid,
  email text,
  name text,
  avatar_url text,
  avatar_path text,
  providers text[],
  is_admin boolean,
  created_at timestamptz,
  last_sign_in_at timestamptz
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.admins a where a.user_id = (select auth.uid())) then
    raise exception 'Only admins can list users' using errcode = '42501';
  end if;
  return query
    select
      u.id,
      u.email::text,
      coalesce(p.display_name, u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name'),
      coalesce(u.raw_user_meta_data->>'avatar_url', u.raw_user_meta_data->>'picture'),
      p.avatar_path,
      coalesce(array(select distinct i.provider from auth.identities i where i.user_id = u.id order by 1), '{}'),
      exists (select 1 from public.admins a where a.user_id = u.id),
      u.created_at,
      u.last_sign_in_at
    from auth.users u
    left join public.profiles p on p.id = u.id
    order by u.created_at desc;
end;
$$;
revoke execute on function public.admin_users() from public, anon;
grant execute on function public.admin_users() to authenticated;
