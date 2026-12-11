-- Who may open the admin page. Add a row here to make someone an admin.
create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
create policy "See own admin row" on public.admins
  for select to authenticated using ((select auth.uid()) = user_id);

-- True when the signed-in person is an admin.
create function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- Admins can read all feedback and every account's groups (read only).
create policy "Admins read feedback" on public.feedback
  for select to authenticated using ((select public.is_admin()));
create policy "Admins read all groups" on public.groups
  for select to authenticated using ((select public.is_admin()));

-- Accounts live in auth.users, which the app can't read directly; admins get
-- this narrow view of it.
create function public.admin_accounts()
returns table (id uuid, email text, created_at timestamptz, last_sign_in_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can list accounts' using errcode = '42501';
  end if;
  return query
    select u.id, u.email::text, u.created_at, u.last_sign_in_at
    from auth.users u
    order by u.created_at desc;
end;
$$;
revoke execute on function public.admin_accounts() from public, anon;
grant execute on function public.admin_accounts() to authenticated;

-- The project owner's account is the first admin.
insert into public.admins (user_id) select id from auth.users order by created_at limit 1;
