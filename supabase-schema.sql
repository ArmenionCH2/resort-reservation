-- KnT Resort reservation system schema
-- Run this in the Supabase SQL editor for the first project setup.

create extension if not exists "pgcrypto";

do $$
begin
  if not exists (select 1 from pg_type where typname = 'app_role') then
    create type public.app_role as enum ('customer', 'admin');
  end if;

  if not exists (select 1 from pg_type where typname = 'reservation_status') then
    create type public.reservation_status as enum (
      'pending',
      'confirmed',
      'checked_in',
      'completed',
      'cancelled'
    );
  end if;

  if not exists (select 1 from pg_type where typname = 'payment_status') then
    create type public.payment_status as enum (
      'not_required',
      'pending',
      'paid',
      'failed',
      'refunded'
    );
  end if;
end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  phone text,
  email text,
  role public.app_role not null default 'customer',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Safe for projects that already created the table without the email column.
alter table public.profiles add column if not exists email text;

update public.profiles p
set email = u.email
from auth.users u
where p.id = u.id and p.email is null;

create table if not exists public.room_types (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text,
  base_price numeric(10,2) not null default 0,
  base_capacity integer not null default 1,
  max_capacity integer not null default 2,
  quantity integer not null default 1,
  amenities text[] not null default '{}',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  reservation_code text not null unique default upper(substring(replace(gen_random_uuid()::text, '-', '') from 1 for 10)),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  room_type_id uuid not null references public.room_types (id) on delete restrict,
  check_in date not null,
  check_out date not null,
  guest_count integer not null,
  nights integer generated always as (greatest((check_out - check_in), 1)) stored,
  total_amount numeric(10,2) not null default 0,
  special_requests text,
  status public.reservation_status not null default 'pending',
  payment_method text not null default 'online-no-gateway',
  payment_status public.payment_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint reservation_dates_valid check (check_out > check_in),
  constraint reservation_guest_count_valid check (guest_count > 0)
);

create table if not exists public.reservation_activity (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references public.reservations (id) on delete cascade,
  action text not null,
  notes text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone, email, role)
  values (
    new.id,
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'phone',
    new.email,
    coalesce((new.raw_user_meta_data ->> 'role')::public.app_role, 'customer')
  )
  on conflict (id) do update
  set
    full_name = excluded.full_name,
    phone = excluded.phone,
    email = excluded.email,
    role = coalesce(public.profiles.role, excluded.role);

  return new;
exception
  when others then
    return new;
end;
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute procedure public.set_updated_at();

drop trigger if exists room_types_set_updated_at on public.room_types;
create trigger room_types_set_updated_at
  before update on public.room_types
  for each row execute procedure public.set_updated_at();

drop trigger if exists reservations_set_updated_at on public.reservations;
create trigger reservations_set_updated_at
  before update on public.reservations
  for each row execute procedure public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.room_types enable row level security;
alter table public.reservations enable row level security;
alter table public.reservation_activity enable row level security;

drop policy if exists "profiles_select_self_or_admin" on public.profiles;
create policy "profiles_select_self_or_admin"
on public.profiles
for select
using (auth.uid() = id or public.is_admin());

drop policy if exists "profiles_update_self_or_admin" on public.profiles;
create policy "profiles_update_self_or_admin"
on public.profiles
for update
using (auth.uid() = id or public.is_admin())
with check (auth.uid() = id or public.is_admin());

drop policy if exists "room_types_public_read" on public.room_types;
create policy "room_types_public_read"
on public.room_types
for select
using (true);

drop policy if exists "room_types_admin_write" on public.room_types;
create policy "room_types_admin_write"
on public.room_types
for all
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "reservations_customer_insert" on public.reservations;
create policy "reservations_customer_insert"
on public.reservations
for insert
with check (auth.uid() = customer_id or public.is_admin());

drop policy if exists "reservations_select_own_or_admin" on public.reservations;
create policy "reservations_select_own_or_admin"
on public.reservations
for select
using (auth.uid() = customer_id or public.is_admin());

drop policy if exists "reservations_update_own_or_admin" on public.reservations;
create policy "reservations_update_own_or_admin"
on public.reservations
for update
using (auth.uid() = customer_id or public.is_admin())
with check (auth.uid() = customer_id or public.is_admin());

drop policy if exists "reservation_activity_select_own_or_admin" on public.reservation_activity;
create policy "reservation_activity_select_own_or_admin"
on public.reservation_activity
for select
using (
  public.is_admin()
  or exists (
    select 1
    from public.reservations
    where reservations.id = reservation_activity.reservation_id
      and reservations.customer_id = auth.uid()
  )
);

drop policy if exists "reservation_activity_admin_insert" on public.reservation_activity;
create policy "reservation_activity_admin_insert"
on public.reservation_activity
for insert
with check (public.is_admin());

create or replace view public.admin_dashboard_metrics as
select
  count(*) as total_reservations,
  count(*) filter (where status = 'pending') as pending_reservations,
  count(*) filter (where status = 'confirmed') as confirmed_reservations,
  count(*) filter (where status = 'checked_in') as checked_in_reservations,
  coalesce(sum(total_amount) filter (where status in ('confirmed', 'checked_in', 'completed')), 0) as revenue_snapshot
from public.reservations;

insert into public.room_types (slug, name, description, base_price, base_capacity, max_capacity, quantity, amenities)
values
  (
    'garden-deluxe',
    'Garden Deluxe',
    'Comfortable room near the main pool for couples and weekend stays.',
    4800,
    2,
    3,
    8,
    array['Wifi', 'Breakfast', 'Pool access']
  ),
  (
    'family-villa',
    'Family Villa',
    'Spacious villa for groups with lounge area and breakfast.',
    8900,
    4,
    6,
    5,
    array['Wifi', 'Breakfast', 'Living area', 'Parking']
  ),
  (
    'ocean-view-suite',
    'Ocean View Suite',
    'Premium suite with balcony, view deck access, and priority service.',
    12500,
    2,
    4,
    3,
    array['Wifi', 'Breakfast', 'Balcony', 'Late checkout']
  )
on conflict (slug) do update
set
  name = excluded.name,
  description = excluded.description,
  base_price = excluded.base_price,
  base_capacity = excluded.base_capacity,
  max_capacity = excluded.max_capacity,
  quantity = excluded.quantity,
  amenities = excluded.amenities,
  is_active = true;

comment on table public.profiles is 'User profile table for customer and admin roles.';
comment on table public.room_types is 'Bookable resort inventory grouped by room type.';
comment on table public.reservations is 'Core reservation records for online resort booking.';
