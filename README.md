# KnT Resort Reservation System

Single-system resort reservation and operational Business Intelligence platform built with Next.js, Supabase Auth & PostgreSQL (with RLS), Tailwind CSS, and Vercel.

## What The App Does

- Public landing page (`/`), room catalog, and live date-range availability checker (`/rooms`)
- Guest sign-up, login, password reset, and contact profile management
- Booking form (`/reserve`) with date validation, capacity limits, server-side availability checks, and pay-at-resort totals
- Guest dashboard (`/protected`) with KPIs, status filters, activity history, and self-service cancellation
- Admin reservation queue (`/protected/reservations`) with search, status filters, payment tracking, and audit logs
- Admin room inventory & rate management (`/protected/rooms`)
- Admin Operational BI & OLAP Console (`/protected/reports`) with KPI scorecards, slice-and-dice filters, 6-month roll-up, Room Type × Status pivot matrix, drill-down, storytelling insights, and CSV export

## Roles

- `customer`: books rooms, checks availability, updates contact info, and manages/cancels own reservations
- `admin`: confirms requests, checks guests in/out, manages payments, edits room types/rates, and reads BI reports

No third role (`staff`) is required in v1 for a single unified system.

## Reservation Model

- Inventory is based on `room_types` (`quantity` per room category)
- Overlap rule: `check_in < requested_check_out` and `check_out > requested_check_in`
- `pending`, `confirmed`, and `checked_in` reservations hold inventory
- Availability across all guests is checked via the `public.get_room_availability` Postgres RPC (zero PII exposed)
- Payment defaults to `pay-at-resort` (`pending` until marked `paid` on check-in/completion)

Status flow: `pending -> confirmed -> checked_in -> completed`, and `pending`/`confirmed -> cancelled`.

## BI Scope (Single-System Operational BI)

- **In Scope**: BI Architecture (Topic 1), Operational DB vs DW context (Topic 2), Logical Star Schema `bi_reservation_facts` (Topic 3), OLAP Slice/Dice/Roll-up/Drill-down/Pivot (Topic 5), KPI Scorecards & Storytelling with Data (Topic 6), Governance, Privacy & RLS Security (Topic 8).
- **Crossed Out**: ETL Processes (Topic 4 — unnecessary with one unified database; data quality is enforced via validation & constraints), Data Mining / ML (Topic 7), Cube servers, Data Marts, Snowflake/Galaxy schemas, Big Data, AI in BI, Self-Service BI.

See [bi-scope.md](./bi-scope.md) for the complete mapping.

## Database Setup / Upgrade

Run `supabase-schema.sql` in your Supabase SQL Editor (it is idempotent and safe to re-run):
- Hardens `handle_new_user()` and `profiles` against role escalation
- Protects `reservations` updates via triggers + RLS
- Adds performance indexes on `reservations` and `reservation_activity`
- Enables `security_invoker = true` on `admin_dashboard_metrics` and `bi_reservation_facts`
- Adds `get_room_availability(date, date)` for accurate multi-guest availability checks

## Local Setup

1. Create `.env.local` from `.env.example` with `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
2. Run `supabase-schema.sql` in Supabase SQL Editor
3. Start the app:

```bash
npm install
npm run dev
```

## Admin Setup

New sign-ups are always created as `customer`. To promote your account to `admin`, sign up once, then run this in the Supabase SQL Editor:

```sql
update public.profiles
set role = 'admin'
where id = (select id from auth.users where email = 'you@example.com');
```
