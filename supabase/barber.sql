-- Val's barbershop booking tables. They live in their own schema, which the
-- Supabase data API does not expose, and the website signs in as barber_app,
-- which is granted these two tables and nothing else.
create schema if not exists barber;

create table if not exists barber.bookings (
  id uuid primary key,
  env text not null,
  date date not null,
  time smallint not null,
  barber text not null,
  name text not null,
  phone text not null default '',
  created_at bigint not null,
  source text not null check (source in ('online', 'shop')),
  -- The database itself refuses a second booking for the same chair and time.
  unique (env, date, barber, time)
);

create table if not exists barber.blocks (
  env text not null,
  date date not null,
  barber text not null,
  time smallint not null,
  primary key (env, date, barber, time)
);

-- No password yet: nobody can sign in as this until one is set by hand.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'barber_app') then
    create role barber_app login;
  end if;
end $$;

revoke all on schema barber from public;
grant usage on schema barber to barber_app;
grant select, insert, delete on barber.bookings, barber.blocks to barber_app;

alter table barber.bookings enable row level security;
alter table barber.blocks enable row level security;
drop policy if exists barber_app_all on barber.bookings;
drop policy if exists barber_app_all on barber.blocks;
create policy barber_app_all on barber.bookings for all to barber_app using (true) with check (true);
create policy barber_app_all on barber.blocks for all to barber_app using (true) with check (true);
