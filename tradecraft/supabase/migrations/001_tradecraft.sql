begin;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 3 and 100),
  roll_no text not null unique check (roll_no ~ '^[0-9]{10}$'),
  campus text not null check (char_length(btrim(campus)) between 1 and 60),
  department text not null check (char_length(btrim(department)) between 1 and 60),
  bio text not null default '' check (char_length(bio) <= 1000),
  listed boolean not null default false
);

create table public.skills (
  id text primary key,
  name text not null check (char_length(btrim(name)) between 2 and 60 and id = lower(btrim(name)))
);

create table public.student_skills (
  student_id uuid references public.profiles(id) on delete cascade,
  skill_id text references public.skills(id),
  kind text check (kind in ('teaches', 'learning')),
  primary key (student_id, skill_id, kind)
);

alter table public.profiles enable row level security;
alter table public.skills enable row level security;
alter table public.student_skills enable row level security;

-- Restrict Supabase's default table grants. Roll numbers never appear in the directory.
revoke all on public.profiles, public.skills, public.student_skills from public, anon, authenticated;
grant select (id, name, campus, department, bio) on public.profiles to anon, authenticated;
grant select on public.skills, public.student_skills to anon, authenticated;
create policy directory_profiles on public.profiles for select to anon, authenticated using (listed);
create policy directory_skills on public.skills for select to anon, authenticated using (true);
create policy directory_links on public.student_skills for select to anon, authenticated
  using (exists (select 1 from public.profiles where id = student_id));

create function public.tradecraft_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  metadata jsonb := new.raw_user_meta_data;
  skill_list jsonb := metadata -> 'skills_to_teach';
  skill_name text;
begin
  if skill_list is null or jsonb_typeof(skill_list) <> 'array' then
    raise exception 'Choose one to five teaching skills.';
  end if;
  if jsonb_array_length(skill_list) not between 1 and 5 then
    raise exception 'Choose one to five teaching skills.';
  end if;
  if exists (select 1 from jsonb_array_elements(skill_list) as item(value) where jsonb_typeof(item.value) <> 'string') then
    raise exception 'Skills must be text.';
  end if;

  insert into public.profiles (id, name, roll_no, campus, department, bio, listed)
  values (new.id, btrim(metadata ->> 'name'), btrim(metadata ->> 'roll_no'),
    btrim(metadata ->> 'campus'), btrim(metadata ->> 'department'), coalesce(btrim(metadata ->> 'bio'), ''),
    new.email_confirmed_at is not null);

  for skill_name in select btrim(value) from jsonb_array_elements_text(skill_list) loop
    insert into public.skills (id, name) values (lower(skill_name), skill_name) on conflict (id) do nothing;
    insert into public.student_skills (student_id, skill_id, kind) values (new.id, lower(skill_name), 'teaches')
      on conflict do nothing;
  end loop;
  return new;
end;
$$;
revoke all on function public.tradecraft_new_user() from public, anon, authenticated;
create trigger tradecraft_new_user after insert on auth.users
  for each row execute function public.tradecraft_new_user();

create function public.tradecraft_publish_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set listed = new.email_confirmed_at is not null where id = new.id;
  return new;
end;
$$;
revoke all on function public.tradecraft_publish_profile() from public, anon, authenticated;
create trigger tradecraft_publish_profile after update of email_confirmed_at on auth.users
  for each row when (old.email_confirmed_at is distinct from new.email_confirmed_at)
  execute function public.tradecraft_publish_profile();

create function public.tradecraft_save_skill(skill_name text, skill_kind text, add_skill boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  student uuid := auth.uid();
  normalized text := lower(btrim(skill_name));
begin
  if student is null then
    raise exception 'Sign in to manage your skills.' using errcode = '42501';
  end if;
  if skill_name is null or char_length(btrim(skill_name)) not between 2 and 60
     or skill_kind is null or skill_kind not in ('teaches', 'learning') or add_skill is null then
    raise exception 'Invalid skill or skill type.' using errcode = '22023';
  end if;
  if add_skill then
    insert into public.skills (id, name) values (normalized, btrim(skill_name)) on conflict (id) do nothing;
    insert into public.student_skills (student_id, skill_id, kind) values (student, normalized, skill_kind)
      on conflict do nothing;
  else
    delete from public.student_skills where student_id = student and skill_id = normalized and kind = skill_kind;
  end if;
end;
$$;
revoke all on function public.tradecraft_save_skill(text, text, boolean) from public, anon, authenticated;
grant execute on function public.tradecraft_save_skill(text, text, boolean) to authenticated;

commit;
