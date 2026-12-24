create extension if not exists pgcrypto;

create type public.account_role as enum ('user', 'admin');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  role public.account_role not null default 'user',
  created_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table public.training_centres (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text not null,
  city text not null,
  area text not null,
  latitude double precision,
  longitude double precision,
  phone text,
  whatsapp text,
  facilities text[] not null default '{}',
  certificate text,
  verified boolean not null default false,
  verified_at timestamptz,
  verified_by uuid references public.profiles (id),
  created_by uuid references public.profiles (id),
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  centre_id uuid not null references public.training_centres (id) on delete cascade,
  category_id uuid references public.categories (id),
  title text not null,
  fee integer not null check (fee >= 0),
  duration text not null,
  timings text,
  eligibility text,
  created_at timestamptz not null default now()
);

create table public.saved_centres (
  user_id uuid not null references public.profiles (id) on delete cascade,
  centre_id uuid not null references public.training_centres (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, centre_id)
);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  centre_id uuid not null references public.training_centres (id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  body text check (body is null or char_length(body) <= 1000),
  created_at timestamptz not null default now(),
  unique (user_id, centre_id)
);

create table public.enquiries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  centre_id uuid not null references public.training_centres (id) on delete cascade,
  message text not null check (char_length(message) between 1 and 1000),
  status text not null default 'open' check (status in ('open', 'responded', 'closed')),
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.training_centres enable row level security;
alter table public.courses enable row level security;
alter table public.saved_centres enable row level security;
alter table public.reviews enable row level security;
alter table public.enquiries enable row level security;
alter table public.notifications enable row level security;

create policy "Profiles are visible to their owner and admins"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.is_admin());
create policy "Users may update their own non-admin profile"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()) and role = 'user')
  with check (id = (select auth.uid()) and role = 'user');

create policy "Categories are readable by everyone"
  on public.categories for select to anon, authenticated using (true);
create policy "Admins manage categories"
  on public.categories for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Published centres are visible to everyone"
  on public.training_centres for select to anon, authenticated
  using (verified or public.is_admin());
create policy "Admins manage centres"
  on public.training_centres for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Courses for visible centres are readable"
  on public.courses for select to anon, authenticated
  using (exists (select 1 from public.training_centres c where c.id = centre_id and (c.verified or public.is_admin())));
create policy "Admins manage courses"
  on public.courses for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Users manage their own saved centres"
  on public.saved_centres for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Reviews are publicly readable"
  on public.reviews for select to anon, authenticated using (true);
create policy "Users write and edit only their own reviews"
  on public.reviews for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Users update only their own reviews"
  on public.reviews for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Users or admins delete reviews"
  on public.reviews for delete to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

create policy "Users submit their own enquiries"
  on public.enquiries for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Users and admins read enquiries"
  on public.enquiries for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());
create policy "Admins update enquiries"
  on public.enquiries for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Users read their notifications"
  on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "Users mark their notifications read"
  on public.notifications for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Admins create notifications"
  on public.notifications for insert to authenticated
  with check (public.is_admin());

insert into public.categories (name) values
  ('Computer & IT'), ('Programming'), ('Tailoring'), ('Beauty & Makeup'),
  ('Cooking & Baking'), ('Digital Marketing'), ('Spoken English'),
  ('Photography'), ('Electrical & Technical')
on conflict (name) do nothing;
