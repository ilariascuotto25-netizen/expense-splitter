-- Lets an admin make another account an admin, or take that away again.
-- Nobody can change their own role, so there is always at least one admin.
create function public.admin_set_role(target uuid, make_admin boolean)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if not exists (select 1 from public.admins a where a.user_id = me) then
    raise exception 'Only admins can change roles' using errcode = '42501';
  end if;
  if target = me then
    raise exception 'You can''t change your own role' using errcode = '22023';
  end if;
  if not exists (select 1 from auth.users u where u.id = target) then
    raise exception 'No such user' using errcode = '22023';
  end if;
  if make_admin then
    insert into public.admins (user_id) values (target) on conflict (user_id) do nothing;
  else
    delete from public.admins where user_id = target;
  end if;
end;
$$;
revoke execute on function public.admin_set_role(uuid, boolean) from public, anon;
grant execute on function public.admin_set_role(uuid, boolean) to authenticated;
