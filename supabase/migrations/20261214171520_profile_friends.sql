-- Friends' names people have added to their crews, saved so they can reuse and edit them.
-- Covered by the existing "own profile" policies: only the account itself can read or change them.
alter table public.profiles
  add column friends text[] not null default '{}'
  check (cardinality(friends) <= 200);
