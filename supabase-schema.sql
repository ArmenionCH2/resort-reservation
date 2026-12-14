-- KnT Resort reservation system schema
-- Safe to run repeatedly in the Supabase SQL editor.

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
  image_url text,
  base_price numeric(10,2) not null default 0,
  base_capacity integer not null default 1,
  max_capacity integer not null default 2,
  quantity integer not null default 1,
  amenities text[] not null default '{}',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint room_types_price_non_negative check (base_price >= 0),
  constraint room_types_capacity_valid check (base_capacity >= 1 and max_capacity >= base_capacity),
  constraint room_types_quantity_non_negative check (quantity >= 0)
);

alter table public.room_types add column if not exists image_url text;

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
  payment_method text not null default 'pay-at-resort',
  payment_status public.payment_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint reservation_dates_valid check (check_out > check_in),
  constraint reservation_guest_count_valid check (guest_count > 0),
  constraint reservation_total_non_negative check (total_amount >= 0)
);

create table if not exists public.reservation_activity (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references public.reservations (id) on delete cascade,
  action text not null,
  notes text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

-- Indexes for foreign keys, availability lookups, and BI queries.
create index if not exists idx_reservations_customer_check_in
  on public.reservations (customer_id, check_in desc);

create index if not exists idx_reservations_availability
  on public.reservations (room_type_id, status, check_in, check_out);

create index if not exists idx_reservations_status_created_at
  on public.reservations (status, created_at desc);

create index if not exists idx_reservation_activity_reservation_created
  on public.reservation_activity (reservation_id, created_at desc);

create index if not exists idx_reservation_activity_created_by
  on public.reservation_activity (created_by);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Never trust user-supplied metadata for authorization roles.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, phone, email, role)
  values (
    new.id,
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'phone',
    new.email,
    'customer'::public.app_role
  )
  on conflict (id) do update
  set
    full_name = coalesce(excluded.full_name, public.profiles.full_name),
    phone = coalesce(excluded.phone, public.profiles.phone),
    email = coalesce(excluded.email, public.profiles.email);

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
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

-- Prevent non-admin users from escalating their own role via REST API.
create or replace function public.prevent_non_admin_role_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.role is distinct from old.role then
    if (select auth.uid()) is not null and not public.is_admin() then
      raise exception 'Only administrators can change profile roles.';
    end if;
  end if;
  return new;
end;
$$;

-- Prevent customers from tampering with booking pricing, dates, or status beyond cancellation.
create or replace function public.guard_customer_reservation_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null and not public.is_admin() then
    if old.status not in ('pending', 'confirmed') or new.status <> 'cancelled' then
      raise exception 'Customers may only cancel pending or confirmed reservations.';
    end if;

    if new.customer_id is distinct from old.customer_id
      or new.room_type_id is distinct from old.room_type_id
      or new.check_in is distinct from old.check_in
      or new.check_out is distinct from old.check_out
      or new.guest_count is distinct from old.guest_count
      or new.total_amount is distinct from old.total_amount
      or new.payment_method is distinct from old.payment_method
      or new.payment_status is distinct from old.payment_status
      or new.reservation_code is distinct from old.reservation_code
    then
      raise exception 'Customers cannot alter booking pricing, dates, or payment details.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute procedure public.set_updated_at();

drop trigger if exists profiles_guard_role_change on public.profiles;
create trigger profiles_guard_role_change
  before update on public.profiles
  for each row execute procedure public.prevent_non_admin_role_change();

drop trigger if exists room_types_set_updated_at on public.room_types;
create trigger room_types_set_updated_at
  before update on public.room_types
  for each row execute procedure public.set_updated_at();

drop trigger if exists reservations_set_updated_at on public.reservations;
create trigger reservations_set_updated_at
  before update on public.reservations
  for each row execute procedure public.set_updated_at();

drop trigger if exists reservations_guard_customer_update on public.reservations;
create trigger reservations_guard_customer_update
  before update on public.reservations
  for each row execute procedure public.guard_customer_reservation_update();

alter table public.profiles enable row level security;
alter table public.room_types enable row level security;
alter table public.reservations enable row level security;
alter table public.reservation_activity enable row level security;

-- Profiles RLS
drop policy if exists "profiles_select_self_or_admin" on public.profiles;
create policy "profiles_select_self_or_admin"
on public.profiles
for select
to authenticated
using ((select auth.uid()) = id or public.is_admin());

drop policy if exists "profiles_update_self_or_admin" on public.profiles;
create policy "profiles_update_self_or_admin"
on public.profiles
for update
to authenticated
using ((select auth.uid()) = id or public.is_admin())
with check ((select auth.uid()) = id or public.is_admin());

-- Room types RLS
drop policy if exists "room_types_public_read" on public.room_types;
create policy "room_types_public_read"
on public.room_types
for select
to anon, authenticated
using (is_active = true or public.is_admin());

drop policy if exists "room_types_admin_write" on public.room_types;
create policy "room_types_admin_write"
on public.room_types
for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

-- Reservations RLS
drop policy if exists "reservations_customer_insert" on public.reservations;
create policy "reservations_customer_insert"
on public.reservations
for insert
to authenticated
with check (
  public.is_admin()
  or (
    (select auth.uid()) = customer_id
    and status = 'pending'
    and payment_status = 'pending'
  )
);

drop policy if exists "reservations_select_own_or_admin" on public.reservations;
create policy "reservations_select_own_or_admin"
on public.reservations
for select
to authenticated
using ((select auth.uid()) = customer_id or public.is_admin());

drop policy if exists "reservations_update_own_or_admin" on public.reservations;
drop policy if exists "reservations_admin_update" on public.reservations;
create policy "reservations_admin_update"
on public.reservations
for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "reservations_customer_cancel" on public.reservations;
create policy "reservations_customer_cancel"
on public.reservations
for update
to authenticated
using ((select auth.uid()) = customer_id and status in ('pending', 'confirmed'))
with check ((select auth.uid()) = customer_id and status = 'cancelled');

-- Reservation activity RLS
drop policy if exists "reservation_activity_select_own_or_admin" on public.reservation_activity;
create policy "reservation_activity_select_own_or_admin"
on public.reservation_activity
for select
to authenticated
using (
  public.is_admin()
  or exists (
    select 1
    from public.reservations
    where reservations.id = reservation_activity.reservation_id
      and reservations.customer_id = (select auth.uid())
  )
);

drop policy if exists "reservation_activity_admin_insert" on public.reservation_activity;
drop policy if exists "reservation_activity_insert_own_or_admin" on public.reservation_activity;
create policy "reservation_activity_insert_own_or_admin"
on public.reservation_activity
for insert
to authenticated
with check (
  public.is_admin()
  or (
    created_by = (select auth.uid())
    and exists (
      select 1
      from public.reservations
      where reservations.id = reservation_activity.reservation_id
        and reservations.customer_id = (select auth.uid())
    )
  )
);

-- Safe availability check RPC (exposes only aggregate unit counts, zero PII).
create or replace function public.get_room_availability(
  p_check_in date,
  p_check_out date
)
returns table (
  room_type_id uuid,
  total_units integer,
  booked_units integer,
  available_units integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    rt.id as room_type_id,
    rt.quantity as total_units,
    coalesce(count(r.id), 0)::integer as booked_units,
    greatest(rt.quantity - coalesce(count(r.id), 0)::integer, 0) as available_units
  from public.room_types rt
  left join public.reservations r
    on r.room_type_id = rt.id
    and r.status in ('pending', 'confirmed', 'checked_in')
    and p_check_in is not null
    and p_check_out is not null
    and p_check_out > p_check_in
    and r.check_in < p_check_out
    and r.check_out > p_check_in
  where rt.is_active = true
  group by rt.id, rt.quantity;
$$;

grant execute on function public.get_room_availability(date, date) to anon, authenticated;

-- Reporting views using security_invoker so RLS is always enforced.
drop view if exists public.admin_dashboard_metrics;
create view public.admin_dashboard_metrics
with (security_invoker = true) as
select
  count(*) as total_reservations,
  count(*) filter (where status = 'pending') as pending_reservations,
  count(*) filter (where status = 'confirmed') as confirmed_reservations,
  count(*) filter (where status = 'checked_in') as checked_in_reservations,
  count(*) filter (where status = 'completed') as completed_reservations,
  count(*) filter (where status = 'cancelled') as cancelled_reservations,
  coalesce(sum(total_amount) filter (where status in ('confirmed', 'checked_in', 'completed')), 0) as revenue_snapshot
from public.reservations;

revoke all on public.admin_dashboard_metrics from anon;
grant select on public.admin_dashboard_metrics to authenticated;

-- Logical Star Schema view (Topic 3: Fact & Dimension Tables) for Operational BI.
drop view if exists public.bi_reservation_facts;
create view public.bi_reservation_facts
with (security_invoker = true) as
select
  r.id as reservation_id,
  r.reservation_code,
  r.status,
  r.payment_status,
  r.check_in,
  r.check_out,
  to_char(r.check_in, 'YYYY-MM') as check_in_month,
  extract(year from r.check_in)::integer as check_in_year,
  r.nights,
  r.guest_count,
  r.total_amount,
  round((r.total_amount / greatest(r.nights, 1))::numeric, 2) as adr_per_night,
  r.room_type_id,
  rt.name as room_type_name,
  rt.slug as room_type_slug,
  rt.quantity as room_inventory,
  r.customer_id,
  p.full_name as customer_name,
  r.created_at
from public.reservations r
join public.room_types rt on rt.id = r.room_type_id
join public.profiles p on p.id = r.customer_id;

revoke all on public.bi_reservation_facts from anon;
grant select on public.bi_reservation_facts to authenticated;

insert into public.room_types (slug, name, description, image_url, base_price, base_capacity, max_capacity, quantity, amenities)
values
  (
    'garden-deluxe',
    'Garden Deluxe',
    'Bright tropical room near the main pool with rattan accents and garden terrace.',
    '/images/rooms/garden-deluxe.jpg',
    4800,
    2,
    3,
    8,
    array['Wifi', 'Breakfast', 'Pool access', 'Garden patio']
  ),
  (
    'poolside-cabana',
    'Poolside Cabana',
    'Private ground-level cabana with teak loungers and direct step-out to the resort pool.',
    '/images/rooms/poolside-cabana.jpg',
    6200,
    2,
    4,
    6,
    array['Wifi', 'Breakfast', 'Direct pool access', 'Private daybed']
  ),
  (
    'family-villa',
    'Family Villa',
    'Spacious coastal villa for families with vaulted timber ceilings and lounge veranda.',
    '/images/rooms/family-villa.jpg',
    8900,
    4,
    6,
    5,
    array['Wifi', 'Breakfast', 'Living area', 'Parking']
  ),
  (
    'barkada-loft',
    'Barkada Loft',
    'Two-level airy group suite with mezzanine sleeping deck for friends and reunions.',
    '/images/rooms/barkada-loft.jpg',
    9800,
    4,
    8,
    4,
    array['Wifi', 'Breakfast', 'Mezzanine loft', 'Group dining']
  ),
  (
    'ocean-view-suite',
    'Ocean View Suite',
    'Elevated coastal suite with wide balcony overlooking the sea and priority check-in.',
    '/images/rooms/ocean-view-suite.jpg',
    12500,
    2,
    4,
    3,
    array['Wifi', 'Breakfast', 'Ocean balcony', 'Late checkout']
  ),
  (
    'beachfront-penthouse',
    'Beachfront Penthouse',
    'Top-floor sunset penthouse with panoramic sea terrace, plunge deck, and airport transfer.',
    '/images/rooms/beachfront-penthouse.jpg',
    16800,
    2,
    6,
    2,
    array['Wifi', 'Breakfast', 'Sunset terrace', 'Airport transfer']
  )
on conflict (slug) do update
set
  name = excluded.name,
  description = excluded.description,
  image_url = excluded.image_url,
  base_price = excluded.base_price,
  base_capacity = excluded.base_capacity,
  max_capacity = excluded.max_capacity,
  quantity = excluded.quantity,
  amenities = excluded.amenities,
  is_active = true;

comment on table public.profiles is 'User profile table for customer and admin roles.';
comment on table public.room_types is 'Bookable resort inventory grouped by room type.';
comment on table public.reservations is 'Core operational reservation records and fact source for BI reporting.';
comment on table public.reservation_activity is 'Governance audit log of reservation creation and status transitions.';
