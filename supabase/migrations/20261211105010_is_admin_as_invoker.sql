-- is_admin only needs to read the caller's own admins row, which RLS already allows.
alter function public.is_admin() security invoker;
