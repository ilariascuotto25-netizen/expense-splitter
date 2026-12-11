-- OPEN ADMIN (course demo): the admin page works without signing in, so anyone
-- may read, add, change and delete feedback and groups. Account emails
-- (auth.users) stay private. To close this again, drop the "Open admin" policies.

-- Groups made on the admin page belong to nobody, so owner_id may be empty.
-- A row id replaces (owner_id, id) as the key; (owner_id, id) stays unique for sync.
alter table public.groups drop constraint groups_pkey;
alter table public.groups add column row_id uuid not null default gen_random_uuid() primary key;
alter table public.groups alter column owner_id drop not null;
alter table public.groups add constraint groups_owner_id_id_key unique (owner_id, id);

create policy "Open admin: read feedback" on public.feedback
  for select to anon, authenticated using (true);
create policy "Open admin: change feedback" on public.feedback
  for update to anon, authenticated using (true) with check (true);
create policy "Open admin: delete feedback" on public.feedback
  for delete to anon, authenticated using (true);

create policy "Open admin: read groups" on public.groups
  for select to anon, authenticated using (true);
create policy "Open admin: add groups" on public.groups
  for insert to anon, authenticated with check (true);
create policy "Open admin: change groups" on public.groups
  for update to anon, authenticated using (true) with check (true);
create policy "Open admin: delete groups" on public.groups
  for delete to anon, authenticated using (true);
