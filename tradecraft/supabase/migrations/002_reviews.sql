begin;

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  reviewer_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  comment text not null check (char_length(comment) <= 2000 and comment ~ '[^[:space:]]'),
  created_at timestamptz not null default now(),
  unique (reviewer_id, recipient_id),
  check (reviewer_id <> recipient_id)
);

create index reviews_recipient_idx on public.reviews (recipient_id);

alter table public.reviews enable row level security;
revoke all on public.reviews from public, anon, authenticated;
grant select on public.reviews to anon, authenticated;
grant insert (recipient_id, rating, comment) on public.reviews to authenticated;

-- The profile table already uses RLS to expose only listed students.
create policy reviews_read on public.reviews for select to anon, authenticated using (
  exists (select 1 from public.profiles where id = reviewer_id)
  and exists (select 1 from public.profiles where id = recipient_id)
);
create policy reviews_submit on public.reviews for insert to authenticated with check (
  reviewer_id = (select auth.uid())
  and exists (select 1 from public.profiles where id = reviewer_id)
  and exists (select 1 from public.profiles where id = recipient_id)
);

commit;
