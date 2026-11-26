-- AQLO Studio gallery: paste all of this into Supabase > SQL Editor, then press Run.
-- Everyone can see every draft. Each person can only change or delete their own.

create table if not exists public.drafts (
  id          uuid primary key default gen_random_uuid(),
  owner       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  designer    text not null check (char_length(designer) between 1 and 40),
  title       text not null check (char_length(title) between 1 and 80),
  doc         jsonb not null check (octet_length(doc::text) < 4000000),
  thumb       text check (thumb is null or octet_length(thumb) < 400000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.drafts enable row level security;

drop policy if exists "Anyone can view drafts"   on public.drafts;
drop policy if exists "Add your own drafts"      on public.drafts;
drop policy if exists "Edit your own drafts"     on public.drafts;
drop policy if exists "Delete your own drafts"   on public.drafts;

create policy "Anyone can view drafts" on public.drafts
  for select using (true);
create policy "Add your own drafts" on public.drafts
  for insert to authenticated with check (owner = auth.uid());
create policy "Edit your own drafts" on public.drafts
  for update to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
create policy "Delete your own drafts" on public.drafts
  for delete to authenticated using (owner = auth.uid());

create index if not exists drafts_updated_idx on public.drafts (updated_at desc);
