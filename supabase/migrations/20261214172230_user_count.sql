-- How many accounts exist, for the admin page's counters. Returns only a number,
-- no names or emails, so it's open to everyone who can view the admin page.
create function public.user_count()
returns bigint
language sql stable security definer set search_path = ''
as $$ select count(*) from auth.users $$;
revoke execute on function public.user_count() from public;
grant execute on function public.user_count() to anon, authenticated;
