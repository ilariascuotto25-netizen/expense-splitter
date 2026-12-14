-- The admin page stays open to view, but only admins can change other people's data.
-- Everyone keeps full control of their own groups through the "own groups" policies.
drop policy "Open admin: add groups" on public.groups;
drop policy "Open admin: change groups" on public.groups;
drop policy "Open admin: delete groups" on public.groups;
drop policy "Open admin: change feedback" on public.feedback;
drop policy "Open admin: delete feedback" on public.feedback;

-- Admins can add groups (with no owner) and change or delete any group.
create policy "Admins add groups" on public.groups
  for insert to authenticated with check ((select public.is_admin()));
create policy "Admins change any group" on public.groups
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Admins delete any group" on public.groups
  for delete to authenticated using ((select public.is_admin()));

-- Admins can change or delete any feedback (anyone can still send it).
create policy "Admins change feedback" on public.feedback
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Admins delete feedback" on public.feedback
  for delete to authenticated using ((select public.is_admin()));
