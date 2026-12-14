-- The admin page's Users list. Accounts live in auth.users, which the app can't
-- read; this hands out a narrow view of it, and only to admins.
create function public.admin_users()
returns table (
  id uuid,
  email text,
  name text,
  avatar_url text,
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
      coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name'),
      coalesce(u.raw_user_meta_data->>'avatar_url', u.raw_user_meta_data->>'picture'),
      coalesce(array(select distinct i.provider from auth.identities i where i.user_id = u.id order by 1), '{}'),
      exists (select 1 from public.admins a where a.user_id = u.id),
      u.created_at,
      u.last_sign_in_at
    from auth.users u
    order by u.created_at desc;
end;
$$;
revoke execute on function public.admin_users() from public, anon;
grant execute on function public.admin_users() to authenticated;
