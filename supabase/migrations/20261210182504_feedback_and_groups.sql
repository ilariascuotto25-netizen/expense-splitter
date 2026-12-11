-- Feedback form submissions. Anyone may send one; nobody can read them through the API
-- (read them in the Supabase dashboard).
create table public.feedback (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  rating smallint not null check (rating between 1 and 5),
  topic text not null check (char_length(topic) between 1 and 60),
  message text not null check (char_length(message) between 10 and 1000),
  name text check (char_length(name) <= 100),
  email text check (char_length(email) <= 254)
);
alter table public.feedback enable row level security;
create policy "Anyone can send feedback" on public.feedback
  for insert to anon, authenticated with check (true);

-- Each signed-in person's groups. One row per group; the group (people, expenses,
-- currency...) is stored as JSON, exactly as the app uses it.
create table public.groups (
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (owner_id, id)
);
alter table public.groups enable row level security;
create policy "Read own groups" on public.groups
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy "Add own groups" on public.groups
  for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "Change own groups" on public.groups
  for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "Delete own groups" on public.groups
  for delete to authenticated using ((select auth.uid()) = owner_id);
