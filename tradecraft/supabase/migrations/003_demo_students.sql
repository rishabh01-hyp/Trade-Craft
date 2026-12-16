begin;

-- Directory-only fixtures. No relationship to auth.users, credentials, or real reviews.
create table public.demo_students (
  id text primary key check (id ~ '^demo-[a-z0-9-]+$'),
  name text not null,
  campus text not null,
  department text not null,
  bio text not null,
  teaches text[] not null,
  learning text[] not null
);

alter table public.demo_students enable row level security;
revoke all on public.demo_students from public, anon, authenticated;
grant select on public.demo_students to anon, authenticated;
create policy demo_students_read on public.demo_students for select to anon, authenticated using (true);

insert into public.demo_students (id, name, campus, department, bio, teaches, learning) values
  ('demo-rishabh', 'Rishabh', 'Punjab', 'Computer Science',
    'Backend oriented developer who enjoys building things from scratch.',
    array['React', 'JavaScript', 'Node.js', 'Data Structures & Algorithms'], array['UI/UX', 'Photography']),
  ('demo-nishant', 'Nishant', 'Punjab', 'Computer Science',
    'Design-minded developer who splits time between code and creative work.',
    array['UI/UX', 'Graphic Design', 'Photography'], array['React', 'Public Speaking']),
  ('demo-aditya', 'Aditya', 'Punjab', 'Computer Science',
    'Security enthusiast who spends most evenings exploring Linux and networks.',
    array['Cybersecurity', 'Linux', 'Python'], array['Public Speaking']),
  ('demo-shirshak', 'Shirshak', 'Punjab', 'Computer Science',
    'Enjoys building small Python tools and practicing interview problems with classmates.',
    array['Python', 'Data Structures & Algorithms'], array['Node.js', 'UI/UX']);

commit;
